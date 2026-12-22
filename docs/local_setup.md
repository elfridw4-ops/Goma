# Installation Locale — Goma — Delano Collection

**Dernière mise à jour :** 19/12/2026

---

## Prérequis

| Outil | Version requise | Vérification |
|---|---|---|
| **Node.js** | `>= 22.0.0` (voir `package.json`) | `node --version` |
| **npm** | `>= 10.0.0` | `npm --version` |
| **Docker** | Recommandé (PostgreSQL 16 + PostGIS local) | `docker --version` |

---

## Point d'Entrée

- **Serveur unifié de développement & API** : `server.ts` (Express sur le port `3000` avec `vite.middlewares`, routeur `backend/routes/marketplace.ts` et endpoints `/api/*`).
- **Interface client SPA** : `index.html` → `src/main.tsx` → `src/App.tsx`.
- **Rendu Open Graph Vercel** : `api/render.ts` (utilise `api/_ogMeta.mjs`).

---

## Installation

```bash
git clone <URL_DU_DEPOT>
cd goma
npm install
cp .env.example .env
```

Sans `DATABASE_URL`, le serveur démarre automatiquement en **mode aperçu mémoire** pré-chargé (`backend/services/previewStore.ts`). Pour travailler avec PostgreSQL 16 + PostGIS en local :

```bash
docker compose up -d
DATABASE_URL="postgresql://goma:goma_local_dev_password@localhost:5432/goma_marketplace" DATABASE_SSL="false" npm run db:seed
```

---

## Développement

```bash
npm run dev
```

Lance `tsx server.ts` sur `http://localhost:3000` (API REST + Zod + Auth JWT + Vite SPA + PWA).

---

## Build

```bash
npm run build
npm run build:server
```

- `npm run build` compile le client dans `dist/`, génère le Service Worker PWA et produit `api/_ogMeta.mjs` + `api/_shell.html`.
- `npm run build:server` génère `dist-server/server.mjs` pour le conteneur Docker (`Dockerfile`).

Prévisualisation de la build locale en mode production :

```bash
NODE_ENV=production npm start
```

---

## Tests

Exécution de la suite unitaire complète (`node:test` via `tsx`) :

```bash
npm test
```

Couvre `src/utils/*.test.ts`, `backend/**/*.test.ts` et `firestore.rules.test.ts` (`53/53` tests passants).

---

## Lint & Vérification de Types

```bash
npm run lint
```

Exécute `tsc --noEmit` sur l'ensemble des fichiers TypeScript (`src/`, `backend/`, `db/`, `api/`, `server.ts`).

---

## Fichiers Importants

| Fichier | Rôle | À modifier quand ? |
|---|---|---|
| `backend/schemas/apiSchemas.ts` | Validation Zod des requêtes API | Ajout ou modification de payload HTTP |
| `backend/routes/marketplace.ts` | Routeur REST Marketplace & transactions SQL | Nouvelle route ou évolution règle métier serveur |
| `backend/services/db.ts` & `backend/services/redis.ts` | Pool `pg` / requêtes PostGIS & client Upstash Redis | Changement de requête SQL/spatiale ou clé cache |
| `db/migrations/0001_init_postgis.sql` & `db/seed.ts` | Schéma PostgreSQL 16 + PostGIS et script d'amorçage | Évolution de table, d'index GIST ou de seed |
| `src/services/marketplaceService.ts` & `src/services/apiClient.ts` | Couche client REST & jeton en mémoire JS | Évolution d'appel API côté frontend |
| `src/App.tsx` | Routeur client SPA, synchronisation Auth et panier | Ajout de route, règle globale de navigation |
| `server.ts` | Serveur Express principal, `helmet`, `cors`, webhooks FedaPay | Ajout d'endpoint transverse ou réglage HTTP |
| `Dockerfile` & `docker-compose.yml` | Image Docker Railway & PostgreSQL/PostGIS local | Modification du runtime Node ou des services Docker |

---

## Structure des Dossiers

```text
.
├── api/                     # Rendu SSR Open Graph Vercel & handlers partagés
├── backend/                 # Config env, middleware Auth/RateLimit, Zod schemas, services PG/Redis, routes REST
├── db/                      # Migrations SQL PostgreSQL 16 + PostGIS et script de seed idempotent
├── docs/                    # Système documentaire vivant
├── plans/                   # Plans d'architecture et arbitrages validés
├── public/                  # Icônes PWA, manifestes, robots.txt, llms.txt, sitemap.xml, assets/
├── src/
│   ├── components/          # Composants vitrine, market/ et pwa/
│   ├── data/                # Catalogue initial (32 produits, 3 boutiques)
│   ├── lib/                 # Client Supabase Auth optionnel
│   ├── services/            # apiClient, marketplaceService et stockage local hors-ligne
│   ├── types/               # Types TypeScript stricts marketplace & commandes
│   └── utils/               # Logique métier pure, thèmes, OG meta, compression + tests unitaires
├── Dockerfile               # Build multi-stage Node 22 Alpine pour Railway
├── docker-compose.yml       # PostgreSQL 16 + PostGIS local
├── server.ts                # Serveur Express unifié dev/Docker production
└── vercel.json              # Réécritures et inclusion api/_* pour Vercel
```
