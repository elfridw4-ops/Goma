# Suivi d'Avancement — Goma (Delano Collection)

## Fonctionnalités Implémentées
- [x] Vitrine éditoriale (`/`, `#univers`, `#parcours`, `#boutiques`) & Marketplace Neuf / Friperie 32 produits sur 7 gammes — 22/11/2026
- [x] Résolveur Open Graph SSR dynamique (`api/render.ts` + `api/_ogMeta.mjs`) — 23/11/2026
- [x] Authentification Firebase Google Sign-In + Firestore RBAC 5 rôles (`visitor`, `buyer`, `vendor`, `admin`, `super_admin`) — 23/11/2026
- [x] Règles de sécurité Firestore 8 piliers (`firestore.rules`) validées ESLint Security Rules & déployées — 02/12/2026
- [x] Transaction atomique stock/commande + séparation PII `/users/{uid}/private/info` — 23/11/2026
- [x] Frais de livraison Bénin (`1 000 F` < `25 000 F`, `0 F` >= `25 000 F`) + mode Retrait en boutique gratuit (`0 F`) — 23/11/2026
- [x] Intégration API FedaPay (`/api/fedapay/checkout`, `/api/orders/verify`, `/api/webhooks/fedapay` HMAC-SHA256) — 23/11/2026
- [x] Notifications e-mail non bloquantes via Resend (`/api/notifications/order-confirmation`) — 23/11/2026
- [x] Upload photos vendeur authentifié (`/api/uploads/product-image`) avec compression WebP stricte (`<= 110 Ko`), LQIP et stockage `/uploads/products/` — 02/12/2026
- [x] Page Meilleures ventes Top 50 (`/market/meilleures-ventes`) calculée sur commandes réelles — 23/11/2026
- [x] Filtrage strict Nouveautés (`publishedAt < 14j`) distinct de `updatedAt` — 23/11/2026
- [x] Espace Client « Mon Dressing » (`/market/account` : favoris, tailles préférées, alertes réappro, récemment vus), Espace Vendeur (`/market/vendor`), Console Admin/Super Admin (`/admin`) — 02/12/2026
- [x] Sitemap XML dynamique (`/sitemap.xml` + `public/sitemap.xml` avec boutiques & produits réels) et écran 404 produit inconnu — 02/12/2026
- [x] PWA & Accès hors-ligne total multi-routes Vitrine + Marketplace, Dev & Prod (`persistentLocalCache` + `disableNetwork`/`enableNetwork` Firestore, cache local `marketplaceRepository`, Workbox `ignoreVary` + préchauffage polices/assets, précache WebP allégé sans `og/`) — 02/12/2026
- [x] Filtrage par proximité géographique Bénin (Haversine `geoDistance.ts` + quartiers) — 02/12/2026
- [x] Nuancier produits multicolore (23 teintes distinctes de la charte UI Argile & Moutarde) + détection couleur pixel `<canvas>` à l'import photo (`colorDetection.ts`) — 02/12/2026
- [x] Restriction du suivi de disponibilité aux comptes authentifiés et fermeture par défaut des filtres catalogue (`/market/catalogue`) — 07/12/2026
- [x] **Migration Stack Définitive** (`Node >= 22 LTS` + Express + Zod, `Dockerfile` multi-stage Railway & `docker-compose.yml`, schéma PostgreSQL 16 + PostGIS Supabase `0001_init_postgis.sql` + `db/seed.ts`, Upstash Redis cache/rate-limit/idempotence, authentification hybride Supabase Auth + JWT HS256 autonome, couche frontend `marketplaceService` + `apiClient` en mémoire JS) — 19/12/2026
- [x] **Matrice RBAC V1 Complète** (6 rôles dont `relay_operator`, matrice dynamique `0..5` dans `0002_rbac_v1_matrix.sql`, anti-IDOR commandes/produits/retraits/avis vérifiés, lockout `423` + révocation `jti` + plafond sessions, QR HMAC relais usage unique, minimisation PII, signalements confusion, Goma Privilège & fidélité, export/anonymisation APDP et audit SHA-256 chaîné) — 19/12/2026
- [x] **PWA Fullscreen & Ergonomie Native** (mode `fullscreen`, masquage du footer sur panier/favoris/compte/connexion, grille paiement 2×2 masquée en mode Retrait, cartes profil compactes, liste verticale paramètres compte, filtrage des onglets par rôle dans `MarketAccountView`, connexion sans scroll + comptes de test staging/dev accessibles, toast ajout panier raccourci) — 24/12/2026
- [x] **Pages Publiques & Flux Complets** (Vitrine publique boutique `/market/shop/:shopId`, page éditoriale `/market/become-seller`, aperçu détaillé de commande `OrderPreviewModal`, panneau Aide/Support/Lois `SupportLegalSheet`, catégories personnalisées à la publication produit vendeur) — 24/12/2026
- [x] **Livraison Paramétrable par Vendeur & Suppression Bandeau Persistant** (`0003_shop_delivery_rules.sql`, `PATCH /api/vendor/shop`, onglet « Livraison » dans `MarketVendorView`, calcul `calculateCartTotals` + `formatShopDeliverySummary` par boutique et retrait du bandeau global en haut d'écran) — 24/12/2026
- [x] **Pipeline PWA de Mise à Jour Instantanée** (`skipWaiting: true`, `clientsClaim: true`, en-têtes zéro-cache HTML/SW/API dans `server.ts`, `api/render.ts` & `vercel.json`, purge cache dev `goma-vite-dev-modules`, contrôle `registration.update()` & `controllerchange` dans `swUpdateLogic.ts`) — 24/12/2026
- [x] **Refonte Galerie Favoris** (disposition éditoriale 2 colonnes `aspect-[3/4]`, puces condition & catégories retirables `×`, ajout panier rapide `+` / `✓`, et dock flottant sombre avec total FCFA) — 24/12/2026
- [x] **Rapports Administratifs & Financiers (7 Contrats)** (`0004_admin_financial_reports.sql`, moteur pur `adminReports.ts` en fuseau `Africa/Porto-Novo`, exports `%PDF-1.4` et CSV anti-injection `adminReportExport.ts`, permissions `GENERATE_ADMIN_REPORTS` <= 2 & `VIEW_REPORT_PII` verrouillée <= 1, registre remboursements `GET/POST/PATCH /api/admin/refunds`, onglet « Rapports financiers » dans `MarketAdminView`) — 30/12/2026
- [x] **Catalogue Marketplace Multi-Univers (38 articles · 11 catégories · 4 boutiques)** (ajout de 4 rayons non-vestimentaires *Maison & Déco, Beauté & Soin, Électronique, Sport & Loisirs*, 6 nouveaux articles *Neuf* et *Seconde main/Frip* avec visuels studio optimisés WebP/LQIP + OG, boutique vérifiée *Comptoir Cotonou* & point relais *Cadjèhoun*, suppression du verrou SQL rigide `segment` via `0005_varied_marketplace_catalog.sql`) — 30/12/2026

## Fonctionnalités Supprimées / Retirées en V1
- Fausse authentification locale par téléphone (`Amina Tossou` en `localStorage`) — 23/11/2026 — Raison : risque d'usurpation et absence de sécurité serveur (voir ADR-002).
- Repli silencieux du PDP sur `products[0]` pour un ID inconnu — 23/11/2026 — Raison : remplacé par un véritable écran 404.
- Slugs obsolètes dans `public/sitemap.xml` — 23/11/2026 — Raison : SEO exact.
- Assistant IA public (`/market/assistant` & `/api/assistant` en HTTP `410`) — 02/12/2026 — Raison : recentrage V1 sur la recherche/filtres déterministes et l'expérience PWA (voir ADR-007).
- Dépendance active du frontend envers Cloud Firestore / Firebase Auth — 19/12/2026 — Raison : bascule vers PostgreSQL 16 + PostGIS (Supabase), Redis (Upstash) et Auth hybride Supabase/JWT autonome (voir ADR-010).

## Bugs Corrigés
- [x] `ERR_MODULE_NOT_FOUND` sur `api/render.ts` (`src/utils/ogMeta`) en production Vercel — 23/11/2026 — Sévérité : P0
- [x] Icône Loupe du header ne focalisant pas `#market-search` — 23/11/2026 — Sévérité : P1
- [x] Icône Cœur du header ouvrant `/market/login` au lieu des favoris `#account-wishlist-heading` — 23/11/2026 — Sévérité : P1
- [x] Barre mobile BottomNav bloquant l'accès aux favoris hors-connexion — 23/11/2026 — Sévérité : P1
- [x] Boutons « Tout voir » des sections Catégories, Nouveautés et Meilleures ventes pointant vers le même filtre — 23/11/2026 — Sévérité : P1
- [x] Limite Workbox PWA dépassée + couverture hors-ligne partielle — 02/12/2026 — Sévérité : P1
- [x] Faux positif de détection couleur sur `Casquette Canvas & Ceinture Tressée` (`boucle laiton` -> `Moutarde` au lieu de `Marron`) + nuancier limité à 8 couleurs — 02/12/2026 — Sévérité : P1
- [x] Échec `ERR_INTERNET_DISCONNECTED` / `Vary: Origin` au rechargement hors-ligne sur `/market/*` en preview dev + absence `<OfflineIndicator />` sur Vitrine `/` — 02/12/2026 — Sévérité : P1

## Dette Technique
- [ ] Nettoyage final des paquets legacy `firebase` / `firebase-admin` / `firestore.rules.test.ts` une fois l'export/archivage complet des éventuelles anciennes données confirmé — Impact : faible — Effort : 1h
- [ ] Endpoint public agrégé pour exposer le Top 50 Meilleures ventes aux visiteurs anonymes sans aucune PII — Impact : moyen — Effort : 2h
- [ ] Stockage objet persistant (Supabase Storage / S3) pour remplacer le dossier disque `/public/uploads/products/` sur conteneur éphémère — Impact : moyen — Effort : 2h

## Tâches Futures
- [ ] Provisionner l'instance **Supabase PostgreSQL 16 + PostGIS**, exécuter `0001_init_postgis.sql` et `npm run db:seed` — Priorité : haute
- [ ] Déployer le conteneur Docker sur **Railway** et connecter `VITE_API_URL` sur **Vercel** — Priorité : haute
- [ ] Activer les clés de production FedaPay (`FEDAPAY_ENV=live`, `FEDAPAY_SECRET_KEY`, `FEDAPAY_WEBHOOK_SECRET`), Upstash Redis et Resend — Priorité : haute
- [ ] Remplacer l'adresse IP/domaine provisoire par le domaine final et soumettre `sitemap.xml` dans Google Search Console — Priorité : moyenne
