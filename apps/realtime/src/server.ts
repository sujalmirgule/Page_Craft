import http from 'http';
import jwt from 'jsonwebtoken';
import { WebSocketServer, WebSocket } from 'ws';
import * as Y from 'yjs';

export interface RealtimeParticipant {
  userId: string;
  email: string;
  name?: string;
  color: string;
  activePageId?: string;
  activeBlockId?: string;
}

interface RoomState {
  portfolioId: string;
  doc: Y.Doc;
  clients: Map<WebSocket, RealtimeParticipant>;
}

export interface RealtimeServerOptions {
  port: number;
  jwtSecret: string;
  authorizeParticipant?: (userId: string, portfolioId: string) => Promise<boolean>;
}

const PRESENCE_COLORS = ['#0d9488', '#7c3aed', '#d97706', '#0284c7', '#be123c', '#15803d'];

function pickParticipantColor(userId: string): string {
  let hash = 0;
  for (let i = 0; i < userId.length; i++) {
    hash = (hash * 31 + userId.charCodeAt(i)) >>> 0;
  }
  return PRESENCE_COLORS[hash % PRESENCE_COLORS.length];
}

export function createRealtimeServer(options: RealtimeServerOptions) {
  const rooms = new Map<string, RoomState>();

  const server = http.createServer((req, res) => {
    if (req.url === '/health') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          status: 'ok',
          service: 'PAGECRAFT Realtime',
          activeRooms: rooms.size,
          uptime: process.uptime(),
        })
      );
      return;
    }
    res.writeHead(404);
    res.end();
  });

  const wss = new WebSocketServer({ server });

  const getOrCreateRoom = (portfolioId: string): RoomState => {
    let room = rooms.get(portfolioId);
    if (!room) {
      room = {
        portfolioId,
        doc: new Y.Doc(),
        clients: new Map(),
      };
      rooms.set(portfolioId, room);
    }
    return room;
  };

  const broadcastPresence = (room: RoomState) => {
    const peers = Array.from(room.clients.values());
    const payload = JSON.stringify({ type: 'presence-update', portfolioId: room.portfolioId, peers });
    for (const clientWs of room.clients.keys()) {
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(payload);
      }
    }
  };

  wss.on('connection', async (ws: WebSocket, req: http.IncomingMessage) => {
    try {
      const url = new URL(req.url || '', `http://${req.headers.host || 'localhost'}`);
      const match = /^\/ws\/collaborate\/([^/]+)$/.exec(url.pathname);
      if (!match) {
        ws.close(4400, 'Invalid collaboration room path');
        return;
      }

      const portfolioId = decodeURIComponent(match[1]);
      const authHeader = req.headers.authorization;
      const token =
        (authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null) ||
        url.searchParams.get('token');

      if (!token) {
        ws.close(4401, 'Authentication token required');
        return;
      }

      let payload: any;
      try {
        payload = jwt.verify(token, options.jwtSecret, {
          issuer: 'pagecraft.app',
          audience: 'pagecraft-client',
          algorithms: ['HS256'],
        });
      } catch {
        ws.close(4401, 'Invalid or expired JWT token');
        return;
      }

      const userId = String(payload?.userId || '');
      if (!userId) {
        ws.close(4401, 'Malformed token claims');
        return;
      }

      if (options.authorizeParticipant) {
        const permitted = await options.authorizeParticipant(userId, portfolioId);
        if (!permitted) {
          ws.close(4403, 'Forbidden: Not authorized for this portfolio room');
          return;
        }
      }

      const room = getOrCreateRoom(portfolioId);
      const participant: RealtimeParticipant = {
        userId,
        email: String(payload?.email || ''),
        name: url.searchParams.get('name') || String(payload?.email || 'Collaborator'),
        color: pickParticipantColor(userId),
      };

      room.clients.set(ws, participant);

      // Send initial full CRDT state vector & active peers upon connect
      const fullUpdate = Y.encodeStateAsUpdate(room.doc);
      ws.send(
        JSON.stringify({
          type: 'crdt-sync',
          portfolioId,
          updateBase64: Buffer.from(fullUpdate).toString('base64'),
          peers: Array.from(room.clients.values()),
        })
      );

      broadcastPresence(room);

      ws.on('message', (rawData: Buffer | string) => {
        try {
          const text = typeof rawData === 'string' ? rawData : rawData.toString('utf8');
          const msg = JSON.parse(text);

          if (msg.type === 'crdt-update' && typeof msg.updateBase64 === 'string') {
            const updateBytes = new Uint8Array(Buffer.from(msg.updateBase64, 'base64'));
            Y.applyUpdate(room.doc, updateBytes, participant.userId);

            const fanout = JSON.stringify({
              type: 'crdt-update',
              portfolioId,
              senderId: participant.userId,
              updateBase64: msg.updateBase64,
            });
            for (const clientWs of room.clients.keys()) {
              if (clientWs !== ws && clientWs.readyState === WebSocket.OPEN) {
                clientWs.send(fanout);
              }
            }
          } else if (msg.type === 'presence') {
            const current = room.clients.get(ws);
            if (current) {
              if (msg.activePageId !== undefined) current.activePageId = msg.activePageId;
              if (msg.activeBlockId !== undefined) current.activeBlockId = msg.activeBlockId;
              broadcastPresence(room);
            }
          }
        } catch {
          // Ignore malformed frame cleanly without killing other collaborators
        }
      });

      ws.on('close', () => {
        room.clients.delete(ws);
        if (room.clients.size === 0) {
          room.doc.destroy();
          rooms.delete(portfolioId);
        } else {
          broadcastPresence(room);
        }
      });
    } catch {
      ws.close(4500, 'Realtime handshake failed');
    }
  });

  return { server, wss, rooms };
}
