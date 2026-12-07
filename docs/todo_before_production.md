# Checklist Pré-Production — Goma — Delano Collection

**Dernière vérification :** 02/12/2026  
**Statut global :** 🟡 Partiel (noyau applicatif, PWA offline, nuancier 23 couleurs, sécurité Firestore et build prêts ; configuration clés live FedaPay/Resend et pages légales RCCM requises avant ouverture commerciale publique)

---

## Sécurité

- [x] Aucune clé API secrète exposée côté client (`FEDAPAY_SECRET_KEY`, `FEDAPAY_WEBHOOK_SECRET`, `RESEND_API_KEY` strictement serveur)
- [x] Règles Firestore (`firestore.rules`) déployées avec validation stricte des champs (dont 23 couleurs produits & `dressing`), ownership et RBAC 5 rôles
- [x] Vérification signature HMAC-SHA256 sur webhook `/api/webhooks/fedapay`
- [ ] Configurer les headers HTTP de sécurité stricts (CSP, `X-Frame-Options` adapté, `Referrer-Policy`) dans `vercel.json` / `server.ts`
- [ ] Exécuter `npm audit` sur l'environnement CI avant mise en production commerciale

## Authentification & Autorisations

- [x] Authentification Firebase Google Sign-In opérationnelle (`MarketLoginView`)
- [x] Niveaux d'accès vérifiés (`visitor`, `buyer`, `vendor`, `admin`, `super_admin`)
- [x] Protection côté client et serveur (`/api/uploads/product-image`, `/market/vendor`, `/admin`) ; route héritée `/api/assistant` fermée (`410`)
- [ ] Se connecter avec le compte `super_admin` (`gil412615@gmail.com`) sur l'URL déployée pour déclencher la synchronisation initiale du catalogue Firestore via `/admin`

## Données & Sauvegardes

- [x] Transactions atomiques `runTransaction` pour le décompte des stocks et protection anti-survente
- [x] Persistance locale multi-onglets `persistentLocalCache` activée dans `src/lib/firebase.ts`
- [ ] Activer les sauvegardes planifiées (Firestore Scheduled Exports) dans Google Cloud Console sur le projet `gen-lang-client-0415070795`
- [ ] Tester une procédure de restauration Firestore sur environnement de pré-production

## Monitoring & Analytics

- [ ] Activer le suivi des erreurs runtime (Vercel Logs / Sentry) et alertes sur codes HTTP `5xx`
- [ ] Connecter une solution d'analytics respectueuse de la vie privée (sans cookie publicitaire intrusif)

## PWA

- [x] Manifest valide (`public/site.webmanifest` et `public/manifest.json`)
- [x] Service worker fonctionnel (`vite-plugin-pwa`, limite precache Workbox à 6 MiB, cache runtime images `StaleWhileRevalidate` 300 entrées / 30j)
- [x] Icônes générées dans toutes les tailles (`16x16`, `32x32`, `180x180`, `192x192`, `512x512`, `maskable`) et composants UI `OfflineIndicator` / `PWABanner` / `PWAInstallButton`

## SEO

- [x] Injection dynamique Open Graph & Twitter Cards par fiche produit (`api/render.ts` & `server.ts`)
- [x] Page 404 explicite sur produit inexistant (zéro fallback erroné vers `products[0]`)
- [x] `public/sitemap.xml` et route `/sitemap.xml` alignés sur les 32 produits et 3 boutiques réels
- [x] `public/robots.txt`, `public/llms.txt` et JSON-LD `Schema.org` configurés
- [ ] Soumettre le sitemap dans Google Search Console après liaison du domaine final

## Accessibilité

- [x] Focus ring global contrasté (`#8A5A36`) et tailles de saisie `>= 16px` sur mobile
- [x] Support `@media (prefers-reduced-motion: reduce)` dans `src/index.css`
- [x] Contrôles d'attributs `alt` sur fiches produit et aria-labels sur icônes d'action
- [ ] Audit Lighthouse Accessibilité >= 95 sur l'URL de production

## Juridique

- [x] Consentement APDP Bénin et mécanisme de suppression/anonymisation profil dans `MarketAccountView`
- [ ] Publier les pages dédiées Mentions légales (RCCM / IFU réels), Politique de confidentialité complète et CGU/CGV Bénin

## Performance

- [x] Bundle client compilé avec succès (`npm run build`) + images WebP responsive (`400/800/1200px`) & LQIP/shimmer + compression upload WebP `<= 110 Ko`
- [ ] Ajouter `manualChunks` dans `vite.config.ts` pour réduire le chunk JS principal sous 500 Ko gzippés
- [ ] Remplacer le stockage upload disque local par un bucket Firebase Storage / S3 sur Vercel Serverless

## Gestion des Erreurs

- [x] Erreurs API et checkout affichées dans l'interface sans `window.alert`
- [x] Page 404 produit dédiée et états vides propres sans fausses données
- [x] Mode fallback propre `preview_pending` si clé FedaPay non renseignée

## Feedback Utilisateur & Mise à Jour

- [x] Parcours réclamation/litige commande disponible pour l'acheteur dans `/market/account`
- [x] Procédure de déploiement et rollback documentée dans `deployment_guide.md` et `docs/deployment_guide.md`
