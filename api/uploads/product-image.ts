import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { parseJsonBody, verifyFirebaseBearerToken } from '../_firebaseAuth';

interface ServerlessRequest {
  method?: string;
  headers?: Record<string, string | string[] | undefined>;
  body?: unknown;
}

interface ServerlessResponse {
  status: (statusCode: number) => ServerlessResponse;
  json: (payload: unknown) => void;
  setHeader: (name: string, value: string) => void;
}

const MAX_BYTES = 512 * 1024; // 512 KB (aligné avec compression WebP client <= 110 Ko)

function detectMimeByMagicBytes(buf: Buffer): 'jpg' | 'png' | 'webp' | null {
  if (buf.length < 12) return null;
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'jpg';
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47
  ) {
    return 'png';
  }
  // WebP: RIFF .... WEBP
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }
  return null;
}

export async function processProductImageUpload(params: {
  dataUrl: string;
  uid: string;
  publicRoot?: string;
}): Promise<{ url: string; storage: 'disk' | 'inline-compressed' }> {
  const match = params.dataUrl
    .trim()
    .match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) {
    throw new Error('Format image invalide. Formats autorisés : JPG, PNG, WebP.');
  }

  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length === 0 || buffer.length > MAX_BYTES) {
    throw new Error('Image trop volumineuse (maximum 512 Ko après compression).');
  }

  const ext = detectMimeByMagicBytes(buffer);
  if (!ext) {
    throw new Error('En-tête binaire image non reconnu ou corrompu.');
  }

  const safeUidPrefix = params.uid.replace(/[^a-z0-9]/gi, '').slice(0, 10) || 'usr';
  const safeFilename = `${safeUidPrefix}-${crypto.randomUUID()}.${ext}`;
  const uploadsDir = path.resolve(
    params.publicRoot ?? path.resolve(process.cwd(), 'public'),
    'uploads',
    'products',
  );
  const destinationPath = path.resolve(uploadsDir, safeFilename);
  if (!destinationPath.startsWith(uploadsDir + path.sep)) {
    throw new Error('Chemin de destination invalide.');
  }

  try {
    fs.mkdirSync(uploadsDir, { recursive: true });
    fs.writeFileSync(destinationPath, buffer);
    return {
      url: `/uploads/products/${safeFilename}`,
      storage: 'disk',
    };
  } catch {
    // Serverless environments (e.g. Vercel read-only FS) return validated compressed data URL
    return {
      url: params.dataUrl.trim(),
      storage: 'inline-compressed',
    };
  }
}

export default async function handler(
  req: ServerlessRequest,
  res: ServerlessResponse,
) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ error: 'Méthode non autorisée. Utilisez POST.' });
    return;
  }

  const decoded = await verifyFirebaseBearerToken(req.headers?.authorization);
  if (!decoded) {
    res.status(401).json({
      error: 'Authentification requise pour téléverser une image produit.',
    });
    return;
  }

  const body = parseJsonBody(req.body);
  const dataUrl = typeof body?.dataUrl === 'string' ? body.dataUrl : '';
  if (!dataUrl) {
    res.status(400).json({ error: 'Données image manquantes.' });
    return;
  }

  try {
    const result = await processProductImageUpload({
      dataUrl,
      uid: decoded.uid,
    });
    res.status(200).json(result);
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Échec de validation image.',
    });
  }
}
