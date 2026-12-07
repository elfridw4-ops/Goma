# 📋 Plan Technique Lot 01 (P0–P1) : Socle Persistance, Auth Réelle, RBAC & Paiements FedaPay

> **Fichier :** `plans/PLAN_2026-11-23_01-socle-bdd-auth-rbac-fedapay.md`  
> **Date de génération :** 2026-11-23T17:30:00+01:00  
> **Statut :** `[x] EN ATTENTE D'ARBITRAGE UTILISATEUR` / `[ ] APPROUVÉ` / `[ ] MODIFICATIONS SOUHAITÉES`  
> **Dépend de :** Validation du Plan Directeur (`PLAN_2026-11-23_00-plan-directeur-goma.md`)

---

## 1. 🎯 Contexte & Objectif

- **Objectif :** Éliminer l'ensemble des failles critiques (P0/P1) liées au stockage purement navigateur (`localStorage`), à l'authentification simulée, à l'absence de contrôle d'accès serveur (RBAC), à l'absence de décrémentation atomique de stock et à l'absence d'intégration de paiement réelle.
- **Agents mobilisés :** `CODE/Agents_Conception_Backend.md`, `CODE/AGENT-AUTH.md`, `SECURITY/AUDIT-SECURITE.md §BACKEND`, `FINANCIAL_SYSTEME/Agents_Integration_Fedapay.md`, `ANALYTICS_AND_FEEDBACK_USER/AGENT-EMAIL-RESEND.md`, `workflows/w-database-change-review.md`.

---

## 2. 🔍 Diagnostic & Preuves (Evidence-First)

- `src/services/marketplaceStorage.ts:16-23` : Toutes les entités critiques (`cart`, `session`, `customProducts`, `orders`, `accountWishlists`) résident uniquement en `localStorage`.
- `src/services/marketplaceStorage.ts:56-86` & `src/components/market/MarketLoginView.tsx:66-70` : `signInWithPhone` ignore le `password` ; `signInWithGoogle` connecte un profil fictif codé en dur (`Amina Tossou`, `+229 97 45 21 10`).
- `src/types/marketplace.ts:83-115` : `UserSession` sans `role` ni `status` ; `OrderConfirmation` sans `userId`, `status`, `paymentStatus`, ni `transactionId`.
- `src/App.tsx:453-476` : `handleCompleteOrder` ne vérifie ni les prix côté serveur, ni le stock disponible, ne décrémente pas `stockCount`, et valide la commande sans paiement réel.
- `server.ts:66` & `api/assistant.ts:95` : Troncature `.slice(0, 40)` du catalogue envoyé à Gemini `'gemini-4-hydrogen'`.

---

## 3. 🛠️ Plan d'Action Détaillé (Architecture Backend en 10 Blocs)

### Étape 1 : Provisionnement Infrastructure (Gate Consentement AI Studio)
- **Si Option A validée (Cloud SQL PostgreSQL + Drizzle + Firebase Auth) :**
  1. Exécuter séquentiellement le protocole `cloudsql-setup` (`CheckFeatureEligibility` → `show_aistudio_ui("cloudsql_setup")` → `CreateInstance` → `set_up_oauth` pour Firebase Auth).
  2. Installer `drizzle-orm`, `drizzle-kit`, `pg`, `@types/pg`, `firebase`, `firebase-admin`.
  3. Configurer `src/db/index.ts` (Pool par **Object Method** avec `SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, `SQL_DB_NAME`, jamais de `DATABASE_URL`) et `src/db/drizzle.config.ts` (`SQL_ADMIN_USER`, `SQL_ADMIN_PASSWORD`).
- **Si Option B validée (Firestore + Firebase Auth) :**
  1. Exécuter `show_aistudio_ui("firebase_setup")` → `GetFirebaseTos` → `ProvisionFirebase`.
  2. Rédiger `firebase-blueprint.json` et `firestore.rules` (Eight Pillars + lint `@firebase/eslint-plugin-security-rules`) puis `DeployRules`.

### Étape 2 : Modèle de Données Relationnel Cible (`src/db/schema.ts`)
- Tables principales à créer :
  - `users` (`id`, `uid` unique Firebase, `fullName`, `phone`, `email`, `role` enum `['buyer','seller','admin','super_admin']`, `status` `['active','suspended']`, `createdAt`, `updatedAt`).
  - `shops` (`id`, `ownerUid`, `name`, `slug`, `city`, `specialty`, `description`, `verificationStatus` `['pending','verified','rejected','suspended']`, `verifiedAt`, `createdAt`).
  - `products` (`id`, `shopId`, `reference`, `name`, `brand`, `condition`, `segment`, `priceFcfa`, `material`, `origin`, `sizes` jsonb, `stockCount`, `isUniquePiece`, `status` `['draft','published','archived','rejected']`, `publishedAt`, `updatedAt`, `createdAt`).
  - `product_images` (`id`, `productId`, `url`, `position`, `altText`).
  - `reviews` (`id`, `productId`, `authorUid`, `rating`, `comment`, `status` `['published','hidden']`, `verifiedPurchase`, `createdAt`).
  - `wishlists` (`uid`, `productId`, `createdAt`) — fusion atomique des favoris invités à la connexion (`POST /api/wishlist/sync`).
  - `orders` (`id`, `orderNumber`, `buyerUid`, `customerName`, `phone`, `city`, `address`, `deliveryMode` `['delivery','pickup']`, `paymentMethod`, `paymentStatus` `['pending','paid','failed','refunded']`, `orderStatus` `['pending_payment','confirmed','preparing','shipped','delivered','cancelled','disputed']`, `subtotalFcfa`, `shippingFcfa`, `totalFcfa`, `fedapayTransactionId`, `createdAt`, `updatedAt`).
  - `order_items` (`id`, `orderId`, `productId`, `shopId`, `productName`, `selectedSize`, `unitPriceFcfa`, `quantity`, `lineTotalFcfa`, `fulfillmentStatus`).
  - `payouts` (`id`, `shopId`, `amountFcfa`, `phoneOrAccount`, `method`, `status` `['requested','approved','sent','failed']`, `fedapayPayoutId`, `reviewedByUid`, `createdAt`).
  - `audit_logs` (`id`, `actorUid`, `action`, `targetType`, `targetId`, `metadata`, `createdAt`).
- Script de seed idempotent pour migrer les 3 boutiques et 32 articles initiaux (`INITIAL_SHOPS`, `INITIAL_PRODUCTS`) avec dates `publishedAt` cohérentes.

### Étape 3 : Authentification Réelle & Middleware RBAC (`src/middleware/auth.ts`)
- Supprimer le faux compte Google `Amina Tossou` et l'auth téléphone sans vérification (`src/services/marketplaceStorage.ts`).
- Implémenter côté client `signInWithPopup(auth, googleAuthProvider)` (et support lien de réinitialisation mot de passe / téléphone si activé dans la console Firebase), avec transmission du token ID Firebase (`Authorization: Bearer <token>`) — jamais stocké dans `localStorage`.
- Middleware Express `requireAuth` (vérification `adminAuth.verifyIdToken(token)` + upsert utilisateur en BDD) et `requireRole(...roles)` + contrôle d'appartenance (`assertShopOwnership` / `assertOrderAccess`) contre toute faille BOLA/BFLA.

### Étape 4 : API Checkout Atomique, Livraison & Intégration FedaPay (`server.ts`, `api/`)
- **Calcul serveur exclusif :** Rejeter tout prix envoyé par le client ; lire `priceFcfa`, `stockCount`, `status === 'published'` depuis la BDD dans une transaction SQL (`BEGIN ... FOR UPDATE`).
- **Correction règle livraison Cotonou (`src/utils/marketplaceLogic.ts:68`) :** Implémenter la règle arbitrée de manière unifiée entre frontend, backend et copie header/panier, plus support du mode `Retrait en boutique (Cotonou Haie Vive / Calavi)` à `0 F`.
- **Flux FedaPay (d'après `Agents_Integration_Fedapay.md`) :**
  1. `POST /api/orders` : Crée la commande (`pending_payment` si `mtn_money`/`moov_money`/`card`, ou `confirmed` si `cod`), réserve/décrémente atomiquement le stock. Pour FedaPay, appelle l'API FedaPay en entier `XOF` (`currency: { iso: 'XOF' }`, `FEDAPAY_ENV=sandbox|live`) et génère l'URL de paiement sécurisée.
  2. `POST /api/webhooks/fedapay` : Monté **avant** `express.json()` avec `express.raw({ type: 'application/json' })` pour vérifier strictement l'en-tête HMAC `x-fedapay-signature` (`FEDAPAY_WEBHOOK_SECRET`), gérer l'idempotence (`transaction.approved` / `transaction.declined` / `transaction.canceled`), et libérer le stock en cas d'annulation/échec.
  3. Retour client (`callback_url`) : Interroge uniquement l'état vérifié côté serveur (`GET /api/orders/:id/verify`), sans jamais faire confiance aux paramètres URL de retour.

### Étape 5 : Médias Uploadés, Emails Resend & Contexte IA
- **Upload images produits (`POST /api/uploads/product-image`) :** Validation MIME stricte (`image/jpeg`, `image/png`, `image/webp`), taille max 3 Mo, stockage sécurisé (stockage objet / Vercel Blob ou dossier persistant signé) — suppression de l'injection silencieuse de `FALLBACK_IMAGES_BY_SEGMENT`.
- **Emails transactionnels (Resend) :** Confirmation commande, confirmation paiement FedaPay, validation boutique vendeur, changement statut expédition (zéro PII en log, clé `RESEND_API_KEY` uniquement serveur).
- **Assistant IA (`/api/assistant.ts` & `server.ts`) :** Conserver `'gemini-4-hydrogen'`, lever la troncature `.slice(0, 40)` via pré-filtrage intelligent par intention/segment/budget sur les articles `published` en stock (`stockCount > 0`).

### Étape 6 : Variables d'environnement à déclarer (`.env.example`)
- Conserver `GEMINI_API_KEY`, `APP_URL`.
- Ajouter uniquement les noms de variables (sans valeurs secrètes) : `SQL_HOST`, `SQL_DB_NAME`, `SQL_USER`, `SQL_PASSWORD`, `SQL_ADMIN_USER`, `SQL_ADMIN_PASSWORD`, `FEDAPAY_SECRET_KEY`, `FEDAPAY_PUBLIC_KEY`, `FEDAPAY_WEBHOOK_SECRET`, `FEDAPAY_ENV`, `RESEND_API_KEY`, `SUPER_ADMIN_EMAIL`.

---

## 4. 🛡️ Matrice des Risques, Tests & Rollback

| Risque potentiel | Probabilité | Impact | Stratégie d'atténuation / Rollback |
| :--- | :---: | :---: | :--- |
| Échec de signature webhook FedaPay derrière proxy Express/Vercel | Moyen | Élevé | Monter `/api/webhooks/fedapay` avec `express.raw()` avant `express.json()` et tester via `.agents/tools/fedapay_test_webhook.js`. |
| Concurrence achat simultané sur une pièce unique friperie | Moyen | Critique | Transaction SQL `SELECT ... FOR UPDATE` + contrainte `CHECK (stock_count >= 0)`. |
| Token Firebase expiré durant un checkout | Faible | Moyen | Intercepteur client appelant `user.getIdToken(true)` sur erreur `401` avant de rediriger vers login. |
| **Rollback :** Dégradation critique post-migration | Faible | Élevé | Maintenir les migrations Drizzle versionnées (`drizzle/`) ; bascule possible vers lecture catalogue en cache si indisponibilité temporaire. |

- **Vérifications Lot 01 :**
  1. Tests API d'intégration : auth invalide `401`, escalade rôle `403`, achat hors stock `409`, webhook HMAC invalide `400`, webhook valide idempotent `200`.
  2. Simulation `.agents/tools/fedapay_test_webhook.js`.
  3. `compile_applet` et `lint_applet`.
