# Journal des Décisions Architecturales (ADR) — Goma

---
### ADR-001 — Conservation du modèle IA `gemini-4-hydrogen`
- **Date** : 23/11/2026
- **Statut** : Acceptée
- **Contexte** : L'assistant acheteur et vendeur repose sur l'API Google GenAI dans `/api/assistant.ts` et `server.ts`.
- **Décision** : Conserver impérativement le modèle `gemini-4-hydrogen` sans modification, tout en supprimant le plafond `.slice(0, 40)` qui tronquait le catalogue transmis au contexte IA.
- **Alternatives envisagées** :
  1. Remplacer le modèle IA — Rejetée par contrainte stricte projet (`P-BLOQUANTS.md §MODEL`).
- **Conséquences** :
  - Positives : Recommandations cohérentes sur 100 % des articles publiés en stock.
  - Négatives : Légère hausse de tokens consommés proportionnelle au nombre d'articles actifs.
- **Documents impactés** : `docs/architecture.md`, `docs/ai_context.md`.
---

---
### ADR-002 — Adoption de Firebase Auth + Cloud Firestore comme source de vérité RBAC & Stocks
- **Date** : 23/11/2026
- **Statut** : Acceptée
- **Contexte** : L'application v1 utilisait uniquement `localStorage` et un faux compte simulé sans persistance partagée, ni contrôle d'accès serveur, ni gestion de stock.
- **Décision** : Utiliser Firebase Authentication (Google Sign-In) et Cloud Firestore (avec `firestore.rules` 8 piliers) pour les comptes, profils privés, boutiques, produits, avis, commandes atomiques (`runTransaction`), retraits, favoris et journal d'audit. Seuls le panier navigateur et les favoris hors-connexion restent en `localStorage` avant synchronisation à la connexion.
- **Alternatives envisagées** :
  1. Conserver `localStorage` — Rejetée car impossible de partager les commandes entre acheteur, vendeur et admin.
  2. Base SQL dédiée — Rejetée après validation utilisateur pour Firebase / Firestore déjà provisionné.
- **Conséquences** :
  - Positives : Transactions atomiques anti-survente, RBAC réel, isolation des PII dans `/users/{uid}/private/info`.
  - Négatives : En environnement Starter Tier sans clé de service Admin Firestore, les lectures/écritures Firestore passent par le SDK client authentifié sous contrôle strict des `firestore.rules`, tandis que la vérification des tokens HTTP côté `/api/*` passe par `firebase-admin/auth`.
- **Documents impactés** : `docs/architecture.md`, `docs/local_setup.md`, `docs/provider_audit.md`, `security_spec.md`.
---

---
### ADR-003 — Calcul des Meilleures Ventes uniquement sur commandes réelles et empty state strict
- **Date** : 23/11/2026
- **Statut** : Acceptée
- **Contexte** : Les « Meilleures ventes » étaient auparavant pilotées par un booléen statique `isBestSeller` dans le catalogue de démonstration.
- **Décision** : Implémenter `computeBestSellers` agrégeant uniquement les commandes valides (`paymentStatus` payé ou `cod_confirmed`, hors `cancelled` et `refunded`) sur 9 fenêtres temporelles + plage personnalisée, avec bascule quantité / CA FCFA et écart N-1. Si aucune vente n'existe sur la période, afficher un état vide propre (`0` donnée factice).
- **Alternatives envisagées** :
  1. Injecter des ventes simulées — Rejetée (contraire aux règles de véracité métier et zéro donnée fictive).
- **Conséquences** :
  - Positives : Transparence commerciale exacte et réutilisation de la logique pure testée unitairement.
  - Négatives : Tant qu'un compte visiteur est déconnecté (sans accès global aux commandes privées des clients), la section affiche l'état vide propre.
- **Documents impactés** : `docs/cahier_des_charges.md`, `docs/architecture.md`.
---

---
### ADR-004 — Bundling isolé de `ogMeta` pour le runtime ESM Vercel (`api/_ogMeta.mjs`)
- **Date** : 23/11/2026
- **Statut** : Acceptée
- **Contexte** : Sur Vercel Node ESM, `api/render.ts` échouait avec `ERR_MODULE_NOT_FOUND` en important dynamiquement `src/utils/ogMeta` sans extension `.js`.
- **Décision** : Compiler `src/utils/ogMeta.ts` via `esbuildSync` pendant le hook `closeBundle` de `vite.config.ts` vers `api/_ogMeta.mjs`, inclus dans le package Vercel via `vercel.json`.
- **Alternatives envisagées** :
  1. Dupliquer manuellement la table des produits dans `api/render.ts` — Rejetée car source de désynchronisation.
- **Conséquences** :
  - Positives : Zéro désynchronisation entre le SSR Open Graph Vercel et les 32 produits du catalogue.
  - Négatives : Nécessite de lancer `npm run build` pour régénérer `api/_ogMeta.mjs`.
- **Documents impactés** : `docs/deployment_guide.md`, `docs/seo.md`.
---

---
### ADR-005 — Paiement FedaPay REST v1 avec Webhook HMAC et mode dégradé contrôlé
- **Date** : 23/11/2026
- **Statut** : Acceptée
- **Contexte** : Les paiements MTN Money, Moov Money et Carte étaient uniquement déclaratifs.
- **Décision** : Ajouter les endpoints serveur authentifiés `/api/fedapay/checkout`, `/api/orders/verify` et le webhook signé HMAC-SHA256 `/api/webhooks/fedapay` (monté avant `express.json()` via `express.raw` dans `server.ts`). En l'absence de `FEDAPAY_SECRET_KEY`, l'endpoint retourne proprement `mode: 'preview_pending'` sans casser le flux de commande atomique.
- **Alternatives envisagées** :
  1. Appeler FedaPay directement depuis le navigateur — Rejetée car exposerait la clé secrète FedaPay.
- **Conséquences** :
  - Positives : Sécurité bancaire préservée et activation immédiate par simple ajout des clés dans l'environnement.
  - Négatives : Tant que `FEDAPAY_SECRET_KEY` est vide, les commandes en ligne restent en `paymentStatus: 'pending'`.
- **Documents impactés** : `docs/environment_variables.md`, `docs/provider_audit.md`, `docs/legal_compliance.md`.
---

---
### ADR-006 — Découplage Charte de Marque (« Argile & Moutarde ») vs Nuancier Produits Multicolore (23 teintes)
- **Date** : 02/12/2026
- **Statut** : Acceptée
- **Contexte** : Les produits du catalogue initial sans champ `color` explicite subissaient une inférence textuelle naïvement ordonnée (`deriveProductColor`), provoquant des faux positifs (ex. « boucle laiton » sur une casquette marron classée `Moutarde`) et le nuancier était limité à 8 tons terreux proches de la charte UI *Argile & Moutarde*.
- **Décision** : Réserver la palette *Argile & Moutarde* strictement à l'identité visuelle UI/marque, étendre `ProductColor` à **23 teintes textiles complètes** (incluant `Blanc`, `Bleu`, `Vert`, `Rouge`, `Jaune`, `Orange`, `Rose`, `Violet`, `Multicolore`, etc.) sur l'UI, `firebase-blueprint.json` et `firestore.rules`, filtrer les mentions de quincaillerie secondaire dans `deriveProductColor`, expliciter la couleur exacte sur le catalogue initial (`src/data/catalog.ts`), et intégrer une détection pixel `<canvas>` locale (`src/utils/colorDetection.ts`) suggérant la couleur dominante lors de l'upload photo vendeur (`MarketVendorView`).
- **Alternatives envisagées** :
  1. Appeler une API Vision externe à chaque upload — Rejetée (latence, coût et blocage hors-ligne).
- **Conséquences** :
  - Positives : Pastilles et filtres fidèles à la photographie réelle de tout article multicolore sans dépendance réseau.
  - Négatives : Nécessite de maintenir la liste des 23 couleurs synchronisée entre `src/types/marketplace.ts`, `firebase-blueprint.json` et `firestore.rules`.
- **Documents impactés** : `docs/charte_graphique.md`, `docs/architecture.md`, `docs/cahier_des_charges.md`, `firebase-blueprint.json`, `firestore.rules`.
---

---
### ADR-007 — Retrait de l'assistant IA de la V1 publique & Renforcement PWA hors-ligne complet
- **Date** : 02/12/2026
- **Statut** : Acceptée
- **Contexte** : L'application V1 recentre l'expérience utilisateur sur la vitrine, les filtres multi-critères précis, Mon Dressing et l'accès hors-ligne complet (cache images + Firestore multi-onglets).
- **Décision** : Rediriger `/market/assistant` vers `/market`, retourner HTTP `410 Gone` sur `POST /api/assistant`, activer `persistentLocalCache` + `persistentMultipleTabManager` dans `src/lib/firebase.ts`, générer les images WebP responsive + LQIP (`scripts/optimize-images.mjs`) et étendre le Service Worker Workbox (`maximumFileSizeToCacheInBytes: 6 MiB` + `StaleWhileRevalidate` images).
- **Alternatives envisagées** :
  1. Laisser `/market/assistant` actif en façade sans usage prioritaire — Rejetée pour garder une V1 épurée et déterministe.
- **Conséquences** :
  - Positives : Navigation mobile/desktop plus claire et fonctionnement hors-ligne vérifié (catalogue, favoris, fiche produit et images cachées).
- **Documents impactés** : `README.md`, `docs/architecture.md`, `docs/seo.md`, `docs/known_limitations.md`, `docs/project_handover.md`.
---

---
### ADR-008 — Accès hors-connexion total multi-routes (Vitrine + Marketplace, Dev & Prod) & pilotage réseau Firestore
- **Date** : 02/12/2026
- **Statut** : Acceptée
- **Contexte** : En environnement de prévisualisation Vite dev (`dev-dist/sw.js`), `navigateFallbackAllowlist` se limitait à `/`, les modules ES Vite et `/firebase-applet-config.json?import` émettaient `Vary: Origin`, et la Vitrine (`/`) n'affichait pas `<OfflineIndicator />`. De plus, en production, le précache incluait ~26 Mo d'images OG/JPG brutes inutiles au runtime SPA et les listeners Firestore spammaient la console hors ligne.
- **Décision** :
  1. Étendre `vite.config.ts` : alléger le précache production (exclusion `og/**`, `og-image.*`, `src/assets/**`) tout en gardant le shell SPA et les 70 variantes `.webp` ; configurer `devOptions.navigateFallbackAllowlist` sur toutes les routes SPA hors `/api/` et `/@` et cacher les modules dev/polices avec `matchOptions: { ignoreVary: true }`.
  2. Préchauffer polices Google, manifeste et ressources critiques dans `src/main.tsx` dès `navigator.serviceWorker.ready`.
  3. Piloter `disableNetwork(db)` / `enableNetwork(db)` via `setFirestoreNetworkEnabled` (`src/lib/firebase.ts`) lors des transitions `online`/`offline`, avec repli cache local (`marketplaceRepository` + `isOfflineError` dans `src/utils/offlineHelpers.ts`) pour catalogue, boutiques, session et favoris.
  4. Monter `<OfflineIndicator />`, `<PWABanner />` et les notifications sur la Vitrine (`/`) en plus de la Marketplace, et garder Google Sign-In lorsqu'offline.
- **Alternatives envisagées** :
  1. Page d'erreur hors ligne statique `/offline.html` — Rejetée car l'utilisateur souhaite naviguer et interagir avec toute la plateforme sans connexion.
- **Conséquences** :
  - Positives : Navigation, rechargement direct sur toute route (`/`, `/market`, `/market/catalogue`, `/market/product/:id`, `/market/cart`, `/market/account`), panier et favoris fonctionnent sans connexion en dev comme en production, avec précache allégé.
---
### ADR-009 — Système de Design Variables CSS & Tailwind v4 `@theme` (Clair :root & Sombre .dark / prefers-color-scheme)
- **Date** : 02/12/2026
- **Statut** : Acceptée
- **Contexte** : L'utilisateur a fourni le système de variables CSS officiel pour le Mode Clair (`:root`) et le Mode Sombre (`@media (prefers-color-scheme: dark)` & `.dark`), ainsi que le mapping Tailwind CSS v4 `@theme` (couleurs, espacements, rayons, ombres, polices). L'application doit supporter le basculement transparent (Système / Clair / Sombre), respecter les ratios WCAG AA, maintenir le découplage avec le nuancier produit de 23 teintes, et éliminer tout style hexadécimal hardcodé non synchronisé.
- **Décision** :
  1. Déclarer dans `src/index.css` les tokens complets `:root`, `@media (prefers-color-scheme: dark) { :root:not(.light) { ... } }`, `.dark`, et le bloc `@theme` Tailwind v4 avec `@custom-variant dark (&:where(.dark, .dark *));`.
  2. Créer `src/utils/theme.ts` et `src/utils/useTheme.ts` pour la gestion réactive et multi-onglets de `goma_theme` (`system` | `light` | `dark`), avec script synchrone inline dans `index.html` pour bloquer tout flash de style non stylé (FOUC) et aligner `<meta name="theme-color">`.
  3. Migrer l'ensemble des composants Vitrine et Marketplace vers les tokens sémantiques (`bg-bg-canvas`, `bg-bg-surface-1`, `bg-bg-surface-2`, `border-border`, `text-text-high`, `text-text-medium`, `text-secondary`, etc.).
  4. Préserver les fonds blancs `p-1`/`p-1.5` derrière les QR codes de commande et de reçu pour garantir la lecture par les scanners en mode sombre.
  5. Offrir un sélecteur 3-voies dans l'en-tête et sur la page Mon Dressing (`/market/account`).
- **Alternatives envisagées** :
  1. Forcer un seul mode clair ou sombre universel — Rejetée car l'utilisateur a expressément demandé les deux modes et la configuration Tailwind.
  2. Inverser les couleurs par filtre CSS `invert()` — Rejetée car elle altère les photographies des vêtements.
- **Conséquences** :
  - Positives : Expérience de lecture confortable en plein jour et de nuit, conformité WCAG AA (> 4.8:1 pour les textes), préservation intégrale des 23 couleurs d'articles.
- **Documents impactés** : `src/index.css`, `src/utils/theme.ts`, `src/utils/useTheme.ts`, `index.html`, `src/components/**`, `docs/charte_graphique.md`, `RAPPORT_AGENTS.md`.
---

---
### ADR-010 — Migration vers la Stack Définitive (Vercel + Railway Docker Node 22/Express/Zod + Supabase PostgreSQL 16/PostGIS + Upstash Redis + Auth Hybride)
- **Date** : 19/12/2026
- **Statut** : Acceptée et implémentée (`plans/PLAN_2026-12-07_migration-stack-definitive.md`)
- **Contexte** : L'utilisateur a arrêté les arbitrages définitifs d'infrastructure et d'authentification :
  - **Frontend** : React >= 18 + TypeScript + Vite déployé sur **Vercel**.
  - **Backend** : Node.js >= 22 LTS / Express + TypeScript + **Zod**, déployé en conteneur **Docker** (`node:22-alpine`) sur **Railway**.
  - **Base de données** : **PostgreSQL 16** + **PostGIS** (`GEOGRAPHY(Point, 4326)`, index `GIST`) sur **Supabase**, accès SQL natif paramétré (`pg`).
  - **Cache / Rate-limiting / Idempotence** : **Redis** sur **Upstash** (`@upstash/redis`).
  - **Authentification** : Bascule hors Firebase vers une couche hybride **Supabase Auth (Google OAuth) + JWT HS256 autonome Express** (`jose` + `scryptSync` + jeton stocké exclusivement en mémoire JS côté client).
- **Décision** :
  1. Conteneuriser le backend Express dans `Dockerfile` (`node:22-alpine`, build `dist-server/server.mjs`) et fournir `docker-compose.yml` PostGIS local.
  2. Définir le schéma relationnel et spatial complet dans `db/migrations/0001_init_postgis.sql` + script de seed idempotent `db/seed.ts`.
  3. Valider chaque requête HTTP via `backend/schemas/apiSchemas.ts` (Zod), sécuriser les stocks par transactions SQL `SELECT ... FOR UPDATE` (`backend/routes/marketplace.ts`), et appliquer `helmet`, CORS allowlistée et rate-limiting glissant (`backend/services/redis.ts`).
  4. Migrer le frontend React vers `src/services/marketplaceService.ts` + `src/services/apiClient.ts` + `src/lib/supabase.ts`, tout en conservant un repli mémoire serveur transparent lorsque `DATABASE_URL` est absente en prévisualisation.
- **Conséquences** :
  - Positives : Intégrité transactionnelle SQL anti-survente, géolocalisation PostGIS réelle au Bénin, découplage propre Frontend/Backend, zéro stockage persistant de jeton sensible dans `localStorage`.
  - Négatives : Les paquets legacy `firebase` et `firebase-admin` restent provisoirement dans `package.json` pour préserver les tests historiques `firestore.rules.test.ts` tant que la décommission définitive de l'environnement Firebase n'est pas déclenchée.
- **Documents impactés** : `plans/PLAN_2026-12-07_migration-stack-definitive.md`, `README.md`, `docs/architecture.md`, `docs/deployment_guide.md`, `docs/environment_variables.md`, `docs/tasks_tracking.md`, `docs/provider_audit.md`, `RAPPORT_AGENTS.md`.
---

---
### ADR-011 — Déploiement complet de la matrice RBAC V1 (6 rôles, niveaux 0–5, anti-IDOR, QR Relais & APDP)
- **Date** : 19/12/2026
- **Statut** : Acceptée et implémentée (`matrice_rbac_projet (1).json`)
- **Contexte** : Le fichier `matrice_rbac_projet (1).json` formalise les 22 contrats fonctionnels et sécuritaires de la V1 : fermeture des brèches IDOR sur les commandes/produits/retraits/avis, ajout du rôle `relay_operator` avec QR code signé HMAC à usage unique, niveaux dynamiques `0..5` configurables par le Super Admin (`0`), minimisation PII pour vendeurs et relais, verrouillage anti-force-brute `423`, révocation JWT `jti`, journal d'audit WORM chaîné SHA-256 et portabilité/anonymisation APDP.
- **Décision** :
  1. Étendre PostgreSQL via `db/migrations/0002_rbac_v1_matrix.sql` (`admin_action_permissions`, `permission_matrix_changes`, `confusion_reports`, `subscriptions`, `loyalty_ledger`, `banners` et colonnes `permission_level`, `qr_used_at`, `prev_hash`, `entry_hash`).
  2. Isoler toute la logique pure/crypto RBAC dans `backend/services/rbac.ts` et la couvrir par tests unitaires (`backend/services/rbac.test.ts`).
  3. Appliquer les contrôles serveur dans `backend/middleware/auth.ts`, `backend/services/redis.ts` et `backend/routes/marketplace.ts`, sans aucune dépendance IA en V1 (`/api/assistant` maintenu en `410 Gone`).
  4. Aligner les vues UI (`MarketLoginView`, `MarketAccountView`, `ProductDetailView`, `MarketVendorView`, `MarketAdminView`).
- **Conséquences** :
  - Positives : Zéro faille IDOR connue sur les mutations sensibles, séparation claire des habilitations jusqu'à 6 niveaux administratifs, traçabilité cryptographique et conformité APDP Bénin.
- **Documents impactés** : `README.md`, `docs/architecture.md`, `docs/security_spec.md`, `docs/tasks_tracking.md`, `RAPPORT_AGENTS.md`.
---

---
### ADR-012 — Règles de livraison par vendeur, mises à jour PWA instantanées et refonte Galerie Favoris
- **Date** : 24/12/2026
- **Statut** : Acceptée et implémentée
- **Contexte** : Le bandeau global figé (« Livraison offerte dès 25 000 F ») ne reflétait pas la réalité métier où chaque boutique fixe ses propres frais et son éventuel seuil de gratuité ; par ailleurs, la mise en cache agressive HTML/SW/dev-modules obligeait l'utilisateur à rafraîchir plusieurs fois pour voir ses changements, et la page Favoris devait adopter une présentation galerie éditoriale inspirée du second écran de référence (`Money.jpg`).
- **Décision** :
  1. **Livraison configurable par boutique (`0003_shop_delivery_rules.sql`)** : ajout de `delivery_fee_fcfa` et `free_shipping_threshold_fcfa` (nullable) sur `shops`, exposition de `PATCH /api/vendor/shop` protégé RBAC + ownership, onglet dédié « Livraison » dans `MarketVendorView`, calcul dynamique dans `calculateCartTotals` / `checkDeliveryByCity` / `formatShopDeliverySummary`, et suppression définitive du bandeau d'annonce global au-dessus de `MarketHeader`.
  2. **Propagation immédiate des mises à jour PWA** : activation de `skipWaiting: true` et `clientsClaim: true` dans `vite.config.ts`, suppression du cache dev `goma-vite-dev-modules`, passage de `webmanifest` en `NetworkFirst`, en-têtes HTTP `no-cache, no-store, must-revalidate` sur HTML/API/SW dans `server.ts`, `api/render.ts` et `vercel.json`, purge automatique des caches dev hérités et vérification active `registration.update()` + rechargement sécurisé sur `controllerchange` (`src/utils/swUpdateLogic.ts`, `src/main.tsx`, `PWABanner.tsx`).
  3. **UX Mobile Fullscreen & Galerie Favoris** : refonte de l'onglet Favoris dans `MarketAccountView` en grille portrait 2 colonnes (`aspect-[3/4]`, puces filtrables `×`, ajout panier `+`/`✓`, dock flottant sombre), couplée aux écrans dédiés `/market/shop/:shopId`, `/market/become-seller`, `OrderPreviewModal`, `SupportLegalSheet` et au masquage du footer mobile sur panier/favoris/compte/connexion.
- **Alternatives envisagées** :
  1. Conserver un tarif unique plateforme — Rejetée car contraire à l'autonomie logistique des vendeurs Goma.
  2. Laisser un TTL CDN de 60s sur `api/render.ts` et cache `StaleWhileRevalidate` sur le shell dev — Rejetée car responsable des rafraîchissements multiples observés.
- **Conséquences** :
  - Positives : Transparence commerciale par boutique, propagation en un seul chargement dès déploiement ou redémarrage serveur, et navigation mobile plein écran cohérente avec l'identité Argile & Moutarde.
- **Documents impactés** : `README.md`, `docs/cahier_des_charges.md`, `docs/ai_context.md`, `docs/project_handover.md`, `docs/tasks_tracking.md`.
---

---
### ADR-013 — Déploiement des 7 contrats de rapports administratifs & financiers en lecture seule (`Africa/Porto-Novo`, PII 0–1, PDF/CSV)
- **Date** : 30/12/2026
- **Statut** : Acceptée et implémentée (`theo_contrats_goma.json`)
- **Contexte** : Sept nouveaux contrats fonctionnels ajoutés à `theo_contrats_goma.json` exigent un socle commun de génération documentaire et 6 rapports administratifs et financiers (encaissements journaliers, rapprochement paiements/commandes, commissions Goma, reversements vendeurs, journal des annulations, journal des remboursements) sans jamais modifier les transactions sources, sans fabriquer de taux ou justificatifs absents et avec protection stricte des données personnelles.
- **Décision** :
  1. **Schéma & traçabilité (`0004_admin_financial_reports.sql`)** : création des tables `payment_transactions`, `order_status_events`, `refund_records`, `refund_validation_events`, `commission_allocations`, extension de `payout_requests` (`external_ref`, `confirmed_at`) et enregistrement des actions `GENERATE_ADMIN_REPORTS` (défaut niveau `2`) et `VIEW_REPORT_PII` (défaut niveau `1`, strictement verrouillée `<= 1` côté serveur).
  2. **Moteur pur & non-fabrication (`src/utils/adminReports.ts`)** : horodatage unifié sur `Africa/Porto-Novo` (`UTC+1`), déduplication des transactions prestataires, rapprochement bidirectionnel paiements ↔ commandes, séparation stricte par devise, signalement explicite des allocations de commission absentes (`ALLOCATION_COMMISSION_ABSENTE`) sans inventer de taux ni de fiscalité, masquage des coordonnées Mobile Money et mention « Reversements effectifs non vérifiables » en l'absence de référence externe confirmée.
  3. **Masquage PII serveur & Exports sécurisés (`src/utils/adminReportExport.ts`, `backend/routes/marketplace.ts`)** : seuls les administrateurs de niveau `0` ou `1` reçoivent des références nominatives autorisées ; les niveaux `2` à `5` reçoivent une version masquée ; aucun numéro de carte complet, secret PSP ou QR Code exploitable n'est inclus. Les exports CSV (UTF-8 BOM `;` avec neutralisation des préfixes formulaires `= + - @ \t \r`) et PDF `%PDF-1.4` multi-pages sont générés proprement et journalisés en audit WORM sans recopier les données personnelles ou montants détaillés.
- **Alternatives envisagées** :
  1. Générer les rapports directement dans le navigateur depuis le cache client — Rejetée car exposerait des PII aux niveaux `2..5` et contournerait la journalisation WORM serveur.
  2. Importer un générateur PDF lourd côté client — Rejetée au profit d'un encodeur `%PDF-1.4` autonome sans dépendance externe ni surcharge de bundle.
- **Conséquences** :
  - Positives : Zéro mutation des sources lors de la génération, respect strict des niveaux `0..5` et traçabilité complète des remboursements et annulations.
- **Documents impactés** : `matrice_rbac_projet (1).json`, `theo_contrats_goma.json`, `README.md`, `docs/security_spec.md`, `docs/tasks_tracking.md`.
---


