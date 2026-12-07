import crypto from 'node:crypto';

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

export function verifyFedaPayWebhookSignature(
  rawBody: Buffer | string,
  signatureHeader: string | string[] | undefined,
  secret: string | undefined,
): boolean {
  if (!secret || secret.startsWith('MY_')) {
    return false;
  }
  const rawSig = Array.isArray(signatureHeader)
    ? signatureHeader[0]
    : signatureHeader;
  if (!rawSig) return false;

  // FedaPay signatures may include "t=...,s=..." or plain hex digest
  let providedHex = rawSig.trim();
  let signedPayload: string | Buffer = rawBody;
  if (rawSig.includes('s=')) {
    const parts = Object.fromEntries(
      rawSig.split(',').map((p) => {
        const [k, v] = p.split('=');
        return [k?.trim(), v?.trim()];
      }),
    );
    if (!parts.s) return false;
    providedHex = parts.s;
    if (parts.t) {
      signedPayload = `${parts.t}.${Buffer.isBuffer(rawBody) ? rawBody.toString('utf-8') : rawBody}`;
    }
  }

  const expectedHex = crypto
    .createHmac('sha256', secret)
    .update(signedPayload)
    .digest('hex');

  const a = Buffer.from(providedHex, 'hex');
  const b = Buffer.from(expectedHex, 'hex');
  if (a.length === 0 || a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export default function handler(req: ServerlessRequest, res: ServerlessResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ error: 'Méthode non autorisée.' });
    return;
  }

  const secret = process.env.FEDAPAY_WEBHOOK_SECRET;
  if (!secret || secret.startsWith('MY_')) {
    res.status(503).json({
      error: 'FEDAPAY_WEBHOOK_SECRET non configurée sur le serveur.',
    });
    return;
  }

  const rawPayload =
    typeof req.body === 'string' || Buffer.isBuffer(req.body)
      ? req.body
      : JSON.stringify(req.body ?? {});

  const valid = verifyFedaPayWebhookSignature(
    rawPayload,
    req.headers?.['x-fedapay-signature'],
    secret,
  );
  if (!valid) {
    res.status(401).json({ error: 'Signature webhook FedaPay invalide.' });
    return;
  }

  let parsedEvent: { name?: string; entity?: { id?: string | number; status?: string } } = {};
  try {
    parsedEvent =
      typeof req.body === 'object' && !Buffer.isBuffer(req.body)
        ? (req.body as typeof parsedEvent)
        : (JSON.parse(rawPayload.toString()) as typeof parsedEvent);
  } catch {
    res.status(400).json({ error: 'Payload JSON invalide.' });
    return;
  }

  res.status(200).json({
    received: true,
    event: parsedEvent.name ?? 'unknown',
    transactionId: parsedEvent.entity?.id ?? null,
    status: parsedEvent.entity?.status ?? null,
  });
}
