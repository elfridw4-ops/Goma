# GUIDE DE DÉPLOIEMENT — Goma (Delano Collection)

Dernière mise à jour : 2026-12-19  
Stack : React 19 + TypeScript + Vite 8 (Vercel) · Node.js >= 22 LTS / Express + Zod (Docker Railway) · PostgreSQL 16 + PostGIS + Auth (Supabase) · Redis (Upstash) · FedaPay + Resend

---

## 1. Prérequis

- Node.js `>= 22.0.0` et `npm`
- Projet **Supabase** (PostgreSQL 16 avec extension `postgis` activée + Auth Google OAuth optionnel)
- Service **Upstash Redis** (REST URL + Token)
- Compte **Railway** (déploiement Docker depuis `/Dockerfile`)
- Projet **Vercel** (front statique SPA/PWA + SSR Open Graph `api/render.ts`)
- Variables d'environnement configurées (voir `docs/environment_variables.md` et `.env.example`)

---

## 2. Commandes de build & validation locale

```bash
npm install
npm run lint
npm test
npm run build
npm run build:server
```

- `npm run build` génère `dist/`, `api/_shell.html` et `api/_ogMeta.mjs`.
- `npm run build:server` compile le backend dans `dist-server/server.mjs` pour Node 22.

---

## 3. Provisionnement Base de Données (Supabase PostgreSQL 16 + PostGIS)

1. Dans l'éditeur SQL Supabase (ou via `psql`), exécuter le script de migration initial :
   - `/db/migrations/0001_init_postgis.sql` (active `postgis` et `pgcrypto`, crée les 11 tables, les index spatiaux `GIST` et les politiques RLS).
2. Amorcer le catalogue et les points relais Bénin (idempotent) :
   ```bash
   DATABASE_URL="postgresql://..." npm run db:seed
   ```
3. Renseigner `DATABASE_URL`, `DATABASE_SSL="true"`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` et `SUPABASE_JWT_SECRET` dans Railway.

---

## 4. Déploiement Backend Docker (Railway)

1. Connecter le dépôt à **Railway** en utilisant le `/Dockerfile` racine (`node:22-alpine` multi-stage, utilisateur non-root `node`, `HEALTHCHECK` sur `/api/health`, port `3000`).
2. Configurer les secrets serveur sur Railway :
   - `NODE_ENV=production`, `PORT=3000`, `APP_URL`, `CORS_ORIGIN` (incluant le domaine Vercel exact).
   - `DATABASE_URL`, `DATABASE_SSL=true`.
   - `JWT_SECRET` (>= 32 caractères aléatoires) et `JWT_ISSUER=goma-delano-api`, plus `SUPABASE_*`.
   - `UPSTASH_REDIS_REST_URL` et `UPSTASH_REDIS_REST_TOKEN`.
   - `FEDAPAY_ENV=live`, `FEDAPAY_SECRET_KEY`, `FEDAPAY_WEBHOOK_SECRET`, `RESEND_API_KEY`, `RESEND_FROM_EMAIL`.
3. Pointer le webhook FedaPay vers `https://<domaine-railway>/api/webhooks/fedapay`.

---

## 5. Déploiement Frontend (Vercel)

1. Dans **Vercel**, configurer :
   - `buildCommand`: `npm run build`
   - `outputDirectory`: `dist`
   - `functions.api/render.ts.includeFiles`: `api/_*` (déjà défini dans `vercel.json`)
2. Variables d'environnement publiques Vercel :
   - `VITE_API_URL=https://<domaine-railway>`
   - `VITE_SUPABASE_URL` & `VITE_SUPABASE_ANON_KEY` (si Google OAuth Supabase activé)
   - Note : Ne jamais définir de secret serveur (`DATABASE_URL`, `JWT_SECRET`, `SUPABASE_SERVICE_ROLE_KEY`, `FEDAPAY_SECRET_KEY`) dans les variables `VITE_*`.

---

## 6. Vérifications post-déploiement

- `GET https://<domaine-railway>/api/health` → `{ "ok": true, "database": { "engine": "postgres-postgis", "connected": true }, "redis": "upstash" }`
- `GET https://<domaine-railway>/api/relay-points/nearby?lat=6.3654&lng=2.4183&radiusKm=20` → points relais triés par distance PostGIS
- `GET https://<domaine-vercel>/sitemap.xml` → XML valide contenant les boutiques et 32 fiches produits
- Route produit inconnue (`/market/product/test-404`) → page 404 « Article introuvable »
- Test d'un partage Open Graph d'article → balise `og:image` pointant vers la photo de la variante `?img=`
- Test de commande complète en mode Livraison vs Retrait gratuit en boutique (`0 F`)
