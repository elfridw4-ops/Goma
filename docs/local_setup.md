# Installation Locale — Goma — Delano Collection

**Dernière mise à jour :** 23/11/2026

---

## Prérequis

| Outil | Version requise | Vérification |
|---|---|---|
| **Node.js** | `>= 20.0.0` (voir `package.json`) | `node --version` |
| **npm** | `>= 10.0.0` | `npm --version` |
| **Git** | Recommandé | `git --version` |

---

## Point d'Entrée

- **Serveur de développement & full-stack** : `server.ts` (Express sur le port `3000` avec `vite.middlewares` et endpoints `/api/*`).
- **Interface client SPA** : `index.html` → `src/main.tsx` → `src/App.tsx`.
- **Fonctions Serverless Vercel (production)** : `api/render.ts` et routes `/api/*.ts`.

---

## Installation

```bash
git clone <URL_DU_DEPOT>
cd goma
npm install
cp .env.example .env
```

Compléter `.env` avec au minimum `GEMINI_API_KEY` (voir `docs/environment_variables.md`).

---

## Développement

```bash
npm run dev
```

Lance `tsx server.ts` sur `http://localhost:3000`. Les routes API (`/api/assistant`, `/api/fedapay/checkout`, `/api/orders/verify`, `/api/webhooks/fedapay`, `/api/uploads/product-image`, `/api/notifications/order-confirmation`, `/api/health`) ainsi que l'injection OG et `/sitemap.xml` sont servis sur le même port.

---

## Build

```bash
npm run build
```

Exécute `vite build` :
- Compile le bundle client dans `dist/`.
- Génère le Service Worker PWA (`workbox`, limite configurée à 5 MiB).
- Exécute le hook `closeBundle` dans `vite.config.ts` pour générer `api/_ogMeta.mjs` (via `esbuild`) et `api/_shell.html` destinés à `api/render.ts`.

Prévisualisation de la build locale en mode serveur :

```bash
NODE_ENV=production npm start
```

---

## Tests

Exécution de la suite unitaire Node native (`node:test` via `tsx`) :

```bash
npx tsx --test src/utils/marketplaceLogic.test.ts src/utils/ogMeta.test.ts firestore.rules.test.ts
```

Couvre :
- Calcul des seuils de livraison Bénin (`1 000 F` / gratuit >= `25 000 F` / retrait `0 F`).
- Agrégation réelle des *Meilleures ventes* et fenêtres temporelles + deltas N-1.
- Validation stricte du filtre *Nouveautés* (`publishedAt < 14j`).
- Génération des métadonnées Open Graph par route produit/boutique et statut `404`.
- Contrôles statiques des règles de sécurité `firestore.rules`.

---

## Lint & Vérification de Types

```bash
npm run lint
```

Exécute `tsc --noEmit` sur l'ensemble des fichiers TypeScript (`src/`, `api/`, `server.ts`).

---

## Fichiers Importants

| Fichier | Rôle | À modifier quand ? |
|---|---|---|
| `src/App.tsx` | Routeur client SPA, synchronisation Auth/Firestore et gestion d'état globale | Ajout de route, règle globale de navigation ou flux panier |
| `src/services/firestoreMarketplace.ts` | Couche d'accès Firestore (abonnements, transactions stock, RBAC) | Modification des collections, requêtes ou transitions métier |
| `firestore.rules` | Règles de sécurité Firestore déployées | Tout changement de modèle de données ou de permission par rôle |
| `server.ts` | Serveur Express local + endpoints API + SSR OG dev | Ajout d'endpoint backend ou changement de politique CORS/cache |
| `api/render.ts` | Point d'entrée Serverless Vercel pour le rendu HTML + balises OG | Modification des routes SSR ou des en-têtes HTTP de cache |
| `vite.config.ts` | Configuration Vite, PWA Workbox et génération `api/_ogMeta.mjs` | Changement de plugins build ou limites d'assets PWA |

---

## Structure des Dossiers

```text
.
├── api/                     # Endpoints Vercel Serverless + rendu SSR Open Graph
├── docs/                    # Système documentaire vivant (16 documents)
├── public/                  # Icônes PWA, manifestes, robots.txt, llms.txt, sitemap.xml, assets/
├── src/
│   ├── components/          # Composants vitrine (Header, Hero, Scrolly) & market/ (Home, Catalogue, Cart, Admin, Vendor...)
│   ├── data/                # Catalogue initial (32 produits, 3 boutiques)
│   ├── lib/                 # Initialisation Firebase Auth & Firestore (named DB)
│   ├── services/            # Persistance Firestore & stockage local invité
│   ├── types/               # Types TypeScript stricts marketplace & commandes
│   └── utils/               # Logique métier pure, OG meta, compression upload + tests unitaires
├── firestore.rules          # Règles de sécurité Firebase
├── firebase-blueprint.json  # Schéma documentaire Firebase
├── server.ts                # Serveur Express unifié dev/Node production
└── vercel.json              # Réécritures et inclusion api/_* pour Vercel
```
