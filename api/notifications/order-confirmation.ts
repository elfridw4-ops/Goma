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

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export async function sendOrderConfirmationEmail(params: {
  toEmail: string;
  orderNumber: string;
  customerName: string;
  totalFcfa: number;
  city: string;
  deliveryMode: 'delivery' | 'pickup';
}): Promise<{ sent: boolean; skipped?: boolean; error?: string }> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey || apiKey.startsWith('MY_')) {
    return { sent: false, skipped: true };
  }

  const fromEmail =
    process.env.RESEND_FROM_EMAIL || 'Goma Delano Collection <commandes@goma.bj>';
  const modeLabel =
    params.deliveryMode === 'pickup'
      ? 'Retrait gratuit en boutique (Cotonou Haie Vive / Atelier Calavi)'
      : `Livraison à ${params.city}`;

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: fromEmail,
      to: [params.toEmail],
      subject: `Confirmation de commande ${params.orderNumber} — Goma`,
      html: `<div style="font-family:sans-serif;color:#201F1C;line-height:1.5">
        <h2>Merci ${escapeHtml(params.customerName)},</h2>
        <p>Votre commande <strong>${escapeHtml(params.orderNumber)}</strong> d'un montant total de <strong>${Math.round(params.totalFcfa)} FCFA</strong> a bien été enregistrée.</p>
        <p>Mode choisi : ${escapeHtml(modeLabel)}.</p>
        <p>Suivez l'avancement depuis votre Espace Client sur Goma — Delano Collection.</p>
      </div>`,
    }),
  });

  if (!res.ok) {
    return { sent: false, error: 'Resend API refused request' };
  }
  return { sent: true };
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
  const toEmail =
    typeof body?.toEmail === 'string' && body.toEmail.includes('@')
      ? body.toEmail.trim()
      : decoded.email || '';
  const orderNumber =
    typeof body?.orderNumber === 'string' ? body.orderNumber.trim() : '';
  const customerName =
    typeof body?.customerName === 'string' ? body.customerName.trim() : 'Client Goma';
  const totalFcfa = Number(body?.totalFcfa) || 0;
  const city = typeof body?.city === 'string' ? body.city.trim() : 'Cotonou';
  const deliveryMode = body?.deliveryMode === 'pickup' ? 'pickup' : 'delivery';

  if (!toEmail || !orderNumber) {
    res.status(200).json({ sent: false, skipped: true });
    return;
  }

  try {
    const result = await sendOrderConfirmationEmail({
      toEmail,
      orderNumber,
      customerName,
      totalFcfa,
      city,
      deliveryMode,
    });
    res.status(200).json(result);
  } catch {
    res.status(200).json({ sent: false });
  }
}
