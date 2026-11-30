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

export async function verifyFedaPayTransaction(transactionId: string): Promise<{
  verified: boolean;
  status: string;
  transactionId: string;
  message?: string;
}> {
  const secretKey = process.env.FEDAPAY_SECRET_KEY;
  if (!secretKey || secretKey.startsWith('MY_')) {
    return {
      verified: false,
      status: 'unconfigured',
      transactionId,
      message: 'FEDAPAY_SECRET_KEY non configurée côté serveur.',
    };
  }

  const base =
    process.env.FEDAPAY_ENV === 'live'
      ? 'https://api.fedapay.com/v1'
      : 'https://sandbox-api.fedapay.com/v1';

  const res = await fetch(`${base}/transactions/${encodeURIComponent(transactionId)}`, {
    headers: {
      Authorization: `Bearer ${secretKey}`,
    },
  });

  if (!res.ok) {
    return {
      verified: false,
      status: 'error',
      transactionId,
      message: 'Transaction introuvable auprès de FedaPay.',
    };
  }

  const data = (await res.json()) as {
    v1?: { transaction?: { status?: string } };
    status?: string;
  };
  const status = String(data.v1?.transaction?.status ?? data.status ?? 'unknown');
  return {
    verified: status === 'approved' || status === 'transferred',
    status,
    transactionId,
  };
}

export default async function handler(
  req: ServerlessRequest,
  res: ServerlessResponse,
) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ error: 'Méthode non autorisée.' });
    return;
  }

  const decoded = await verifyFirebaseBearerToken(req.headers?.authorization);
  if (!decoded) {
    res.status(401).json({ error: 'Authentification requise.' });
    return;
  }

  const body = parseJsonBody(req.body);
  const transactionId =
    typeof body?.transactionId === 'string' ? body.transactionId.trim() : '';
  if (!transactionId) {
    res.status(400).json({ error: 'Identifiant transactionId requis.' });
    return;
  }

  try {
    const result = await verifyFedaPayTransaction(transactionId);
    res.status(200).json(result);
  } catch (err) {
    res.status(502).json({
      error:
        err instanceof Error
          ? err.message
          : 'Erreur lors de la vérification FedaPay.',
    });
  }
}
