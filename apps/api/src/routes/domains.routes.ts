import { Router, Request, Response } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { authenticate } from '../middleware/authenticate.js';
import { validateBody } from '../middleware/validate.js';
import { DomainRecord } from '../models/DomainRecord.js';
import { Portfolio } from '../models/Portfolio.js';
import { PublishedSite } from '../models/PublishedSite.js';
import { Workspace } from '../models/Workspace.js';
import { can } from '@pagecraft/permissions';
import { getPlanEntitlements } from '../services/entitlements.js';
import {
  normalizeCustomDomain,
  isValidCustomDomain,
  generateDomainVerificationToken,
  verifyCustomDomainDns,
} from '../services/domains.js';
import { createUserNotification } from '../services/notifications.js';

const RegisterDomainSchema = z.object({
  portfolioId: z.string().min(1),
  domain: z.string().min(3).max(253),
});

export function createDomainsRouter(jwtAccessSecret: string): Router {
  const router = Router();
  router.use(authenticate(jwtAccessSecret));

  // GET /api/v1/domains — List domains in accessible workspaces (filterable by portfolioId)
  router.get('/', async (req: Request, res: Response): Promise<void> => {
    try {
      const portfolioId = typeof req.query.portfolioId === 'string' ? req.query.portfolioId : undefined;
      const workspaces = await Workspace.findByUser(req.user!.id);
      const workspaceIds = workspaces.map((w) => w._id);

      const filter: Record<string, any> = { workspaceId: { $in: workspaceIds } };
      if (portfolioId && mongoose.isValidObjectId(portfolioId)) {
        filter.portfolioId = new mongoose.Types.ObjectId(portfolioId);
      }

      const domains = await DomainRecord.find(filter).sort({ createdAt: -1 });
      res.status(200).json({ success: true, data: domains });
    } catch (err: any) {
      res.status(500).json({ success: false, error: { code: 'DOMAIN_LIST_ERROR', message: err.message } });
    }
  });

  // POST /api/v1/domains — Connect a custom domain (requires Pro/Business + domain:manage)
  router.post('/', validateBody(RegisterDomainSchema), async (req: Request, res: Response): Promise<void> => {
    try {
      const { portfolioId, domain: rawDomain } = req.body;
      if (!mongoose.isValidObjectId(portfolioId)) {
        res.status(400).json({ success: false, error: { code: 'INVALID_ID', message: 'Invalid portfolioId' } });
        return;
      }

      const entitlements = getPlanEntitlements(req.user!.plan);
      const isSuperAdmin = req.user!.role === 'super_admin' || req.user!.role === 'admin';
      if (!isSuperAdmin && !entitlements.customDomainsAllowed) {
        res.status(403).json({
          success: false,
          error: { code: 'PLAN_UPGRADE_REQUIRED', message: 'Custom domains require Pro or Business plan.' },
        });
        return;
      }

      const portfolio = await Portfolio.findById(portfolioId);
      if (!portfolio) {
        res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Portfolio not found' } });
        return;
      }

      const ws = await Workspace.findById(portfolio.workspaceId);
      const role = isSuperAdmin ? 'owner' : ws?.getMemberRole(req.user!.id);
      if (!role || !can(role, 'domain:manage')) {
        res.status(403).json({
          success: false,
          error: { code: 'INSUFFICIENT_PERMISSIONS', message: 'Only workspace owners can manage custom domains.' },
        });
        return;
      }

      const domain = normalizeCustomDomain(rawDomain);
      if (!isValidCustomDomain(domain)) {
        res.status(400).json({
          success: false,
          error: { code: 'INVALID_DOMAIN', message: 'Provide a valid public hostname (e.g. portfolio.example.com).' },
        });
        return;
      }

      const existing = await DomainRecord.findOne({ domain });
      if (existing) {
        res.status(409).json({
          success: false,
          error: { code: 'DOMAIN_IN_USE', message: `Domain '${domain}' is already registered.` },
        });
        return;
      }

      const appDomain = process.env.APP_DOMAIN || 'pagecraft.app';
      const record = new DomainRecord({
        portfolioId: portfolio._id,
        workspaceId: portfolio.workspaceId,
        ownerId: portfolio.ownerId,
        domain,
        verificationToken: generateDomainVerificationToken(),
        expectedCnameTarget: `cname.${appDomain}`,
        verified: false,
        sslActive: false,
        sslStatus: 'pending',
      });

      await record.save();
      portfolio.customDomain = { domain, verified: false, sslActive: false };
      await portfolio.save();

      res.status(201).json({ success: true, data: record });
    } catch (err: any) {
      res.status(500).json({ success: false, error: { code: 'DOMAIN_REGISTER_ERROR', message: err.message } });
    }
  });

  // POST /api/v1/domains/:domainId/verify — Execute real DNS lookup and activate SSL lifecycle
  router.post('/:domainId/verify', async (req: Request, res: Response): Promise<void> => {
    try {
      const domainId = String(req.params.domainId);
      if (!mongoose.isValidObjectId(domainId)) {
        res.status(400).json({ success: false, error: { code: 'INVALID_ID', message: 'Invalid domainId' } });
        return;
      }

      const record = await DomainRecord.findById(domainId);
      if (!record) {
        res.status(404).json({ success: false, error: { code: 'DOMAIN_NOT_FOUND', message: 'Domain record not found' } });
        return;
      }

      const ws = await Workspace.findById(record.workspaceId);
      const isSuperAdmin = req.user!.role === 'super_admin' || req.user!.role === 'admin';
      const role = isSuperAdmin ? 'owner' : ws?.getMemberRole(req.user!.id);
      if (!role || !can(role, 'domain:manage')) {
        res.status(403).json({ success: false, error: { code: 'INSUFFICIENT_PERMISSIONS', message: 'Permission denied' } });
        return;
      }

      const dnsCheck = await verifyCustomDomainDns(
        record.domain,
        record.verificationToken,
        record.expectedCnameTarget
      );

      record.lastCheckedAt = new Date();
      if (dnsCheck.verified) {
        record.verified = true;
        record.sslActive = true;
        record.sslStatus = 'active';
        record.lastError = undefined;
        await record.save();

        await Portfolio.updateOne(
          { _id: record.portfolioId },
          { $set: { customDomain: { domain: record.domain, verified: true, sslActive: true } } }
        );
        await PublishedSite.updateOne(
          { portfolioId: record.portfolioId },
          { $set: { customDomain: record.domain } }
        );

        await createUserNotification({
          userId: record.ownerId,
          type: 'domain_verified',
          title: 'Custom Domain Verified',
          message: `DNS and SSL are now active for ${record.domain}.`,
          linkUrl: '/settings/domains',
        });
      } else {
        record.verified = false;
        record.sslActive = false;
        record.sslStatus = 'failed';
        record.lastError = dnsCheck.error;
        await record.save();
      }

      res.status(200).json({ success: true, data: { record, dnsCheck } });
    } catch (err: any) {
      res.status(500).json({ success: false, error: { code: 'DOMAIN_VERIFY_ERROR', message: err.message } });
    }
  });

  // DELETE /api/v1/domains/:domainId
  router.delete('/:domainId', async (req: Request, res: Response): Promise<void> => {
    try {
      const domainId = String(req.params.domainId);
      if (!mongoose.isValidObjectId(domainId)) {
        res.status(400).json({ success: false, error: { code: 'INVALID_ID', message: 'Invalid domainId' } });
        return;
      }

      const record = await DomainRecord.findById(domainId);
      if (!record) {
        res.status(404).json({ success: false, error: { code: 'DOMAIN_NOT_FOUND', message: 'Domain record not found' } });
        return;
      }

      const ws = await Workspace.findById(record.workspaceId);
      const isSuperAdmin = req.user!.role === 'super_admin' || req.user!.role === 'admin';
      const role = isSuperAdmin ? 'owner' : ws?.getMemberRole(req.user!.id);
      if (!role || !can(role, 'domain:manage')) {
        res.status(403).json({ success: false, error: { code: 'INSUFFICIENT_PERMISSIONS', message: 'Permission denied' } });
        return;
      }

      await DomainRecord.findByIdAndDelete(record._id);
      await Portfolio.updateOne({ _id: record.portfolioId }, { $unset: { customDomain: 1 } });
      await PublishedSite.updateOne({ portfolioId: record.portfolioId }, { $unset: { customDomain: 1 } });

      res.status(200).json({ success: true, data: { deleted: true } });
    } catch (err: any) {
      res.status(500).json({ success: false, error: { code: 'DOMAIN_DELETE_ERROR', message: err.message } });
    }
  });

  return router;
}
