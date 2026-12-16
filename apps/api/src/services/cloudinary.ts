import crypto from 'node:crypto';
import { ProviderNotConfiguredError } from './entitlements.js';

export interface CloudinaryConfig {
  cloudName?: string;
  apiKey?: string;
  apiSecret?: string;
}

export function resolveCloudinaryConfig(cfg?: CloudinaryConfig): Required<CloudinaryConfig> {
  const cloudName = cfg?.cloudName || process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = cfg?.apiKey || process.env.CLOUDINARY_API_KEY;
  const apiSecret = cfg?.apiSecret || process.env.CLOUDINARY_API_SECRET;

  if (!cloudName || !apiKey || !apiSecret) {
    throw new ProviderNotConfiguredError(
      'MEDIA_PROVIDER_NOT_CONFIGURED',
      'Cloudinary credentials (CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET) are not configured.'
    );
  }

  return {
    cloudName: cloudName.trim(),
    apiKey: apiKey.trim(),
    apiSecret: apiSecret.trim(),
  };
}

export function signCloudinaryUploadParams(
  params: { folder: string; timestamp: number; publicId?: string },
  cfg?: CloudinaryConfig
): {
  cloudName: string;
  apiKey: string;
  timestamp: number;
  folder: string;
  publicId?: string;
  signature: string;
  uploadUrl: string;
} {
  const { cloudName, apiKey, apiSecret } = resolveCloudinaryConfig(cfg);
  const toSign: Record<string, string | number> = {
    folder: params.folder,
    timestamp: params.timestamp,
  };
  if (params.publicId) {
    toSign.public_id = params.publicId;
  }

  const canonical = Object.keys(toSign)
    .sort()
    .map((key) => `${key}=${toSign[key]}`)
    .join('&');

  const signature = crypto
    .createHash('sha1')
    .update(`${canonical}${apiSecret}`)
    .digest('hex');

  return {
    cloudName,
    apiKey,
    timestamp: params.timestamp,
    folder: params.folder,
    ...(params.publicId ? { publicId: params.publicId } : {}),
    signature,
    uploadUrl: `https://api.cloudinary.com/v1_1/${cloudName}/auto/upload`,
  };
}

export async function destroyCloudinaryAsset(
  publicId: string,
  resourceType: 'image' | 'raw' | 'video' = 'image',
  cfg?: CloudinaryConfig
): Promise<{ result: string }> {
  const { cloudName, apiKey, apiSecret } = resolveCloudinaryConfig(cfg);
  const timestamp = Math.floor(Date.now() / 1000);
  const signature = crypto
    .createHash('sha1')
    .update(`public_id=${publicId}&timestamp=${timestamp}${apiSecret}`)
    .digest('hex');

  const body = new URLSearchParams({
    public_id: publicId,
    timestamp: String(timestamp),
    api_key: apiKey,
    signature,
  });

  const resp = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/${resourceType}/destroy`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });

  if (!resp.ok) {
    throw new Error(`CLOUDINARY_DESTROY_FAILED: HTTP ${resp.status}`);
  }

  return (await resp.json()) as { result: string };
}
