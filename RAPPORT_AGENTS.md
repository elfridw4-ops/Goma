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

