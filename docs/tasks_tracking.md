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

## Fonctionnalités Supprimées / Retirées en V1
- Fausse authentification locale par téléphone (`Amina Tossou` en `localStorage`) — 23/11/2026 — Raison : risque d'usurpation et absence de sécurité serveur (voir ADR-002).
- Repli silencieux du PDP sur `products[0]` pour un ID inconnu — 23/11/2026 — Raison : remplacé par un véritable écran 404.
- Slugs obsolètes dans `public/sitemap.xml` — 23/11/2026 — Raison : SEO exact.
- Assistant IA public (`/market/assistant` & `/api/assistant` en HTTP `410`) — 02/12/2026 — Raison : recentrage V1 sur la recherche/filtres déterministes et l'expérience PWA (voir ADR-007).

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
- [ ] Agrégation publique anonymisée (Cloud Function) des compteurs de ventes 30j pour afficher les Meilleures ventes aux visiteurs anonymes sans exposer les commandes privées — Impact : moyen — Effort : 2h
- [ ] Pagination serveur Firestore pour catalogues > 500 articles — Impact : faible tant que < 200 articles — Effort : 3h

## Tâches Futures
- [ ] Activer les clés de production FedaPay (`FEDAPAY_ENV=live`, `FEDAPAY_SECRET_KEY`, `FEDAPAY_WEBHOOK_SECRET`) — Priorité : haute
- [ ] Configurer la clé `RESEND_API_KEY` et le domaine d'envoi vérifié — Priorité : haute
- [ ] Remplacer l'adresse IP/domaine provisoire par le domaine final et soumettre `sitemap.xml` dans Google Search Console — Priorité : moyenne
