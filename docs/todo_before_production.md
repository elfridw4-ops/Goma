# Checklist Pré-Production — Goma — Delano Collection

**Dernière vérification :** 19/12/2026  
**Statut global :** 🟢 Noyau migré et vérifié (`Node 22 + Express/Zod Docker`, `PostgreSQL 16 + PostGIS`, `Upstash Redis`, `Supabase Auth / JWT autonome`, `53/53` tests passants) · 🟡 Provisionnement des instances cloud Supabase/Railway/Upstash et clés Live FedaPay requis avant ouverture commerciale

---

## Sécurité

- [x] Aucune clé API secrète exposée côté client (`DATABASE_URL`, `JWT_SECRET`, `SUPABASE_SERVICE_ROLE_KEY`, `UPSTASH_REDIS_REST_TOKEN`, `FEDAPAY_SECRET_KEY` strictement serveur)
- [x] Validation **Zod** stricte sur chaque endpoint REST (`backend/schemas/apiSchemas.ts`), `helmet` + `cors` allowlistée + rate-limiting glissant Redis
- [x] Vérification signature HMAC-SHA256 sur webhook `/api/webhooks/fedapay` + verrous d'idempotence Redis
- [x] Audit dépendances exécuté (`bun audit` : 0 vulnérabilité sur les paquets ajoutés ; 15 avis résiduels dans les anciens paquets dev/Firebase)

## Authentification & Autorisations

- [x] Authentification hybride **Supabase Auth (Google OAuth) & JWT HS256 autonome** (`scryptSync` + `timingSafeEqual` + `jose`), jeton client conservé uniquement en mémoire JS
- [x] Niveaux d'accès vérifiés (`visitor`, `buyer`, `vendor`, `admin`, `super_admin`)
- [x] Protection serveur stricte (`/api/vendor/*`, `/api/admin/*`, `/api/orders*`, `/api/uploads/product-image`) et suivi de disponibilité masqué aux visiteurs non connectés

## Données & Sauvegardes

- [x] Schéma PostgreSQL 16 + PostGIS (`db/migrations/0001_init_postgis.sql`) avec index spatiaux `GIST`, RLS Supabase et seed idempotent (`npm run db:seed`)
- [x] Transactions SQL atomiques `SELECT ... FOR UPDATE` pour le décompte des stocks et protection anti-survente
- [ ] Exécuter `0001_init_postgis.sql` et `npm run db:seed` sur l'instance Supabase de production + activer les sauvegardes automatiques (PITR)

## Monitoring & Analytics

- [ ] Activer le suivi des erreurs runtime (Railway Logs / Vercel Logs / Sentry) et alertes sur `GET /api/health`
- [ ] Connecter une solution d'analytics respectueuse de la vie privée (sans cookie publicitaire intrusif)

## PWA

- [x] Manifest valide (`public/site.webmanifest` et `public/manifest.json`)
- [x] Service worker fonctionnel (`vite-plugin-pwa`, limite precache Workbox à 6 MiB, cache runtime images `StaleWhileRevalidate` 300 entrées / 30j)
- [x] Icônes générées dans toutes les tailles (`16x16`, `32x32`, `180x180`, `192x192`, `512x512`, `maskable`) et composants UI `OfflineIndicator` / `PWABanner` / `PWAInstallButton`

## SEO

- [x] Injection dynamique Open Graph & Twitter Cards par fiche produit (`api/render.ts` & `server.ts`) sans mention IA sur `og-image`
- [x] Page 404 explicite sur produit inexistant (zéro fallback erroné vers `products[0]`)
- [x] `public/sitemap.xml`, route `/sitemap.xml`, `public/robots.txt`, `public/llms.txt` et JSON-LD `Schema.org` configurés
- [ ] Soumettre le sitemap dans Google Search Console après liaison du domaine final

## Accessibilité

- [x] Mode Clair par défaut, contraste vérifié, focus ring visible (`:focus-visible`) et tailles de saisie `>= 16px` sur mobile
- [x] Support `@media (prefers-reduced-motion: reduce)` dans `src/index.css`
- [x] Contrôles d'attributs `alt` sur fiches produit et aria-labels sur icônes d'action
- [ ] Audit Lighthouse Accessibilité >= 95 sur l'URL de production

## Juridique

- [x] Consentement APDP Bénin et mise à jour profil privé dans `MarketAccountView`
- [ ] Publier les pages dédiées Mentions légales (RCCM / IFU réels), Politique de confidentialité complète et CGU/CGV Bénin

## Performance & Stockage Médias

- [x] Bundle client (`npm run build`) et bundle serveur (`npm run build:server`) compilés avec succès + images WebP responsive (`400/800/1200px`) & cache lecture Redis catalogue
- [ ] Monter un volume persistant Railway sur `/app/public/uploads/products` ou brancher un bucket S3/Supabase Storage pour les photos vendeurs

## Gestion des Erreurs

- [x] Erreurs API et checkout affichées dans l'interface sans `window.alert`
- [x] Mode repli automatique en mémoire serveur si `DATABASE_URL` / `UPSTASH_REDIS_REST_*` absents en prévisualisation, et `preview_pending` si clé FedaPay non renseignée
- [x] Procédure de déploiement documentée dans `docs/deployment_guide.md`
