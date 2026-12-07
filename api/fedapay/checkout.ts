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

function getFedaPayApiBase(): string {
  return process.env.FEDAPAY_ENV === 'live'
    ? 'https://api.fedapay.com/v1'
    : 'https://sandbox-api.fedapay.com/v1';
}

export async function createFedaPayCheckoutSession(params: {
  amountFcfa: number;
  orderNumber: string;
  customerEmail?: string;
  customerName: string;
  phone: string;
  callbackUrl?: string;
}): Promise<
  | { mode: 'fedapay'; transactionId: string; checkoutUrl: string }
  | { mode: 'preview_pending'; message: string }
> {
  const secretKey = process.env.FEDAPAY_SECRET_KEY;
  if (!secretKey || secretKey.startsWith('MY_')) {
    return {
      mode: 'preview_pending',
      message:
        'Passerelle FedaPay en attente de clé serveur (FEDAPAY_SECRET_KEY). Commande enregistrée au statut pending.',
    };
  }

  const base = getFedaPayApiBase();
  const txRes = await fetch(`${base}/transactions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${secretKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      description: `Commande Goma ${params.orderNumber}`,
      amount: Math.max(100, Math.round(params.amountFcfa)),
      currency: { iso: 'XOF' },
      callback_url: params.callbackUrl,
      customer: {
        firstname: params.customerName.split(' ')[0] || 'Client',
        lastname: params.customerName.split(' ').slice(1).join(' ') || 'Goma',
        email: params.customerEmail || 'client@goma.bj',
        phone_number: {
          number: params.phone,
          country: 'bj',
        },
      },
      custom_metadata: {
        orderNumber: params.orderNumber,
      },
    }),
  });

  const txJson = (await txRes.json()) as {
    v1?: { transaction?: { id?: number | string } };
    id?: number | string;
    message?: string;
  };
  const txId = String(txJson.v1?.transaction?.id ?? txJson.id ?? '');
  if (!txRes.ok || !txId) {
    throw new Error(txJson.message || 'Création de transaction FedaPay refusée.');
  }

  const tokenRes = await fetch(`${base}/transactions/${encodeURIComponent(txId)}/token`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${secretKey}`,
      'Content-Type': 'application/json',
    },
  });
  const tokenJson = (await tokenRes.json()) as { url?: string; token?: string };
  if (!tokenRes.ok || !tokenJson.url) {
    throw new Error('Impossible d’obtenir le lien de paiement FedaPay.');
  }

  return {
    mode: 'fedapay',
    transactionId: txId,
    checkoutUrl: tokenJson.url,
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
  const amountFcfa = Number(body?.amountFcfa);
  const orderNumber =
    typeof body?.orderNumber === 'string' ? body.orderNumber.trim() : '';
  const customerName =
    typeof body?.customerName === 'string' ? body.customerName.trim() : 'Client Goma';
  const phone = typeof body?.phone === 'string' ? body.phone.trim() : '';
  const callbackUrl =
    typeof body?.callbackUrl === 'string' ? body.callbackUrl.trim() : undefined;

  if (!Number.isFinite(amountFcfa) || amountFcfa < 100 || !orderNumber) {
    res.status(400).json({ error: 'Paramètres de paiement invalides.' });
    return;
  }

  try {
    const result = await createFedaPayCheckoutSession({
      amountFcfa,
      orderNumber,
      customerEmail: decoded.email,
      customerName,
      phone,
      callbackUrl,
    });
    res.status(200).json(result);
  } catch (err) {
    res.status(502).json({
      error: err instanceof Error ? err.message : 'Erreur passerelle FedaPay.',
    });
  }
}
