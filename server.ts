import 'dotenv/config';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import fs from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { INITIAL_PRODUCTS, INITIAL_SHOPS } from './src/data/catalog';
import { injectOgIntoHtml, normalizeBaseUrl, resolveOgMeta } from './src/utils/ogMeta';
import { verifyFirebaseBearerToken } from './api/_firebaseAuth';
import { processProductImageUpload } from './api/uploads/product-image';
import { createFedaPayCheckoutSession } from './api/fedapay/checkout';
import { verifyFedaPayTransaction } from './api/orders/verify';
import { verifyFedaPayWebhookSignature } from './api/webhooks/fedapay';
import { sendOrderConfirmationEmail } from './api/notifications/order-confirmation';
import { serverEnv } from './backend/config/env';
import { requireAuth, verifyBearerToken, type AuthenticatedRequest } from './backend/middleware/auth';
import { createRateLimiter } from './backend/middleware/rateLimit';
import { createMarketplaceRouter } from './backend/routes/marketplace';
import {
  FedaPayCheckoutBodySchema,
  FedaPayVerifyBodySchema,
  OrderConfirmationEmailBodySchema,
  OrderSmsBodySchema,
  ProductImageUploadBodySchema,
} from './backend/schemas/apiSchemas';
import { checkDatabaseHealth, getPgPool, hasPostgresConfigured } from './backend/services/db';
import { previewStore } from './backend/services/previewStore';
import { redisService } from './backend/services/redis';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);

function buildDynamicSitemapXml(baseUrl: string): string {
  const today = new Date().toISOString().slice(0, 10);
  const staticUrls = [
    { loc: `${baseUrl}/`, changefreq: 'daily', priority: '1.0' },
    { loc: `${baseUrl}/market`, changefreq: 'daily', priority: '0.9' },
    { loc: `${baseUrl}/market/catalogue`, changefreq: 'daily', priority: '0.9' },
    { loc: `${baseUrl}/market/meilleures-ventes`, changefreq: 'daily', priority: '0.9' },
    { loc: `${baseUrl}/market/cart`, changefreq: 'weekly', priority: '0.6' },
  ];
  const shopUrls = INITIAL_SHOPS.map((s) => ({
    loc: `${baseUrl}/market/shop/${encodeURIComponent(s.id)}`,
    changefreq: 'weekly',
    priority: '0.8',
  }));
  const productUrls = INITIAL_PRODUCTS.map((p) => ({
    loc: `${baseUrl}/market/product/${encodeURIComponent(p.id)}`,
    changefreq: 'weekly',
    priority: '0.7',
  }));

  const entries = [...staticUrls, ...shopUrls, ...productUrls]
    .map(
      (u) => `  <url>
    <loc>${u.loc}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`,
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>\n`;
}

async function authenticateAnyBearer(
  authHeader: string | string[] | undefined,
): Promise<{ uid: string; email?: string } | null> {
  const actor = await verifyBearerToken(authHeader);
  if (actor) {
    return { uid: actor.uid, email: actor.email };
  }
  const fb = await verifyFirebaseBearerToken(authHeader);
  if (fb) {
    return { uid: fb.uid, email: fb.email };
  }
  return null;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', true);

  app.use(
    helmet({
      contentSecurityPolicy: false,
      frameguard: false,
      crossOriginEmbedderPolicy: false,
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );

  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    next();
  });

  const allowedOrigins = new Set<string>([
    ...serverEnv.allowedCorsOrigins,
    ...(serverEnv.APP_URL && !serverEnv.APP_URL.startsWith('MY_')
      ? [serverEnv.APP_URL.replace(/\/$/, '')]
      : []),
    'http://localhost:3000',
    'http://127.0.0.1:3000',
  ]);

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) {
          callback(null, true);
          return;
        }
        const normalized = origin.replace(/\/$/, '');
        if (
          allowedOrigins.has(normalized) ||
          (serverEnv.NODE_ENV !== 'production' &&
            (normalized.startsWith('http://localhost:') ||
              normalized.startsWith('http://127.0.0.1:')))
        ) {
          callback(null, true);
          return;
        }
        callback(new Error('Origine CORS non autorisée.'));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    }),
  );

  // Raw body webhook parser MUST be mounted BEFORE express.json() for HMAC verification
  app.post(
    '/api/webhooks/fedapay',
    express.raw({ type: 'application/json', limit: '1mb' }),
    async (req, res) => {
      const secret = process.env.FEDAPAY_WEBHOOK_SECRET;
      if (!secret || secret.startsWith('MY_')) {
        res.status(503).json({
          error: 'FEDAPAY_WEBHOOK_SECRET non configurée sur le serveur.',
        });
        return;
      }

      const rawBuf = Buffer.isBuffer(req.body)
        ? req.body
        : Buffer.from(JSON.stringify(req.body ?? {}));

      const valid = verifyFedaPayWebhookSignature(
        rawBuf,
        req.headers['x-fedapay-signature'],
        secret,
      );
      if (!valid) {
        res.status(401).json({ error: 'Signature webhook FedaPay invalide.' });
        return;
      }

      try {
        const event = JSON.parse(rawBuf.toString('utf-8')) as {
          id?: string;
          name?: string;
          entity?: { id?: string | number; status?: string };
        };
        const txId = event.entity?.id ? String(event.entity.id) : '';
        const lockKey = `fedapay-webhook:${event.id || txId || 'evt'}:${event.name || 'unknown'}`;
        const firstProcess = await redisService.acquireIdempotencyLock(lockKey, 600);

        if (
          firstProcess &&
          txId &&
          event.entity?.status === 'approved'
        ) {
          const nowIso = new Date().toISOString();
          if (hasPostgresConfigured()) {
            const updatedOrders = await getPgPool().query<{
              id: string;
              order_number: string;
              payment_method: 'mtn_money' | 'moov_money' | 'cod' | 'card';
              total_fcfa: number;
            }>(
              `UPDATE orders SET payment_status = 'paid', updated_at = NOW()
               WHERE fedapay_transaction_id = $1
               RETURNING id, order_number, payment_method, total_fcfa`,
              [txId],
            );
            for (const ord of updatedOrders.rows) {
              await getPgPool()
                .query(
                  `INSERT INTO payment_transactions (
                     id, order_id, order_number, provider, provider_tx_id,
                     payment_method, expected_amount_fcfa, confirmed_amount_fcfa,
                     currency, status, verification_source, dedup_key, confirmed_at
                   ) VALUES ($1, $2, $3, 'fedapay', $4, $5, $6, $6, 'FCFA', 'paid', 'webhook', $7, NOW())
                   ON CONFLICT (dedup_key) DO UPDATE SET
                     status = 'paid',
                     confirmed_amount_fcfa = EXCLUDED.confirmed_amount_fcfa,
                     verification_source = 'webhook',
                     confirmed_at = COALESCE(payment_transactions.confirmed_at, NOW()),
                     updated_at = NOW()`,
                  [
                    `ptx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                    ord.id,
                    ord.order_number,
                    txId,
                    ord.payment_method || 'mtn_money',
                    ord.total_fcfa,
                    `fedapay:${txId}`,
                  ],
                )
                .catch(() => {});
            }
          } else {
            for (const [id, ord] of previewStore.orders.entries()) {
              if (ord.fedapayTransactionId === txId) {
                previewStore.orders.set(id, {
                  ...ord,
                  paymentStatus: 'paid',
                  updatedAt: nowIso,
                });
                previewStore.upsertPaymentTransaction({
                  id: `ptx-${ord.id || id}`,
                  orderId: ord.id || id,
                  orderNumber: ord.orderNumber,
                  provider: 'fedapay',
                  providerTxId: txId,
                  paymentMethod: ord.paymentMethod,
                  expectedAmountFcfa: ord.totalFcfa,
                  confirmedAmountFcfa: ord.totalFcfa,
                  currency: 'FCFA',
                  status: 'paid',
                  verificationSource: 'webhook',
                  dedupKey: `fedapay:${txId}`,
                  confirmedAt: nowIso,
                  createdAt: nowIso,
                  updatedAt: nowIso,
                });
              }
            }
          }
        }

        res.status(200).json({
          received: true,
          deduplicated: !firstProcess,
          event: event.name ?? 'unknown',
          transactionId: event.entity?.id ?? null,
          status: event.entity?.status ?? null,
        });
      } catch {
        res.status(400).json({ error: 'Payload webhook JSON invalide.' });
      }
    },
  );

  app.use(express.json({ limit: '10mb' }));

  const getBaseUrl = (req: express.Request) =>
    normalizeBaseUrl(
      req.headers['x-forwarded-proto'] ?? req.protocol,
      req.headers['x-forwarded-host'] ?? req.get('host'),
    );

  const paymentLimiter = createRateLimiter({
    bucket: 'payments',
    maxRequests: 25,
    windowSeconds: 60,
  });

  app.get('/api/health', async (_req, res) => {
    const dbHealth = await checkDatabaseHealth();
    res.json({
      ok: dbHealth.connected,
      service: 'goma-marketplace',
      runtime: `node-${process.version}`,
      database: dbHealth,
      redis: redisService.isConfigured() ? 'upstash' : 'memory-fallback',
      auth: serverEnv.hasSupabase ? 'supabase-jwt-hybrid' : 'autonomous-jwt',
    });
  });

  app.use('/api', createMarketplaceRouter());

  app.post('/api/uploads/product-image', paymentLimiter, async (req, res) => {
    const decoded = await authenticateAnyBearer(req.headers.authorization);
    if (!decoded) {
      res.status(401).json({
        error: 'Authentification requise pour téléverser une image produit.',
      });
      return;
    }

    const parsed = ProductImageUploadBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Données image manquantes.',
      });
      return;
    }

    try {
      const result = await processProductImageUpload({
        dataUrl: parsed.data.dataUrl,
        uid: decoded.uid,
        publicRoot: path.resolve(__dirname, 'public'),
      });
      res.status(200).json(result);
    } catch (err) {
      res.status(400).json({
        error:
          err instanceof Error ? err.message : 'Échec de validation image.',
      });
    }
  });

  app.post('/api/fedapay/checkout', paymentLimiter, async (req, res) => {
    const decoded = await authenticateAnyBearer(req.headers.authorization);
    if (!decoded) {
      res.status(401).json({ error: 'Authentification requise.' });
      return;
    }

    const parsed = FedaPayCheckoutBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error:
          parsed.error.issues[0]?.message || 'Paramètres de paiement invalides.',
      });
      return;
    }

    const { amountFcfa, orderNumber, customerName, callbackUrl } = parsed.data;
    const phone = parsed.data.phone || parsed.data.customerPhone || '';

    const idemOk = await redisService.acquireIdempotencyLock(
      `checkout:${decoded.uid}:${orderNumber}`,
      120,
    );
    if (!idemOk) {
      res.status(409).json({
        error: 'Session de paiement déjà initiée pour cette commande.',
      });
      return;
    }

    try {
      const result = await createFedaPayCheckoutSession({
        amountFcfa,
        orderNumber,
        customerEmail: parsed.data.customerEmail || decoded.email,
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
  });

  app.post('/api/orders/verify', paymentLimiter, async (req, res) => {
    const decoded = await authenticateAnyBearer(req.headers.authorization);
    if (!decoded) {
      res.status(401).json({ error: 'Authentification requise.' });
      return;
    }

    const parsed = FedaPayVerifyBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Identifiant transactionId requis.' });
      return;
    }

    try {
      const result = await verifyFedaPayTransaction(parsed.data.transactionId);
      res.status(200).json(result);
    } catch (err) {
      res.status(502).json({
        error:
          err instanceof Error
            ? err.message
            : 'Erreur lors de la vérification FedaPay.',
      });
    }
  });

  app.post(
    '/api/orders/:orderId/mark-paid',
    requireAuth,
    async (req: AuthenticatedRequest, res) => {
      const parsed = FedaPayVerifyBodySchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'transactionId requis.' });
        return;
      }
      const orderId = req.params.orderId;
      const nowIso = new Date().toISOString();
      if (hasPostgresConfigured()) {
        const updated = await getPgPool().query<{
          id: string;
          order_number: string;
          payment_method: 'mtn_money' | 'moov_money' | 'cod' | 'card';
          total_fcfa: number;
        }>(
          `UPDATE orders SET payment_status = 'paid', fedapay_transaction_id = $2, updated_at = NOW()
           WHERE id = $1 AND buyer_uid = $3
           RETURNING id, order_number, payment_method, total_fcfa`,
          [orderId, parsed.data.transactionId, req.actor!.uid],
        );
        const ord = updated.rows[0];
        if (ord) {
          await getPgPool()
            .query(
              `INSERT INTO payment_transactions (
                 id, order_id, order_number, provider, provider_tx_id,
                 payment_method, expected_amount_fcfa, confirmed_amount_fcfa,
                 currency, status, verification_source, dedup_key, confirmed_at
               ) VALUES ($1, $2, $3, 'fedapay', $4, $5, $6, $6, 'FCFA', 'paid', 'checkout_sync', $7, NOW())
               ON CONFLICT (dedup_key) DO UPDATE SET
                 status = 'paid',
                 confirmed_amount_fcfa = EXCLUDED.confirmed_amount_fcfa,
                 confirmed_at = COALESCE(payment_transactions.confirmed_at, NOW()),
                 updated_at = NOW()`,
              [
                `ptx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                ord.id,
                ord.order_number,
                parsed.data.transactionId,
                ord.payment_method || 'mtn_money',
                ord.total_fcfa,
                `fedapay:${parsed.data.transactionId}`,
              ],
            )
            .catch(() => {});
        }
      } else {
        const order = previewStore.orders.get(orderId);
        if (order && order.buyerUid === req.actor!.uid) {
          previewStore.orders.set(orderId, {
            ...order,
            paymentStatus: 'paid',
            fedapayTransactionId: parsed.data.transactionId,
            updatedAt: nowIso,
          });
          previewStore.upsertPaymentTransaction({
            id: `ptx-${order.id || orderId}`,
            orderId: order.id || orderId,
            orderNumber: order.orderNumber,
            provider: 'fedapay',
            providerTxId: parsed.data.transactionId,
            paymentMethod: order.paymentMethod,
            expectedAmountFcfa: order.totalFcfa,
            confirmedAmountFcfa: order.totalFcfa,
            currency: 'FCFA',
            status: 'paid',
            verificationSource: 'checkout_sync',
            dedupKey: `fedapay:${parsed.data.transactionId}`,
            confirmedAt: nowIso,
            createdAt: order.createdAt || nowIso,
            updatedAt: nowIso,
          });
        }
      }
      res.json({ ok: true });
    },
  );

  app.post('/api/notifications/order-confirmation', async (req, res) => {
    const decoded = await authenticateAnyBearer(req.headers.authorization);
    if (!decoded) {
      res.status(401).json({ error: 'Authentification requise.' });
      return;
    }

    const parsed = OrderConfirmationEmailBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(200).json({ sent: false, skipped: true });
      return;
    }

    const toEmail =
      parsed.data.toEmail || parsed.data.customerEmail || decoded.email || '';
    if (!toEmail) {
      res.status(200).json({ sent: false, skipped: true });
      return;
    }

    try {
      const result = await sendOrderConfirmationEmail({
        toEmail,
        orderNumber: parsed.data.orderNumber,
        customerName: parsed.data.customerName,
        totalFcfa: parsed.data.totalFcfa,
        city: parsed.data.city,
        deliveryMode: parsed.data.deliveryMode,
      });
      res.status(200).json(result);
    } catch {
      res.status(200).json({ sent: false });
    }
  });

  app.post('/api/notifications/order-sms', async (req, res) => {
    const decoded = await authenticateAnyBearer(req.headers.authorization);
    if (!decoded) {
      res.status(401).json({ error: 'Authentification requise.' });
      return;
    }

    const parsed = OrderSmsBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res
        .status(400)
        .json({ error: 'Numéro de téléphone et numéro de commande requis.' });
      return;
    }

    const { phone, orderNumber, totalFcfa } = parsed.data;
    const qrToken = parsed.data.qrToken || `GOMA-QR-${orderNumber}`;
    const deliveryMode =
      parsed.data.deliveryMode === 'pickup'
        ? 'Retrait point relais'
        : 'Livraison 48h';

    const formattedTotal = `${Math.max(0, Math.round(totalFcfa)).toLocaleString('fr-FR')} F`;
    const smsBody = `Goma Marketplace: Commande ${orderNumber} confirmee (${formattedTotal}). ${deliveryMode}. Code QR: ${qrToken}.`;

    const apiKey = process.env.AFRICASTALKING_API_KEY?.trim();
    const username = process.env.AFRICASTALKING_USERNAME?.trim();
    if (!apiKey || !username) {
      res.status(200).json({
        sent: false,
        mode: 'preview',
        phone,
        smsBody,
        providerHint: 'Passerelle SMS AfricaTalking non configurée',
      });
      return;
    }

    try {
      const normalizedTo = phone.startsWith('+')
        ? phone.replace(/\s+/g, '')
        : `+229${phone.replace(/\D+/g, '')}`;
      const bodyParams = new URLSearchParams({
        username,
        to: normalizedTo,
        message: smsBody,
      });
      if (process.env.AFRICASTALKING_SENDER_ID?.trim()) {
        bodyParams.set('from', process.env.AFRICASTALKING_SENDER_ID.trim());
      }
      const smsRes = await fetch(
        'https://api.africastalking.com/version1/messaging',
        {
          method: 'POST',
          headers: {
            apiKey,
            Accept: 'application/json',
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: bodyParams.toString(),
        },
      );
      if (!smsRes.ok) {
        res.status(200).json({
          sent: false,
          mode: 'preview',
          phone: normalizedTo,
          smsBody,
          providerHint: `Passerelle SMS indisponible (${smsRes.status})`,
        });
        return;
      }
      res.status(200).json({
        sent: true,
        mode: 'live',
        phone: normalizedTo,
        smsBody,
      });
    } catch {
      res.status(200).json({
        sent: false,
        mode: 'preview',
        phone,
        smsBody,
        providerHint: 'Envoi SMS différé (mode aperçu)',
      });
    }
  });

  app.post('/api/assistant', (_req, res) => {
    res.status(410).json({
      error: 'Assistant IA exclu de la V1 (prévu en v2).',
    });
  });

  const publicPath = path.resolve(__dirname, 'public');

  // Dynamic SEO files serving actual request host & full 32-product catalog
  app.get('/sitemap.xml', (req, res) => {
    const baseUrl = getBaseUrl(req);
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.send(buildDynamicSitemapXml(baseUrl));
  });

  app.get('/robots.txt', (req, res) => {
    const filePath = path.join(publicPath, 'robots.txt');
    if (fs.existsSync(filePath)) {
      let content = fs.readFileSync(filePath, 'utf-8');
      const baseUrl = getBaseUrl(req);
      content = content.replace(/https:\/\/[^\s<>"]+/g, (match) => {
        if (match.includes('sitemaps.org') || match.includes('schema.org'))
          return match;
        return baseUrl;
      });
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.send(content);
    } else {
      res.status(404).send('Not found');
    }
  });

  app.get('/llms.txt', (req, res) => {
    const filePath = path.join(publicPath, 'llms.txt');
    if (fs.existsSync(filePath)) {
      let content = fs.readFileSync(filePath, 'utf-8');
      const baseUrl = getBaseUrl(req);
      content = content.replace(/https:\/\/[^\s<>"]+/g, (match) => {
        if (match.includes('schema.org')) return match;
        return baseUrl;
      });
      res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
      res.send(content);
    } else {
      res.status(404).send('Not found');
    }
  });

  app.get('/llms-full.txt', (req, res) => {
    const filePath = path.join(publicPath, 'llms-full.txt');
    if (fs.existsSync(filePath)) {
      let content = fs.readFileSync(filePath, 'utf-8');
      const baseUrl = getBaseUrl(req);
      content = content.replace(/https:\/\/[^\s<>"]+/g, (match) => {
        if (match.includes('schema.org')) return match;
        return baseUrl;
      });
      res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
      res.send(content);
    } else {
      res.status(404).send('Not found');
    }
  });

  const setMediaCacheHeaders = (res: express.Response, filePath: string) => {
    const normalized = filePath.replace(/\\/g, '/');
    if (
      normalized.endsWith('/sw.js') ||
      normalized.endsWith('/dev-sw.js') ||
      /\/workbox-[^/]+\.js$/i.test(normalized)
    ) {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate, max-age=0');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Service-Worker-Allowed', '/');
    } else if (
      normalized.endsWith('/index.html') ||
      normalized.endsWith('.webmanifest') ||
      normalized.endsWith('/manifest.json')
    ) {
      if (!normalized.endsWith('/index.html')) {
        res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
      }
      res.setHeader('Cache-Control', 'no-cache, must-revalidate, max-age=0');
    } else if (
      normalized.includes('/optimized/images/') ||
      normalized.includes('/uploads/products/') ||
      normalized.includes('/assets/images/')
    ) {
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    } else if (normalized.includes('/og/images/')) {
      res.setHeader('Cache-Control', 'public, max-age=86400');
    }
  };

  app.use(express.static(publicPath, { setHeaders: setMediaCacheHeaders }));

  const httpServer = createServer(app);
  const disableHmr = process.env.DISABLE_HMR === 'true';

  if (process.env.NODE_ENV !== 'production') {
    const devSrcImagesPath = path.resolve(__dirname, 'src/assets/images');
    const devSrcImagesStatic = express.static(devSrcImagesPath, {
      setHeaders: (res) => {
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      },
    });
    app.use('/src/assets/images', (req, res, next) => {
      if (Object.keys(req.query).length > 0) {
        next();
        return;
      }
      devSrcImagesStatic(req, res, next);
    });

    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ...(disableHmr
          ? { hmr: false as const, ws: false as const }
          : { ws: { server: httpServer } }),
      },
      appType: 'spa',
    });

    if (disableHmr) {
      app.get('/@vite/client', async (_req, res, next) => {
        try {
          const result = await vite.transformRequest('/@vite/client');
          if (!result) {
            next();
            return;
          }
          const patched = result.code
            .replaceAll('await wsTransport.connect(handlers);', 'return;')
            .replaceAll('await wsTransport.disconnect();', 'return;')
            .replaceAll('wsTransport.send(data);', 'return;');
          res
            .status(200)
            .set({
              'Content-Type': 'application/javascript; charset=utf-8',
              'Cache-Control': 'no-cache',
            })
            .end(patched);
        } catch (err) {
          next(err);
        }
      });
    }

    app.use(async (req, res, next) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        next();
        return;
      }
      const reqPath = req.path || '/';
      if (
        reqPath.startsWith('/@') ||
        reqPath.startsWith('/src/') ||
        reqPath.startsWith('/node_modules/') ||
        reqPath.startsWith('/api/') ||
        /\.[a-z0-9]{1,16}$/i.test(reqPath)
      ) {
        next();
        return;
      }
      const accept = req.headers.accept || '';
      if (accept && !accept.includes('text/html') && !accept.includes('*/*')) {
        next();
        return;
      }

      try {
        const indexPath = path.resolve(__dirname, 'index.html');
        const rawTemplate = fs.readFileSync(indexPath, 'utf-8');
        const transformed = await vite.transformIndexHtml(
          req.originalUrl,
          rawTemplate,
        );
        const baseUrl = getBaseUrl(req);
        const meta = resolveOgMeta({ requestPath: req.originalUrl, baseUrl });
        const finalHtml = injectOgIntoHtml(transformed, meta, baseUrl);
        res
          .status(200)
          .set({
            'Content-Type': 'text/html; charset=utf-8',
            'Cache-Control': 'no-cache, no-store, must-revalidate, max-age=0',
            Pragma: 'no-cache',
            Expires: '0',
          })
          .end(finalHtml);
      } catch (err) {
        next(err);
      }
    });

    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(
      express.static(distPath, {
        index: false,
        setHeaders: setMediaCacheHeaders,
      }),
    );
    app.get('*', (req, res) => {
      const htmlPath = path.join(distPath, 'index.html');
      const rawHtml = fs.readFileSync(htmlPath, 'utf-8');
      const baseUrl = getBaseUrl(req);
      const meta = resolveOgMeta({ requestPath: req.originalUrl, baseUrl });
      const finalHtml = injectOgIntoHtml(rawHtml, meta, baseUrl);
      res
        .status(200)
        .set({
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-cache, no-store, must-revalidate, max-age=0',
          Pragma: 'no-cache',
          Expires: '0',
        })
        .send(finalHtml);
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(
      `Serveur Goma (propulsé par Delano Collection) démarré sur http://0.0.0.0:${PORT}`,
    );
  });
}

startServer();
