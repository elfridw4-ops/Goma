# Goma — Delano Collection

Marketplace béninoise dédiée à la mode **Neuf d’atelier** et **Friperie premier choix**, avec catalogue complet en FCFA, paiement Mobile Money (MTN Money, Moov Money, Carte via FedaPay ou paiement à la remise), espaces Acheteur / Vendeur / Administration et conseiller style IA.

---

## Aperçu des fonctionnalités

- **Vitrine & Marketplace (`/`, `/market`, `/market/catalogue`)** : navigation éditoriale béninoise, bascule **Neuf / Frip**, filtres multi-segments (*Homme, Femme, Chaussure, Sacs, Bijoux, Enfant, Accessoires*), recherche instantanée, tri par pertinence/récents/prix et mode **Nouveautés (14 jours)**.
- **Meilleures ventes (`/market/meilleures-ventes`)** : classement Top 50 calculé exclusivement à partir des commandes valides avec filtres temporels, bascule quantité / chiffre d’affaires FCFA et évolution N-1.
- **Fiches produits & Livraison Bénin (`/market/product/:id`)** : stock temps réel, simulateur **Livraison à domicile** (`1 000 F` à Cotonou/Calavi, offerte dès `25 000 F`) ou **Retrait gratuit en boutique (`0 F`)**, avis acheteurs authentifiés et partage Open Graph dynamique avec aperçu de la photo consultée.
- **Panier & Paiement atomique (`/market/cart`)** : réservation atomique du stock via transaction Firestore, règlement à la livraison ou redirection sécurisée FedaPay, confirmation non bloquante par e-mail.
- **Authentification & Rôles RBAC (`/market/login`, `/market/account`, `/market/vendor`, `/admin`)** : connexion Firebase Auth (Google), gestion du profil, favoris synchronisés, suivi/annulation/litige de commandes, demande d’ouverture boutique vendeur, tableau de bord vendeur et console d’administration.
- **Assistant IA (`/market/assistant`)** : conseiller acheteur sur l’intégralité du catalogue en stock et aide à la rédaction d’annonces vendeur (réservée aux vendeurs habilités).

---

## Stack technique

- **Front-end** : React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide Icons, Motion, `vite-plugin-pwa`.
- **Back-end & Serverless** : Express (`server.ts`) en développement/Node, fonctions Vercel (`/api/*`) en production.
- **Base de données & Auth** : Firebase Authentication + Cloud Firestore avec règles de sécurité RBAC (`firestore.rules`).
- **Paiements & Notifications** : FedaPay REST v1 (checkout, vérification, webhook HMAC-SHA256) et Resend (optionnel).
- **IA** : SDK `@google/genai`.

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
| `npm run build` | Construit le bundle front-end, la PWA et le résolveur OG dans `dist/` et `api/_ogMeta.mjs` |
| `npm run start` | Démarre l’application Node en production |

### Tests

```bash
npx --yes tsx --test src/utils/marketplaceLogic.test.ts src/utils/ogMeta.test.ts firestore.rules.test.ts
```

---

## Endpoints API principaux

- `GET /api/health` : vérification de disponibilité du service.
- `POST /api/assistant` : conseiller style acheteur et assistant rédaction vendeur.
- `POST /api/uploads/product-image` : téléversement authentifié d’image produit (JPEG/PNG/WebP).
- `POST /api/fedapay/checkout` : création de session de paiement FedaPay (authentifiée).
- `POST /api/orders/verify` : vérification de statut d’une transaction FedaPay (authentifiée).
- `POST /api/webhooks/fedapay` : réception et vérification HMAC-SHA256 des événements FedaPay.
- `POST /api/notifications/order-confirmation` : envoi de confirmation de commande par e-mail (authentifiée).
- `GET /sitemap.xml` : génération dynamique du plan de site SEO.

---

## Documentation détaillée

La documentation technique et opérationnelle complète est maintenue dans le dossier `docs/` (`architecture.md`, `environment_variables.md`, `deployment_guide.md`, `legal_compliance.md`, `decisions_log.md`, `tasks_tracking.md`).
