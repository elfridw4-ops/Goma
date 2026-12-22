# RAPPORT DES AGENTS — Audit Exhaustif & Refonte Chirurgicale Goma (Delano Collection)

**Date :** `2026-11-23T17:35:00+01:00` (WAT)  
**Périmètre :** Audit complet P0–P4, intégration Firebase Auth/Firestore + RBAC 5 profils, paiement FedaPay & livraison Bénin, refonte des moteurs commerciaux, correction Open Graph/SEO/404, documentation vivante complète (`README.md`, `docs/*`, `.env.example`).

---

## 1. Synthèse Exécutive

L'audit stratégique initial a mis en évidence des décalages critiques entre la façade UI et le comportement réel (connexion fictive sans backend, absence de base de données persistante, liens « Tout voir » et navigation mobile incomplets, fallback trompeur sur produit 404, erreur Vercel `ERR_MODULE_NOT_FOUND` sur `api/render.ts`, et classement *Meilleures ventes* non basé sur les commandes).  
L'ensemble du plan de correction validé (`P0` à `P4`) a été exécuté de façon chirurgicale :

- **Sécurité & Persistance (P0)** : Provisionnement Firebase Auth (Google Sign-In) + Cloud Firestore (base nommée `ai-studio-orionimmersivede-9df959eb-318d-452a-9018-a552676a1729`) et déploiement des règles `firestore.rules` (8 piliers RBAC pour `visitor`, `buyer`, `vendor`, `admin`, `super_admin`).
- **Transactionnel & Paiements Bénin (P1)** : Transactions atomiques de stock (`runTransaction`), calcul livraison (`1 000 F` Cotonou/Calavi `< 25 000 F`, gratuit `>= 25 000 F`, Retrait en boutique `0 F`), endpoints FedaPay REST v1 (`/api/fedapay/checkout`, `/api/orders/verify`, `/api/webhooks/fedapay` HMAC-SHA256), hook e-mail Resend et upload authentifié (`/api/uploads/product-image`).
- **Espaces Rôles Complets (P2)** :
  - Client (`/market/account`) : favoris accessibles aux invités et synchronisés après connexion, suivi/annulation/litige commande, onglet Profil APDP, demande de compte vendeur.
  - Vendeur (`/market/vendor` + `/market/assistant?tab=seller` protégé par RBAC) : KPIs, création/édition/archivage souple, stock multi-unités (`stockCount`), transitions de livraison et demandes de retrait Mobile Money.
  - Admin / Super Admin (`/admin`) : gestion boutiques, catalogue, modération d'avis, litiges commandes, retraits vendeurs, gestion des rôles utilisateurs, bouton de synchronisation du catalogue initial Firestore et consultation immuable de `audit_logs`.
- **Corrections UX, Moteurs Commerciaux & SEO (P3)** :
  - *Meilleures ventes* (`/market/meilleures-ventes`) calculées sur commandes réelles (9 périodes, bascule Qty / CA FCFA, Top 50, delta N-1, état vide propre 0 fausse donnée).
  - *Nouveautés* strictes (`status === 'published'` et `publishedAt < 14 jours`).
  - Redirection distincte des 4 liens *Tout voir*, focus sur `#market-search` depuis la loupe du header, ancre `#account-wishlist-heading` depuis le cœur, accès invité compte sur mobile.
  - Page **404 Article introuvable** dédiée sans repli sur `products[0]`.
  - Suppression de `.slice(0, 40)` sur l'assistant IA tout en préservant le modèle `'gemini-4-hydrogen'`.
  - Sitemap (`public/sitemap.xml` + `/sitemap.xml`) et injection SSR Open Graph (`api/render.ts` + `api/_ogMeta.mjs`) réparés.
- **Documentation Vivante (P4)** : Rédaction complète et alignée de `README.md`, `.env.example`, `deployment_guide.md` et des 16 documents de `docs/`.

---

## 2. Vérifications Techniques & Contrôles Effectués

- **Tests unitaires (`npx tsx --test`)** : `marketplaceLogic.test.ts`, `ogMeta.test.ts`, `firestore.rules.test.ts`.
- **Vérification de types (`npm run lint`)** : `tsc --noEmit`.
- **Build Production & PWA (`npm run build`)** : Bundle Vite + génération `api/_ogMeta.mjs` et `api/_shell.html` + précaching Workbox (limite relevée à 5 MiB dans `vite.config.ts`).
- **Tests E2E Visuels Navigateur (`playwright-cli`)** : Vérification desktop (`1440x900`) et mobile (`390x844`) des parcours clés (vitrine, home, tout voir, recherche, favoris, 404 produit, meilleures ventes, gardes RBAC `/market/vendor` & `/admin`, absence d'erreurs console bloquantes).

---

## 3. Actions Requises par l'Équipe / Porteur de Projet Avant Ouverture Commerciale

1. Se connecter sur l'application avec le compte `super_admin` (`gil412615@gmail.com`) et cliquer sur **Synchroniser le catalogue initial** dans `/admin` pour amorcer les 32 produits et 3 boutiques dans Firestore.
2. Configurer `FEDAPAY_SECRET_KEY` et `FEDAPAY_WEBHOOK_SECRET` (ainsi que `RESEND_API_KEY` optionnel) dans les variables d'environnement Vercel.
3. Compléter les pages juridiques publiques avec les numéros RCCM / IFU officiels de Delano Collection au Bénin.

---

## 4. Mise à jour `2026-12-02` — Découplage Charte Visuelle vs Nuancier Produits Multicolore & Synchronisation Documentaire

- **Problème résolu** : Le champ `color` était inféré textuellement via `deriveProductColor` et matchait la quincaillerie secondaire (ex. « boucle laiton » sur `Casquette Canvas & Ceinture Tressée` classée `Moutarde` au lieu de `Marron`), et le nuancier était limité à 8 tons proches de la palette *Argile & Moutarde*.
- **Évolutions implémentées** :
  - **Découplage Charte / Produits** : La palette *Argile & Moutarde* reste dédiée à l'interface de marque (`src/index.css`, `docs/charte_graphique.md` v1.1) tandis que `ProductColor` (`src/types/marketplace.ts`, `src/utils/catalogHelpers.ts`) couvre désormais **23 teintes textiles** (dont `Blanc`, `Bleu`, `Vert`, `Rouge`, `Jaune`, `Orange`, `Rose`, `Violet`, `Multicolore` conique).
  - **Détection pixel & inférence assainie** : Création de `src/utils/colorDetection.ts` (pondération ×3 de la zone centrale `<canvas>` `64×64`, détection `Multicolore`) branché dans `src/utils/imageUpload.ts` et `MarketVendorView.tsx` (pré-remplissage intelligent modifiable manuellement) ; filtrage des mentions secondaires type « boucle laiton » dans `deriveProductColor` + couleurs explicites sur `src/data/catalog.ts`.
  - **Filtres & Schémas Firestore** : `MarketCatalogueView.tsx` affiche les pastilles avec `getColorSwatchStyle` et un filtre non encombré extensible (`Toutes les couleurs (+N)`). `firebase-blueprint.json`, `firestore.rules` (redéployées via `DeployRules`) et `firestore.rules.test.ts` sont alignés sur les 23 teintes.
  - **Synchronisation Documentaire Complète** : Mise à jour vérifiée de `docs/charte_graphique.md` (v1.1), `README.md`, `docs/architecture.md`, `docs/cahier_des_charges.md`, `docs/decisions_log.md` (`ADR-006`, `ADR-007`), `docs/tasks_tracking.md`, `docs/seo.md`, `docs/known_limitations.md`, `docs/project_handover.md` et `docs/todo_before_production.md`.

---

## 5. Mise à jour `2026-12-02` — Accès Hors Connexion Total (PWA Multi-Routes Dev & Production)

- **Problème diagnostiqué par navigateur (`playwright-cli`)** :
  - En mode développement Vite, `devOptions.navigateFallbackAllowlist` par défaut (`[/^\/$/]`) provoquait `ERR_INTERNET_DISCONNECTED` lors du rechargement hors ligne sur `/market/*`, et les réponses Vite `Vary: Origin` ainsi que `/firebase-applet-config.json?import` échouaient dans le cache Workbox.
  - La Vitrine (`/`, `start_url` du manifeste) n'affichait pas `<OfflineIndicator />` ni `<PWABanner />`.
  - Le précache production pesait inutilement ~26 Mo en incluant `public/og/images/**`, `og-image.*` et `src/assets/**`, tandis que les listeners Firestore tentaient continuellement de se reconnecter hors ligne.
- **Correctifs implémentés** :
  - `vite.config.ts` : exclusion de `og/**`, `og-image.*` et `src/assets/**` du précache install-time (réduit à 94 entrées / 70 WebP) ; configuration `devOptions.navigateFallbackAllowlist: [/^\/(?!api\/|@).*/]`, cache dev des modules Vite et `?import` avec `matchOptions: { ignoreVary: true }`.
  - `src/main.tsx` : préchauffage automatique des polices Google, du manifeste et des modules/miniatures WebP une fois le Service Worker prêt, avec événement `goma:pwa-offline-ready`.
  - `src/lib/firebase.ts`, `src/utils/offlineHelpers.ts`, `src/services/marketplaceStorage.ts`, `src/services/firestoreMarketplace.ts` : bascule automatique `disableNetwork`/`enableNetwork`, cache local de repli catalogue/boutiques/session/favoris et gestion gracieuse hors ligne de `resolveUserAccount`.
  - `src/components/pwa/OfflineIndicator.tsx`, `src/components/market/MarketLoginView.tsx`, `src/App.tsx` : affichage de l'indicateur hors connexion sur la Vitrine et la Marketplace, garde Google Sign-In hors ligne, toast de rétablissement réseau.
- **Vérification exécutée après dernières éditions code** : `23/23` tests unitaires (`npx --yes tsx --test src/utils/marketplaceLogic.test.ts src/utils/ogMeta.test.ts firestore.rules.test.ts`), `npm run lint`, `npm run build`, et tests Playwright réels hors connexion en dev (`390x844`) et en production (`1440x900`).

---

## 6. Mise à jour `2026-12-02` — Intégration Complète du Design System Dual-Theme (Variables CSS :root + Dark & Tailwind v4 @theme)

- **Objectif** : Implémenter fidèlement les variables CSS fournies par l'utilisateur pour le Mode Clair (`:root`) et le Mode Sombre (`@media (prefers-color-scheme: dark)` + `.dark`), ainsi que la configuration Tailwind CSS v4 `@theme` (couleurs, espacements, rayons, ombres, typographies).
- **Réalisations techniques** :
  1. **Feuille de styles maîtresse (`src/index.css`)** :
     - `:root` Clair : `--bg-canvas: #F2E9DA`, `--bg-surface-1: #FBF7EF`, `--bg-surface-2: #F0E6D6`, `--color-primary: #C08A2E`, `--color-secondary: #7A5B45`, `--color-accent: #D4A574`, `--color-border: #E4D9C6`, `--text-high: #2B211B`, `--text-medium: #5A4433`, `--text-muted: #9C8B78`, statut (`--status-success: #4E7C5B`, etc.), échelle d'espacement (`--space-1` à `--space-16`), rayons (`--radius-button: 12px`, `--radius-card: 18px`, `--radius-input: 12px`, `--radius-badge: 9999px`, `--radius-modal: 24px`), ombres portées et polices (`Bricolage Grotesque`, `Source Serif 4`, `JetBrains Mono`).
     - Mode Sombre automatique & forcé : `@media (prefers-color-scheme: dark) { :root:not(.light) { ... } }` et classe `.dark` avec canvas `#1A120D`, surface-1 `#2B211B`, surface-2 `#3B2D23`, primary `#D4A574`, secondary `#A98A70`, accent `#E9C88F`, bordure `#453528`, texte `#F2E9DA`/`#C7B49E`.
     - Bloc `@theme` Tailwind v4 mappant l'ensemble des variables et déclarant la variante `@custom-variant dark (&:where(.dark, .dark *));`.
  2. **Gestion de Thème Sans Flash & Tests Unitaires (`src/utils/theme.ts`, `src/utils/theme.test.ts`, `src/utils/useTheme.ts`, `index.html`)** :
     - 5 suites de tests unitaires couvrant la désérialisation, le repli système, la bascule et la persistance.
     - Script synchrone pré-rendu dans `index.html` lisant `localStorage.getItem('goma_theme')` et appliquant immédiatement `.dark` ou `.light` sur `<html>` tout en synchronisant la balise `<meta name="theme-color">`.
     - Hook React `useTheme()` synchronisant les événements cross-composants `goma:theme-change` et le listener `prefers-color-scheme`.
  3. **Migration Universelle des Vues & Composants** :
     - Vitrine (`VitrineHeader`, `HeroSection`, `VitrineUniversSection`, `ScrollytellingSection`, `VitrineMaisonsSection`, `ConversionFooter`, `OfflineIndicator`, `PWABanner`).
     - Marketplace (`MarketHeader` avec toggle rapide, `MarketBottomNav`, `ProductCard`, `MarketHomeView`, `MarketBestSellersView`, `MarketCatalogueView`, `ProductDetailView`, `ProductSharePanel`, `MarketCartView`, `MarketLoginView`, `MarketAccountView` avec sélecteur 3-voies Système / Clair / Sombre, `MarketVendorView`, `MarketAdminView`).
     - Préservation stricte des pastilles de couleurs réelles des 23 teintes textiles et des fonds blancs `p-1` pour la lisibilité des QR codes en mode sombre.
  4. **Documentation & Charte Graphique** :
     - Mise à jour de `docs/charte_graphique.md` (v1.2), de `docs/decisions_log.md` (ADR-009) et du présent rapport.
- **Contrôles de validation exécutés** :
  - **Tests unitaires** : `28/28` tests passés (`npx --yes tsx --test src/utils/theme.test.ts src/utils/marketplaceLogic.test.ts src/utils/ogMeta.test.ts firestore.rules.test.ts`).
  - **Audit de style** : vérification grep confirmant 0 hexadécimal résiduel non tokenisé.
  - **Compilation & Linting** : `compile_applet` et `lint_applet` sans aucune erreur.
  - **Playwright Browser** : vérification sur navigateur Chromium réel (`1440x900` et mobile `390x844`) du chargement en mode clair (`#F2E9DA`), du basculement instantané en mode sombre (`#1A120D`, classe `.dark`, persistance), de la navigation catalogue et du sélecteur 3-voies sur Mon Dressing, avec 0 erreur console.

---

## 7. Mise à jour `2026-12-02` — Mode Clair par Défaut & Épuration de la Page d'Accueil

- **Demande utilisateur** : Forcer le Mode Clair par défaut (indépendamment du thème sombre éventuel de l'OS/téléphone de l'utilisateur) et supprimer les boutons/options de changement de thème depuis la page d'accueil.
- **Modifications appliquées** :
  1. `src/utils/theme.ts` : `DEFAULT_THEME_PREFERENCE = 'light'`, `readStoredThemePreference()` et `parseThemePreference()` retombent sur `'light'`.
  2. `index.html` : script inline pré-hydratation résolvant systématiquement vers `'light'` lorsque aucune préférence explicite n'a été enregistrée, bloquant toute conversion automatique vers le sombre via `prefers-color-scheme`.
  3. `src/index.css` : suppression de l'écrasement global `:root:not(.light)` sous `@media (prefers-color-scheme: dark)`. Le mode sombre est désormais piloté de façon exclusive et déterministe par la classe `.dark`.
  4. `src/components/vitrine/VitrineHeader.tsx` & `src/components/market/MarketHeader.tsx` : retrait complet du bouton toggle (icône lune/soleil) des barres d'en-tête de la page d'accueil Vitrine et de la Marketplace, restituant l'en-tête épuré d'origine.
  5. `src/components/market/MarketAccountView.tsx` : conservation du sélecteur 3-voies dans l'espace paramètres/Mon Dressing (« Apparence de l'interface » : Système / Clair / Sombre), permettant aux utilisateurs qui le souhaitent d'activer le mode sombre depuis leur espace personnel.
- **Validation** : 28/28 tests unitaires passés, `compile_applet` et `lint_applet` vérifiés sans erreur, validation Playwright en émulant un OS sombre (`set-color-scheme dark`) confirmant que la page d'accueil s'affiche strictement en mode clair (`#F2E9DA`) sans bouton de bascule visible.

---

## 8. Mise à jour `2026-12-03` — Correction Modale PWA (Inert/Portail), Wording Sobre & Fiabilisation Cache Hors Ligne

- **Problèmes constatés & retours utilisateur** :
  1. *Wording disproportionné* : « Application mobile Goma » et « Installer l'application Goma » jugés exagérés pour une application web/PWA.
  2. *Modale bloquée (CRITICAL)* : Sur mobile, appuyer sur le bouton « Compris » ou sur la croix de fermeture [X] ne fermait pas la modale d'aide à l'installation.
  3. *Disparition de la carte* : La carte d'installation dans Mon Dressing restait affichée même après installation.
  4. *Installation raccourci & mode hors ligne* : L'installation sous Chrome Android se faisait sous forme de simple raccourci (bookmark) sans WebAPK, et le mode hors ligne échouait sur Vercel.
- **Diagnostics techniques (Evidence-First)** :
  1. *Modale bloquée* : `useModalAccessibility` appliquait l'attribut HTML `inert` à `#app-shell`. La modale étant rendue directement à l'intérieur de `#app-shell`, elle héritait de l'état `inert`, rendant tous ses boutons et événements de clic inertes/inactifs.
  2. *Carte persistante* : Le conteneur parent dans `MarketAccountView.tsx` était inconditionnel, et l'état installé n'était pas persisté localement après validation.
  3. *Échec WebAPK & cache hors ligne sur Vercel* :
     - `dist/index.html` était supprimé du bundle déployé (`fs.rmSync(builtHtml)`) dans `vite.config.ts`, contraignant les requêtes de precaching Workbox à passer par `api/render.ts`.
     - `api/render.ts` injectait des métadonnées dynamiques, modifiant le hash du fichier HTML par rapport au manifest de precache généré par Workbox.
     - Workbox avortait l'installation du Service Worker pour non-concordance de hash, empêchant son activation, le fonctionnement hors-ligne et l'attribution WebAPK par Chrome.
     - `index.html` ne contenait pas de balise explicite `<link rel="manifest" href="/site.webmanifest" />`.
- **Modifications appliquées** :
  1. `src/components/pwa/PWAInstallButton.tsx` :
     - Portabilisation de la modale vers `document.body` via `createPortal`, isolant le dialogue de `#app-shell` et restaurant l'interactivité complète de « Compris », de la croix [X] et du clic backdrop.
     - Wording sobre et réaliste : « Ajouter à l’écran d’accueil… » (au lieu d'« Installer l’application Goma… »).
  2. `src/components/market/MarketAccountView.tsx` :
     - Intégration de `usePWAInstall` et masquage conditionnel de la section dès que `isInstalled === true`.
     - Libellé sobre : « Accès direct & Écran d’accueil » et « Ajouter à votre écran d’accueil ».
  3. `src/components/pwa/usePWAInstall.ts` :
     - Persistance de l'état d'installation dans `localStorage` (`goma_pwa_installed`) lors de l'acceptation du prompt ou de l'événement `appinstalled`.
  4. `vite.config.ts` & `vercel.json` & `public/site.webmanifest` :
     - Conservation de `dist/index.html` dans les builds de production pour garantir un hash de precaching Workbox strictement conforme.
     - Exclusion de `index.html` de la réécriture dynamique `api/render` dans `vercel.json`.
     - Fourniture statique de `public/site.webmanifest` et ajout de `<link rel="manifest" href="/site.webmanifest" />` dans `index.html`.
     - Réchauffement de `/`, `/index.html`, `/site.webmanifest` et des icônes dans `warmOfflineAssets` (`src/main.tsx`).
- **Validation exécutée** :
  - **31/31 tests unitaires passés** (`src/utils/pwaInstall.test.ts`, `theme.test.ts`, `marketplaceLogic.test.ts`, `ogMeta.test.ts`, `firestore.rules.test.ts`).
  - **Tests E2E Playwright réels (`playwright-cli`)** :
    - Vérification du clic sur « Ajouter à l'écran d'accueil », apparition de la modale portalisée.
    - Fermeture instantanée vérifiée par clic sur « Compris » et par clic sur [X].
    - Disparition complète de la carte d'installation dès que `goma_pwa_installed` est présent.
  - **Build & Lint** : `compile_applet` et `lint_applet` 100 % passants.

---

## 9. Mise à jour `2026-12-07` — Restriction du Suivi de Disponibilité aux Comptes & Repli des Filtres Catalogue par Défaut

- **Demandes utilisateur** :
  1. *Suivi de disponibilité restreint* : La fonctionnalité « Suivi de disponibilité » ne doit être accessible et visible qu'aux utilisateurs avec compte connecté, et non aux simples visiteurs.
  2. *Panneau de filtres catalogue fermé par défaut* : À l'arrivée sur le catalogue (`/market/catalogue`), le panneau des filtres multi-critères ne doit plus être déployé automatiquement par défaut ; il ne doit s'activer/s'ouvrir que lorsque l'utilisateur le sollicite en cliquant sur le bouton « Filtres ».
- **Modifications appliquées** :
  1. `src/components/market/ProductDetailView.tsx` :
     - Conditionnement strict de l'encart « Suivi de disponibilité Mon Dressing » / « Alerte de réapprovisionnement » derrière la présence de `session`. L'encart est totalement masqué pour les visiteurs sans compte.
  2. `src/components/market/MarketAccountView.tsx` :
     - Pour les visiteurs (`!session`), l'onglet affiche désormais sobrement `Favoris (${wishlistedProducts.length})` au lieu de `Favoris & Alertes`.
     - Mise à jour du texte descriptif du dressing visiteur indiquant que la connexion permet d'activer le suivi de disponibilité.
     - Masquage de la section complète « Alertes de réapprovisionnement suivies » pour les visiteurs (`{session && <section ... />}`).
     - Masquage du badge « De retour en stock ! » sur les favoris des visiteurs.
  3. `src/App.tsx` :
     - Garde de sécurité dans `handleToggleRestockAlert` : si aucun compte n'est connecté (`!session`), l'action est bloquée et un toast invite à se connecter avec redirection vers la page de connexion.
  4. `src/components/market/MarketCatalogueView.tsx` :
     - Initialisation de `filtersExpanded` à `false` (`useState(false)`). Le panneau de filtres démarre replié et s'ouvre/se referme sur sollicitation explicite du bouton « Filtres ».
- **Validation exécutée** :
  - **35/35 tests unitaires passés** (`src/utils/availabilityAndFilters.test.ts`, `pwaInstall.test.ts`, `theme.test.ts`, `marketplaceLogic.test.ts`, `ogMeta.test.ts`, `firestore.rules.test.ts`).
  - **Tests E2E Playwright réels (`playwright-cli`)** :
    - Arrivée sur `/market/catalogue` : panneau de filtres fermé par défaut (`isVisible === false`), ouverture sur clic « Filtres », fermeture sur second clic.
    - Visite produit visiteur (`/market/product/frip-robe-taille-m`) : bouton et texte de suivi de disponibilité non visibles dans le DOM.
    - Visite Mon Dressing visiteur (`/market/account`) : onglet `Favoris` sans mention « Alertes », section « Alertes de réapprovisionnement » absente.
  - **Compilation & Lint** : vérification conjointe réussie avec 0 erreur.

---

## 10. Mise à jour `2026-12-07` — Enregistrement de la Stack Technique Définitive & Plan de Migration (EN ATTENTE DE VALIDATION)

- **Instruction utilisateur** : Définition officielle de la stack définitive (`React >= 18 + TypeScript + Vite` sur **Vercel**, `Node.js >= 22 LTS / Express + TypeScript + Zod` en conteneurs **Docker** sur **Railway ou Render**, `PostgreSQL 16 + PostGIS` sur **Supabase ou Railway**, `Redis` sur **Upstash**).
- **Application des protocoles (`P-BLOQUANTS.md §PLAN`, `§DEPS`, `§DOCS`)** :
  - Génération du plan d'action détaillé et des arbitrages dans `plans/PLAN_2026-12-07_migration-stack-definitive.md`.
  - Enregistrement architectural dans `docs/decisions_log.md` (`ADR-010`) et `docs/tasks_tracking.md`.
  - **ARRÊT CONFORME AU PROTOCOLE** : Aucune modification de code ni ajout de dépendance critique (`zod`, `pg`, `@upstash/redis`) ou suppression Firestore n'est lancé avant validation explicite et arbitrages de l'utilisateur (PostgreSQL Supabase vs Railway, Backend Railway vs Render, Auth Firebase JWT vs Supabase Auth).

---

## 11. Mise à jour `2026-12-07` — Retrait de la Mention IA sur la Bannière Open Graph (`og-image`)

- **Demande utilisateur** : Retirer la mention IA sur la bannière sociale `og-image`.
- **Modifications appliquées** :
  - `public/og-image.svg` : suppression de « et conseil IA » dans le sous-titre et suppression du badge « Conseiller IA Personnel » (réalignement des 3 badges restants : *Neuf & Pièces Uniques*, *Livraison 48h Cotonou*, *MTN · Moov · À la livraison*).
  - `scripts/generate-assets.js` : ajout de la conversion JPEG progressive vers `public/og-image.jpg`.
  - Régénération et vérification visuelle des rendus `public/og-image.png` et `public/og-image.jpg` (`1200×630`).

---

## 12. Mise à jour `2026-12-19` — Exécution Complète de la Migration vers la Stack Définitive

- **Arbitrages validés par l'utilisateur** :
  - **PostgreSQL 16 + PostGIS** : Supabase (`pg` natif paramétré).
  - **Backend Docker (`Node >= 22 LTS` + Express + Zod)** : Railway (`Dockerfile` multi-stage `node:22-alpine`).
  - **Cache / Rate-limiting / Idempotence** : Redis sur Upstash (`@upstash/redis`).
  - **Frontend (`React 19 + TypeScript + Vite 8`)** : Vercel (`VITE_API_URL`).
  - **Authentification** : Bascule hors Firebase vers une couche hybride **Supabase Auth (Google OAuth) / JWT HS256 autonome**.
- **Réalisations implémentées (Confirmées sur fichiers)** :
  1. **Socle Docker, Node 22 & Environnement** : `package.json` (`engines.node >= 22.0.0`, `build:server`, `test`, `db:seed`), `Dockerfile` multi-stage non-root avec `HEALTHCHECK /api/health`, `.dockerignore`, `docker-compose.yml` (`postgis/postgis:16-3.4-alpine`), `.env.example` complet.
  2. **Schéma PostgreSQL 16 + PostGIS & Seed** : `db/migrations/0001_init_postgis.sql` (extensions `postgis`/`pgcrypto`, 11 tables, index spatiaux `GIST` sur `GEOGRAPHY(Point, 4326)`, contrainte 23 couleurs, politiques RLS Supabase) + `db/seed.ts` (Super Admin `gil412615@gmail.com`, 3 boutiques, points relais Bénin, 32 produits initiaux).
  3. **Backend Express + Zod + Redis + JWT** :
     - `backend/config/env.ts`, `backend/schemas/apiSchemas.ts` (contrats Zod complets).
     - `backend/services/db.ts` (`pg.Pool`, `withPgTransaction`, constructeurs PostGIS `ST_DWithin` / `ST_Distance`), `backend/services/previewStore.ts` (repli mémoire automatique lorsque `DATABASE_URL` est absente).
     - `backend/services/redis.ts` & `backend/middleware/rateLimit.ts` (Upstash Redis + repli TTL mémoire pour cache catalogue, fenêtre glissante et idempotence FedaPay).
     - `backend/middleware/auth.ts` (`scryptSync` + `timingSafeEqual`, JWT HS256 `jose`, vérification JWT Supabase Auth, RBAC strict) & `backend/routes/marketplace.ts` (transactions SQL `SELECT ... FOR UPDATE`, audit logs).
     - `server.ts` (`helmet`, CORS allowlistée, webhook raw FedaPay HMAC + verrou Redis, `/api/health`).
  4. **Frontend React découplé** : `src/lib/supabase.ts`, `src/services/apiClient.ts` (jeton JWT conservé exclusivement en mémoire JS, zéro `localStorage`), `src/services/marketplaceService.ts` remplaçant `firebaseMarketplaceService` dans `src/App.tsx`, `MarketAdminView.tsx` et `src/utils/imageUpload.ts` ; écran dual Email/Mot de passe + Google OAuth conditionnel dans `MarketLoginView.tsx`.
  5. **Documentation vivante synchronisée (`P-BLOQUANTS.md §DOCS` & `§README`)** : mise à jour de `plans/PLAN_2026-12-07_migration-stack-definitive.md`, `README.md`, `docs/architecture.md`, `docs/decisions_log.md` (`ADR-010`), `docs/deployment_guide.md`, `docs/environment_variables.md`, `docs/tasks_tracking.md`, `docs/provider_audit.md`, `docs/cahier_des_charges.md`, `docs/local_setup.md`, `docs/project_handover.md` et `docs/todo_before_production.md`.
- **Preuves de vérification exécutées** :
  - **Tests unitaires (`npm test`)** : `53 / 53` tests passés (`backend/schemas/apiSchemas.test.ts`, `backend/services/backendArchitecture.test.ts`, `src/utils/*.test.ts`, `firestore.rules.test.ts`).
  - **Typage & Builds** : `tsc --noEmit` (`lint_applet`) = 0 erreur ; `vite build` (`compile_applet`) et `npm run build:server` (`dist-server/server.mjs`, `173.7kb`) réussis.
  - **Audit sécurité dépendances (`bun audit`)** : `0` vulnérabilité sur tous les paquets ajoutés ; 15 avis préexistants cantonnés aux paquets legacy/dev (`firebase`, `firebase-admin`, `eslint`, `vite-plugin-pwa`).
  - **HTTP & Navigateur Chromium (`playwright-cli`)** : `GET /api/health` -> `200` (`node-v22.24.0`, `preview-memory`, `memory-fallback`, `autonomous-jwt`) ; `GET /api/relay-points/nearby` & `GET /api/products` -> `200` ; inscription utilisateur live sur `/market/login` puis redirection `/market/account` (`Mon Dressing · Client`, alertes réappro débloquées) en desktop (`1440x900`) et contrôle `/market/catalogue` mobile (`390x844`, `overflowX: 0`, filtres repliés par défaut) avec `0` erreur et `0` warning console.

---

## 13. Mise à jour `2026-12-20T03:15:00+01:00` (WAT) — Application Intégrale de la Matrice RBAC V1

- **Source de référence** : `matrice_rbac_projet (1).json` (6 rôles, 22 contrats fonctionnels, niveaux admin `0..5`).
- **Preuves d'implémentation (`fichier:ligne`)** :
  1. **Schéma SQL & Moteur RBAC pur** :
     - `db/migrations/0002_rbac_v1_matrix.sql` + `db/seed.ts` : ajout des tables `admin_action_permissions`, `permission_matrix_changes`, `confusion_reports`, `subscriptions`, `loyalty_ledger`, `banners` et colonnes `permission_level`, `is_premium`, `loyalty_points`, `relay_point_id`, `qr_used_at`, `prev_hash`, `entry_hash`.
     - `backend/services/rbac.ts:123-517` : `resolvePermissionLevel`, `canExecuteAdminAction`, `canTransitionOrderFulfillment`, `canManageProduct`, `minimizeOrderForVendor`, `minimizeOrderForRelay`, `createSignedQrToken`, `verifyQrTokenMatchesOrder`, `computeBruteForceLockSeconds`, `computeVendorStats`, `computeAuditEntryHash` et `applyPremiumProductDiscount`.
  2. **Sécurité Session, Anti-IDOR & Endpoints Métiers** :
     - `backend/services/redis.ts:186-257` + `backend/middleware/auth.ts:79-487` : révocation JWT `jti`, plafond `2` sessions concurrentes (`vendor`/`relay_operator`), verrouillage `423 Locked` sur `/api/auth/login` (`backend/routes/marketplace.ts:458`) et révocation sur `/api/auth/logout` (`backend/routes/marketplace.ts:663`).
     - Fermeture IDOR sur `PATCH /api/orders/:orderId/fulfillment` (`backend/routes/marketplace.ts:1987`), gestion produits vendeur, `POST /api/vendor/payouts` (`backend/routes/marketplace.ts:2968`) avec contrôle du solde disponible réel (`GET /api/vendor/stats` ligne `2525`) et avis vérifiés (`/api/products/:productId/reviews`).
     - APDP Bénin (`GET /api/users/me/export` ligne `784`, `POST /api/users/me/anonymize` ligne `885`), Privilège/early-access (`GET /api/products/early-access` ligne `1035`), signalements (`POST /api/orders/:orderId/reports` ligne `2142`), scan QR unique (`POST /api/relay/scan` ligne `3158`), bannières (`/api/banners` ligne `913`), matrice `0..5` (`PATCH /api/admin/permissions/:actionKey` ligne `3868`) et export audit chaîné SHA-256 (`GET /api/admin/audit-logs/export` ligne `3967`).
  3. **Interfaces UI alignées** :
     - `src/components/market/MarketAccountView.tsx` (fidélité, Goma Privilège, export JSON APDP, anonymisation 2 étapes, signalement confusion, onglet `Point Relais · QR` + contraste net de l'onglet actif corrigé après capture Playwright).
     - `src/components/market/MarketVendorView.tsx` (solde disponible réel, alerte stock faible, désactivation livraison manuelle sur retrait QR, onglet `Signalements`).
     - `src/components/market/MarketAdminView.tsx` (badge niveau `0..5`, anonymisation APDP, sélecteur rôle `relay_operator` + niveau, onglet `Matrice RBAC`, export JSON audit WORM).
     - `src/components/market/ProductDetailView.tsx` (badge `Achat vérifié` et exigence livraison pour avis) & `src/components/market/MarketLoginView.tsx` (message verrouillage `423`).
- **Preuves de vérification** :
  - `npm test` : **62/62** tests passés (`backend/services/rbac.test.ts`, `backend/schemas/apiSchemas.test.ts`, `backend/services/backendArchitecture.test.ts`, `src/utils/*.test.ts`, `firestore.rules.test.ts`).
  - `compile_applet`, `lint_applet` (`tsc --noEmit`) et `npm run build:server` (`262.5kb`) : 0 erreur.
  - Tests HTTP live `/api/*` : 19/19 assertions RBAC/IDOR/Lockout/JTI passées.
  - Contrôle visuel `playwright-cli` : vérification desktop/mobile (`/market/catalogue` clair par défaut sans filtre déployé, `/market/login` mobile, `/market/account` Mon profil APDP/Privilège, `/admin` verrouillé), 0 erreur console.
- **Gouvernance évolutive (`2026-12-20T03:33:00+01:00` WAT)** :
  - `AGENTS.md` (§2.1, §3 et §6 *Gouvernance évolutive de la matrice RBAC, des rôles, actions et contrats de fonctionnalités*) impose désormais la synchronisation systématique de `matrice_rbac_projet (1).json`, des types/schémas, du moteur `backend/services/rbac.ts`, des migrations SQL, des tests unitaires et de la documentation à chaque évolution métier ou de contrat fonctionnel.
  - `matrice_rbac_projet (1).json` synchronisée avec la V1 déployée (`Opérateur Point Relais` et `Bannières` promus en `Confirmé` ; arbitrage des 8 questions V1 consigné dans `coverage.resolvedInV1`).
