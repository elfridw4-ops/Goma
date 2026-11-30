# Suivi d'Avancement — Goma (Delano Collection)

## Fonctionnalités Implémentées
- [x] Vitrine éditoriale & Marketplace Neuf / Friperie 32 produits sur 7 gammes — 22/11/2026
- [x] Résolveur Open Graph SSR dynamique (`api/render.ts` + `api/_ogMeta.mjs`) — 23/11/2026
- [x] Authentification Firebase Google Sign-In + Firestore RBAC 5 rôles (`visitor`, `buyer`, `vendor`, `admin`, `super_admin`) — 23/11/2026
- [x] Règles de sécurité Firestore 8 piliers (`firestore.rules`) validées ESLint Security Rules & déployées — 23/11/2026
- [x] Transaction atomique stock/commande + séparation PII `/users/{uid}/private/info` — 23/11/2026
- [x] Frais de livraison Bénin (`1 000 F` < `25 000 F`, `0 F` >= `25 000 F`) + mode Retrait en boutique gratuit (`0 F`) — 23/11/2026
- [x] Intégration API FedaPay (`/api/fedapay/checkout`, `/api/orders/verify`, `/api/webhooks/fedapay` HMAC-SHA256) — 23/11/2026
- [x] Notifications e-mail non bloquantes via Resend (`/api/notifications/order-confirmation`) — 23/11/2026
- [x] Upload photos vendeur authentifié (`/api/uploads/product-image`) avec validation magic-bytes & compression — 23/11/2026
- [x] Page Meilleures ventes Top 50 (`/market/meilleures-ventes`) calculée sur commandes réelles — 23/11/2026
- [x] Filtrage strict Nouveautés (`publishedAt < 14j`) distinct de `updatedAt` — 23/11/2026
- [x] Espace Client (`/market/account`), Espace Vendeur (`/market/vendor`), Console Admin/Super Admin (`/admin`) — 23/11/2026
- [x] Sitemap XML dynamique (`/sitemap.xml` + `public/sitemap.xml`) et écran 404 produit inconnu — 23/11/2026

## Fonctionnalités Supprimées
- Fausse authentification locale par téléphone (`Amina Tossou` en `localStorage`) — 23/11/2026 — Raison : risque d'usurpation et absence de sécurité serveur (voir ADR-002).
- Repli silencieux du PDP sur `products[0]` pour un ID inconnu — 23/11/2026 — Raison : remplacé par un véritable écran 404.
- Slugs obsolètes dans `public/sitemap.xml` et troncature `.slice(0, 40)` du catalogue IA — 23/11/2026 — Raison : SEO exact et exhaustivité du conseiller IA.

## Bugs Corrigés
- [x] `ERR_MODULE_NOT_FOUND` sur `api/render.ts` (`src/utils/ogMeta`) en production Vercel — 23/11/2026 — Sévérité : P0
- [x] Icône Loupe du header ne focalisant pas `#market-search` — 23/11/2026 — Sévérité : P1
- [x] Icône Cœur du header ouvrant `/market/login` au lieu des favoris `#account-wishlist-heading` — 23/11/2026 — Sévérité : P1
- [x] Barre mobile BottomNav bloquant l'accès aux favoris hors-connexion — 23/11/2026 — Sévérité : P1
- [x] Boutons « Tout voir » des sections Catégories, Nouveautés et Meilleures ventes pointant vers le même filtre — 23/11/2026 — Sévérité : P1
- [x] Limite Workbox PWA dépassée par le chunk JS non minifié en build (`maximumFileSizeToCacheInBytes`) — 23/11/2026 — Sévérité : P1

## Dette Technique
- [ ] Agrégation publique anonymisée (Cloud Function) des compteurs de ventes 30j pour afficher les Meilleures ventes aux visiteurs anonymes sans exposer les commandes privées — Impact : moyen — Effort : 2h
- [ ] Pagination serveur Firestore pour catalogues > 500 articles — Impact : faible tant que < 200 articles — Effort : 3h

## Tâches Futures
- [ ] Activer les clés de production FedaPay (`FEDAPAY_ENV=live`, `FEDAPAY_SECRET_KEY`, `FEDAPAY_WEBHOOK_SECRET`) — Priorité : haute
- [ ] Configurer la clé `RESEND_API_KEY` et le domaine d'envoi vérifié — Priorité : haute
- [ ] Remplacer l'adresse IP/domaine provisoire par le domaine final et soumettre `sitemap.xml` dans Google Search Console — Priorité : moyenne
