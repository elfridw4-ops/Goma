# GUIDE DE DÉPLOIEMENT — Goma (Delano Collection)

> Ce document est synchronisé avec `/deployment_guide.md`.

Dernière mise à jour : 2026-11-23  
Stack : React 19 + Vite 8 + Tailwind CSS v4 + TypeScript + Firebase Auth & Firestore + Express (`server.ts`) / Fonctions Serverless Vercel (`/api/*`) + `@google/genai` + FedaPay + Resend  
Plateforme cible : Vercel (+ Firebase Firestore & Authentication)

---

## 1. Prérequis

- Node.js `>= 20.0.0`
- `npm`
- Projet Firebase actif (`firebase-applet-config.json`) avec Google Sign-In activé et base Firestore provisionnée
- Clés API configurées dans Vercel Environment Variables (voir `docs/environment_variables.md`)

---

## 2. Commandes de build & validation

```bash
npm install
npm run lint
npx --yes tsx --test src/utils/marketplaceLogic.test.ts src/utils/ogMeta.test.ts firestore.rules.test.ts
npm run build
```

`npm run build` génère `dist/`, `api/_shell.html` et `api/_ogMeta.mjs`.

---

## 3. Configuration Vercel & Firebase

1. **Vercel (`vercel.json`)** :
   - `buildCommand`: `npm run build`
   - `outputDirectory`: `dist`
   - `functions.api/render.ts.includeFiles`: `api/_*`
2. **Domaine Firebase Auth** : ajouter le domaine Vercel et le domaine personnalisé dans *Authentication → Settings → Authorized domains*.
3. **Règles Firestore** : déployer `firestore.rules`.
4. **FedaPay Webhook** : pointer vers `https://[DOMAINE]/api/webhooks/fedapay` avec `FEDAPAY_WEBHOOK_SECRET`.

---

## 4. Vérifications post-déploiement

- `GET /api/health` → `{ "ok": true }`
- `GET /sitemap.xml` → XML valide contenant les 32 fiches articles et `/market/meilleures-ventes`
- Test d'une route produit inconnue (`/market/product/test-404`) → page 404 « Article introuvable »
- Test d'un partage Open Graph d'article → balise `og:image` pointant vers la photo de la variante `?img=`
- Test de commande en mode Livraison vs Retrait gratuit en boutique (`0 F`)
