# GUIDE DE DÉPLOIEMENT — Goma (Delano Collection)

Dernière mise à jour : 2026-11-23  
Stack : React 19 + Vite 8 + Tailwind CSS v4 + TypeScript + Firebase Auth & Firestore + Express (`server.ts`) / Fonctions Serverless Vercel (`/api/*`) + `@google/genai` + FedaPay + Resend  
Hébergement cible : Vercel (+ règles Firestore sur Firebase)

---

## 1. PRÉREQUIS

- Node.js `>= 20.0.0` (`engines.node` dans `package.json`)
- `npm`
- Compte Vercel connecté au dépôt GitHub
- Projet Firebase configuré dans `firebase-applet-config.json` (Firestore + Google Auth)
- Clé API Gemini (`GEMINI_API_KEY`)
- Optionnel en production : clés FedaPay (`FEDAPAY_SECRET_KEY`, `FEDAPAY_WEBHOOK_SECRET`) et Resend (`RESEND_API_KEY`)

---

## 2. VARIABLES D'ENVIRONNEMENT

Voir la source unique de vérité : [`docs/environment_variables.md`](docs/environment_variables.md).  
Les variables serveur (`GEMINI_API_KEY`, `FEDAPAY_SECRET_KEY`, `FEDAPAY_WEBHOOK_SECRET`, `RESEND_API_KEY`) ne doivent **jamais** être préfixées par `VITE_`.

---

## 3. COMMANDES DE BUILD & VÉRIFICATION

```bash
npm install
npm run lint
npx --yes tsx --test src/utils/marketplaceLogic.test.ts src/utils/ogMeta.test.ts firestore.rules.test.ts
npm run build
```

Le script `npm run build` (`vite build`) produit :
1. Le bundle client et le service worker PWA dans `dist/`.
2. `api/_shell.html` et `api/_ogMeta.mjs` utilisés par la fonction SSR Open Graph `api/render.ts`.

---

## 4. CONFIGURATION VERCEL (`vercel.json`)

- `buildCommand` : `npm run build`
- `outputDirectory` : `dist`
- `functions.api/render.ts.includeFiles` : `api/_*`
- Réécritures :
  - `/api/(.*)` → `/api/$1`
  - Toutes les routes SPA publiques → `/api/render?__path=/$1` afin d'injecter dynamiquement les balises Open Graph par article et page.

### Fonctions Serverless (`api/`)
- `api/render.ts` : rendu HTML avec métadonnées Open Graph dynamiques (utilise `api/_ogMeta.mjs` et `api/_shell.html`).
- `api/assistant.ts` : `POST /api/assistant` (Gemini).
- `api/health.ts` : `GET /api/health`.
- `api/uploads/product-image.ts` : `POST /api/uploads/product-image`.
- `api/fedapay/checkout.ts` : `POST /api/fedapay/checkout`.
- `api/orders/verify.ts` : `POST /api/orders/verify`.
- `api/webhooks/fedapay.ts` : `POST /api/webhooks/fedapay`.
- `api/notifications/order-confirmation.ts` : `POST /api/notifications/order-confirmation`.

---

## 5. RÈGLES FIREBASE AUTH & FIRESTORE

1. Vérifier que le domaine de production Vercel et le domaine personnalisé sont ajoutés dans **Firebase Console → Authentication → Settings → Authorized domains**.
2. Déployer `firestore.rules` sur l'instance Firebase du projet.
3. À la première connexion du Super Administrateur configuré, ouvrir `/admin` et lancer « Synchroniser le catalogue initial » si la collection `products` est vide.

---

## 6. CHECKLIST DE VÉRIFICATION POST-DÉPLOIEMENT

- [ ] `GET https://[DOMAINE]/api/health` retourne `{ "ok": true }`.
- [ ] `GET https://[DOMAINE]/sitemap.xml` retourne les 32 fiches produits valides, les boutiques et `/market/meilleures-ventes`.
- [ ] Partage d'une URL `/market/product/goma-robe-lin-doree?img=1` affiche la vignette correspondante côté Open Graph.
- [ ] Accès `/market/product/inexistant` affiche l'écran 404 « Article introuvable ».
- [ ] Connexion Google Firebase Auth opérationnelle sur le domaine déployé.
- [ ] Webhook FedaPay configuré vers `https://[DOMAINE]/api/webhooks/fedapay`.
