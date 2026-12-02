# Goma — Delano Collection

Marketplace béninoise dédiée à la mode **Neuf d’atelier** et **Friperie premier choix**, avec catalogue complet en FCFA, paiement Mobile Money (MTN Money, Moov Money, Carte via FedaPay ou paiement à la remise), expérience PWA hors-ligne et espaces Acheteur (« Mon Dressing ») / Vendeur / Administration.

---

## Aperçu des fonctionnalités

- **Vitrine & Marketplace (`/`, `/market`, `/market/catalogue`, `/market/shop/:shopId`)** : vitrine éditoriale (`#univers`, `#parcours`, `#boutiques`), bascule **Neuf / Frip**, filtres multi-critères (*Homme, Femme, Chaussure, Sacs, Bijoux, Enfant, Accessoires*), tailles, **nuancier multicolore à 23 teintes**, budget FCFA, proximité quartier Bénin / GPS (distance Haversine) et mode **Nouveautés (14 jours)**.
- **Meilleures ventes (`/market/meilleures-ventes`)** : classement Top 50 calculé exclusivement à partir des commandes valides avec filtres temporels, bascule quantité / chiffre d’affaires FCFA et évolution N-1.
- **Fiches produits & Livraison Bénin (`/market/product/:id`)** : stock temps réel, simulateur **Livraison à domicile** (`1 000 F` à Cotonou/Calavi, offerte dès `25 000 F`) ou **Retrait gratuit en boutique (`0 F`)**, avis acheteurs authentifiés, partage social natif (`ProductSharePanel`) et Open Graph dynamique par image (`?img=`).
- **Panier & Paiement atomique (`/market/cart`)** : réservation atomique du stock via transaction Firestore, règlement à la livraison ou redirection sécurisée FedaPay, confirmation non bloquante par e-mail.
- **Authentification, Mon Dressing & Rôles RBAC (`/market/login`, `/market/account`, `/market/vendor`, `/admin`)** : connexion Firebase Auth (Google), Mon Dressing (favoris synchronisés, tailles préférées, alertes réapprovisionnement, récemment vus), suivi/annulation/litige de commandes, demande d’ouverture boutique vendeur, tableau de bord vendeur avec **détection pixel `<canvas>` de couleur dominante à l’import photo**, et console d’administration.
- **PWA & Accès hors-ligne total** : Service Worker Workbox (`vite-plugin-pwa`, précache shell + WebP sans bloat `og/`, `ignoreVary` & préchauffage automatique dès l’activation sur toutes les routes `/` et `/market/*`), persistance Firestore multi-onglets (`persistentLocalCache` + bascule automatique `disableNetwork`/`enableNetwork`), repli session/catalogue en cache local (`marketplaceRepository`) et indicateur hors-ligne présent sur toute la plateforme.

---

## Stack technique

- **Front-end** : React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide Icons, Motion, `vite-plugin-pwa`.
- **Back-end & Serverless** : Express (`server.ts`) en développement/Node, fonctions Vercel (`/api/*`) en production.
- **Base de données & Auth** : Firebase Authentication + Cloud Firestore (`persistentLocalCache`) avec règles de sécurité RBAC (`firestore.rules`).
- **Paiements & Notifications** : FedaPay REST v1 (checkout, vérification, webhook HMAC-SHA256) et Resend (optionnel).

---

## Démarrage rapide

### Prérequis
- Node.js `>= 20.0.0`
- npm

### Installation et lancement

```bash
npm install
cp .env.example .env
npm run dev
```

L’application démarre sur `http://localhost:3000`.

### Scripts disponibles

| Script | Rôle |
|---|---|
| `npm run dev` | Démarre le serveur Express + middleware Vite sur le port 3000 |
| `npm run lint` | Vérifie le typage TypeScript (`tsc --noEmit`) |
| `npm run build` | Optimise les images WebP + LQIP, génère `api/_ogMeta.mjs`, `dist/` et la PWA |
| `npm run start` | Démarre l’application Node en production |

### Tests

```bash
npx --yes tsx --test src/utils/marketplaceLogic.test.ts src/utils/ogMeta.test.ts firestore.rules.test.ts
```

---

## Endpoints API principaux

- `GET /api/health` : vérification de disponibilité du service.
- `POST /api/uploads/product-image` : téléversement authentifié d’image produit (WebP/JPEG/PNG compressée `<= 110 Ko` vers `/uploads/products/`).
- `POST /api/fedapay/checkout` : création de session de paiement FedaPay (authentifiée).
- `POST /api/orders/verify` : vérification de statut d’une transaction FedaPay (authentifiée).
- `POST /api/webhooks/fedapay` : réception et vérification HMAC-SHA256 des événements FedaPay.
- `POST /api/notifications/order-confirmation` : envoi de confirmation de commande par e-mail (authentifiée).
- `GET /sitemap.xml` : génération dynamique du plan de site SEO.
- *(Retiré en V1)* `POST /api/assistant` et route `/market/assistant` : endpoint répondeur HTTP `410 Gone`, route SPA redirigée vers `/market`.

---

## Documentation détaillée

La documentation technique, graphique et opérationnelle complète est maintenue dans le dossier `docs/` (`charte_graphique.md`, `architecture.md`, `cahier_des_charges.md`, `decisions_log.md`, `tasks_tracking.md`, `seo.md`, `known_limitations.md`, `project_handover.md`, `todo_before_production.md`).
