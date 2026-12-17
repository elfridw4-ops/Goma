# TESTING_AND_SECURITY_STRATEGY.md — Goma (Delano Collection)
> Stratégie de tests et de sécurité adaptée au dépôt réel **Goma — Delano Collection**.
> Statut : `ADAPTÉ AU DÉPÔT RÉEL — EN ATTENTE DE VALIDATION`.
> Ce document distingue les contrôles **déjà en place (confirmés)**, **à décider/valider** et **recommandés (non implémentés)**. Il ne prouve pas à lui seul la conformité en production.

## 0. Métadonnées et gouvernance

| Champ | Valeur |
|---|---|
| Projet | `Goma — Delano Collection` |
| Version du document | `1.0.0` |
| Statut | `ADAPTÉ AU DÉPÔT RÉEL — EN ATTENTE DE VALIDATION` |
| Responsable technique | `Équipe technique Goma` |
| Responsable sécurité | `Équipe technique Goma` |
| Date de création / révision | `2026-12-15` |
| Dépôt / branche principale | `Goma / main` |
| Environnements concernés | `LOCAL` (`localhost:3000`) / `PREVIEW & PRODUCTION` (`Vercel` + `Firebase`) |
| Références d'architecture | [README.md](file:///c:/Users/HP/3D%20Objects/Goma/README.md), [docs/architecture.md](file:///c:/Users/HP/3D%20Objects/Goma/docs/architecture.md), [docs/security_spec.md](file:///c:/Users/HP/3D%20Objects/Goma/docs/security_spec.md), [docs/deployment_guide.md](file:///c:/Users/HP/3D%20Objects/Goma/docs/deployment_guide.md), [docs/known_limitations.md](file:///c:/Users/HP/3D%20Objects/Goma/docs/known_limitations.md), [docs/todo_before_production.md](file:///c:/Users/HP/3D%20Objects/Goma/docs/todo_before_production.md) |

### Historique des décisions

| Date | Décision / changement | Justification | Auteur / validation |
|---|---|---|---|
| `2026-12-15` | Mise en conformité complète avec le projet Goma | Alignement sur la stack réelle (React 19, Vite 8, Express 4, Vercel `/api/*`, Firebase Auth & Firestore, FedaPay, Resend) et les 10 suites de tests existantes (`tsx --test`) | Agent / À valider par le responsable projet |

---

## 1. Objectif et périmètre

Cette stratégie définit pour **Goma — Delano Collection** :
- les niveaux de test appliqués et à renforcer ;
- les outils réellement installés vs recommandés ;
- les scénarios fonctionnels et de sécurité prioritaires (notamment la matrice *Dirty Dozen* et les paiements FedaPay) ;
- les environnements et données de test autorisés ;
- les critères de blocage et de mise en production (`release gates`).

**Périmètre produit (confirmé) :**
- Vitrine éditoriale (`/`) et Marketplace (`/market`, `/market/catalogue`, `/market/shop/:shopId`, `/market/meilleures-ventes`, `/market/product/:id`).
- Panier et paiement atomique (`/market/cart`) avec décompte transactionnel des stocks Firestore (`runTransaction`), règlement à la livraison (COD) et FedaPay REST v1 (MTN Money, Moov Money, Carte).
- Authentification Firebase Google Sign-In, espace acheteur « Mon Dressing » (`/market/login`, `/market/account`), espace vendeur (`/market/vendor`) et console d'administration (`/admin`).
- API Express unifiée (`server.ts`) en local et fonctions serverless Vercel (`/api/*`) : `GET /api/health`, `POST /api/uploads/product-image`, `POST /api/fedapay/checkout`, `POST /api/orders/verify`, `POST /api/webhooks/fedapay`, `POST /api/notifications/order-confirmation`, `GET /sitemap.xml`, rendu OG dynamique (`api/render.ts`).
- Couche PWA hors-ligne (`vite-plugin-pwa` / Workbox) et persistance Firestore multi-onglets (`persistentLocalCache`).
- Règles de sécurité Firestore (`firestore.rules`) et contrat de schéma (`firebase-blueprint.json`).

**Hors périmètre explicite :**
- Route et endpoint retirés en V1 : `/market/assistant` (redirigé vers `/market`) et `POST /api/assistant` (répond `410 Gone`).
- Infrastructure interne gérée par Vercel et Google Cloud / Firebase (hors configuration applicative et règles Firestore).
- Tests destructifs, fuzzing agressif ou scans de charge sur l'environnement de production.

**Points et hypothèses à confirmer :**
- Aucun workflow CI/CD `.github/workflows` n'est présent dans le dépôt ; l'automatisation des gates avant déploiement Vercel reste à décider et mettre en place.
- Les clés live FedaPay (`FEDAPAY_SECRET_KEY`, `FEDAPAY_WEBHOOK_SECRET`), `RESEND_API_KEY` et les identifiants `AFRICASTALKING_*` (présents dans `.env.example`) dépendent de la configuration par environnement.
- Le stockage média vendeur sur Vercel stateless utilise un repli DataURL si le système de fichiers est en lecture seule (`docs/known_limitations.md`) en attendant une migration éventuelle vers Firebase Storage / S3.

---

## 2. Profil technique réel du projet

Profil établi à partir de `package.json`, `README.md`, `vercel.json`, `eslint.rules.config.mjs`, `.env.example`, `firebase-applet-config.json` et `docs/`.

| Couche | Technologie / version confirmée (`package.json`) | Configuration / remarque |
|---|---|---|
| Frontend | `React 19.0.1`, `React DOM 19.0.1`, `Vite 8.3.0`, `Tailwind CSS 4.3.3`, `motion 12.23.24`, `lucide-react 0.546.0`, `qrcode 1.5.4` | SPA + PWA (`vite-plugin-pwa 2.0.0`), génération WebP/LQIP + `api/_ogMeta.mjs` au build |
| Backend / runtime | `Node.js >= 20.0.0`, `Express 4.21.2`, `tsx 4.21.0`, `dotenv 17.2.3` | `server.ts` (dev/Node sur port `3000`) et fonctions serverless `/api/*` sur Vercel |
| Langage / typage | `TypeScript 7.0.2` (`tsc --noEmit`) | Script `npm run lint` → `tsc --noEmit` |
| Base de données | `Firebase Cloud Firestore` (`firebase 13.4.0`, `firebase-admin 14.5.1`) | Persistance offline `persistentLocalCache`, règles dans `firestore.rules`, schéma dans `firebase-blueprint.json` |
| Extensions DB | Sans objet | Service géré Cloud Firestore |
| Cache / hors-ligne | Service Worker Workbox (`vite-plugin-pwa`) + cache Firestore multi-onglets | Limite precache Workbox `6 MiB`, cache images `StaleWhileRevalidate` (300 entrées / 30j) |
| Authentification | `Firebase Authentication` (Google Sign-In) + vérification JWT Firebase Admin côté `/api/*` (`api/_firebaseAuth.ts`) | 5 rôles RBAC : `visitor`, `buyer`, `vendor`, `admin`, `super_admin` (`admins/{uid}` + bootstrap `email_verified == true`) |
| Paiement / SMS / email | `FedaPay REST v1` (MTN/Moov/Carte + mode `preview_pending` si clé vide + COD), `Resend` (e-mails optionnels), `Africa's Talking` (variables présentes dans `.env.example`) | Webhook HMAC-SHA256 sur `/api/webhooks/fedapay`, vérification serveur `/api/orders/verify` |
| IA (retirée V1) | `@google/genai 2.4.0` présent dans `package.json` | Endpoint `/api/assistant` désactivé (`410 Gone`) en V1 |
| Hébergement / déploiement | `Vercel` (`vercel.json`) + `Firebase` (`firebase-applet-config.json`) | `buildCommand: npm run build`, `outputDirectory: dist`, rewrites SPA vers `/api/render` |
| CI/CD | Aucun pipeline `.github/workflows` dans le dépôt | Déploiement Vercel ; exécution des checks en local avant push |
| Lint / sécurité statique | `eslint 10.15.0` + `@firebase/eslint-plugin-security-rules 0.0.2` (`eslint.rules.config.mjs`) | Règles dédiées Firestore ; aucun script `eslint` configuré dans `package.json` |

---

## 3. Principes de test

1. Les tests doivent vérifier des comportements attendus et des invariants métier (calculs FCFA, filtres, décompte de stock, règles RBAC), pas seulement l'exécution nominale.
2. Les parcours critiques (commande, webhook FedaPay, authentification, isolation PII, droits vendeur/admin) doivent être vérifiés côté client **et** côté serveur / Firestore.
3. Les tests de règles Firestore doivent valider les accès autorisés **et** les refus explicites (`DENY`).
4. Les tests unitaires actuels sur `firestore.rules.test.ts` (analyse statique par regex) ne remplacent pas des tests dynamiques contre l'Émulateur Firestore.
5. Les mocks sont réservés aux frontières externes (ex. appels réseau FedaPay/Resend en unitaire) ; la vérification de signature HMAC et l'authentification Firebase doivent rester testées sur leur implémentation réelle.
6. Les tests doivent être déterministes, isolés, reproductibles et indépendants des données de production.
7. Un test qui n'a pas été exécuté est marqué `NON EXÉCUTÉ`, jamais `PASS`.
8. Aucun seuil de couverture arbitraire n'est déclaré sans mesure réelle instrumentée.
9. Toute exception à un gate de livraison doit être documentée dans `docs/decisions_log.md` et validée explicitement.

---

## 4. Architecture des tests

| Niveau | Objectif | Périmètre réel Goma | Outil / état dans le dépôt | Déclenchement |
|---|---|---|---|---|
| Typecheck (`lint`) | Détecter les erreurs TypeScript | Tout `src/`, `api/`, `server.ts` | `tsc --noEmit` via `npm run lint` (**installé**) | Avant chaque PR / build |
| Lint sécurité Firestore | Contrôler les anti-patterns dans les règles | `firestore.rules` | `eslint` + `@firebase/eslint-plugin-security-rules` via `eslint.rules.config.mjs` (**installé**, à ajouter aux scripts) | Avant chaque modification de `firestore.rules` |
| Tests unitaires & contrats | Vérifier la logique métier pure et les invariants de règles | 9 fichiers `src/utils/*.test.ts` + `firestore.rules.test.ts` | `node:test` + `tsx --test` (**installé et actif**) | Avant chaque commit / build |
| Tests build & assets | Vérifier le bundling, l'optimisation WebP/LQIP, la génération OG & PWA | `vite build`, `scripts/optimize-images.mjs`, `api/_ogMeta.mjs`, `dist/` | `npm run build` (**installé et actif**) | Avant chaque déploiement |
| Tests API & webhooks | Vérifier les endpoints `/api/*` (auth Bearer, upload `<= 110 Ko`, HMAC FedaPay, `410` assistant) | `server.ts` et `api/**/*.ts` | **Recommandé (non implémenté)** — `node:test` + Supertest ou `fetch` local | À implémenter avant passage Live FedaPay |
| Tests d'intégration Firestore | Tester dynamiquement `firestore.rules` (Dirty Dozen D1–D12) | `firestore.rules` | **Recommandé (non implémenté)** — `@firebase/rules-unit-testing` + Émulateur Firestore | PR touchant `firestore.rules` |
| Tests E2E navigateur & PWA | Vérifier les parcours acheteur/vendeur/admin, offline SW et mobile | `/`, `/market/*`, `/admin` | **Recommandé (non implémenté)** — Playwright | Pré-release / staging |
| Tests d'accessibilité & Perf | Contrôler WCAG (focus, contrastes, reduced-motion) et poids JS | Vitrine & Marketplace | **Recommandé (non implémenté)** — Lighthouse / axe-core | Pré-release |
| Audit dépendances & secrets | Détecter CVE connues et fuites de clés | `package.json` / `bun.lock` / historique Git | `npm audit` (**disponible via npm**), scanner secrets Git (**à confirmer**) | Avant chaque release |
| Tests manuels sécurité | Vérifier RBAC, IDOR, signature webhook, headers HTTP | API + Firestore + UI | Checklist `docs/security_spec.md` + `docs/todo_before_production.md` | Audit / pré-release |

### 4.1 Décisions d'outillage

| Besoin | État réel dans le dépôt | Choix retenu / cible | Statut décision |
|---|---|---|---|
| Runner de tests unitaires | `tsx --test` + `node:test` (10 fichiers `.test.ts` existants) | Conserver `node:test` + `tsx --test` (zéro dépendance redondante) | **Confirmé (existant)** |
| Typecheck | `typescript 7.0.2` (`npm run lint`) | `npm run lint` (`tsc --noEmit`) | **Confirmé (existant)** |
| Lint règles Firestore | `eslint 10.15.0` + `eslint.rules.config.mjs` | Exécuter ESLint sur `firestore.rules` (script dédié à ajouter après validation) | **Installé / script à ajouter** |
| Tests intégration Firestore | `firestore.rules.test.ts` (statique uniquement) | Ajouter Émulateur Firebase + `@firebase/rules-unit-testing` (dette documentée dans `docs/known_limitations.md`) | **Recommandé (nécessite validation dépendance)** |
| Tests API Express / Vercel | Aucun test HTTP automatisé détecté | Tester `server.ts` / `/api/*` avec `node:test` (`fetch` local ou Supertest) | **Recommandé (à implémenter)** |
| E2E navigateur & PWA | Aucun runner E2E installé | Playwright (parcours panier, auth mockée, offline SW) | **Recommandé (non installé)** |
| Audit dépendances | `npm audit` disponible en CLI | Exécuter `npm audit` avant toute release (mentionné dans `docs/todo_before_production.md`) | **Requis pré-production** |
| Headers HTTP sécurité | Non configurés strictement dans `vercel.json` / `server.ts` (`docs/todo_before_production.md`) | Configurer CSP, `X-Frame-Options`, `Referrer-Policy` | **Action pré-production ouverte** |

**Règle de sélection :** ne pas introduire Vitest ou Jest en parallèle de `node:test` + `tsx --test` sans justification explicite. Toute nouvelle dépendance structurante suit `.agents/PROTOCOLES/P-BLOQUANTS.md`.

---

## 5. Cartographie des fonctionnalités et risques

Basée sur `docs/security_spec.md`, `docs/known_limitations.md` et `README.md`.

| Fonctionnalité / actif | Rôles concernés | Impact en cas de défaut | Niveau de risque | Tests obligatoires |
|---|---|---|---|---|
| Authentification Google & attribution RBAC (`users/{uid}`, `admins/{uid}`) | `visitor`, `buyer`, `vendor`, `admin`, `super_admin` | Élévation de privilèges (`role: 'admin'`), usurpation | **Critique** | `firestore.rules.test.ts` + tests négatifs D1, D7, D12 (émulateur recommandé) |
| Isolation PII (`/users/{uid}/private/info`, `/orders/{orderId}`) | `buyer`, `vendor`, `admin` | Fuite d'e-mails, téléphones, adresses de livraison | **Critique** | `firestore.rules.test.ts` + tests négatifs D2, D11 |
| Panier & décompte atomique des stocks (`runTransaction`) | `buyer`, `vendor` | Survente, stock négatif, altération de prix client | **Critique** | `marketplaceLogic.test.ts` + règles D4 + test transactionnel |
| Paiement FedaPay (`checkout`, `verify`, `webhooks/fedapay`) | `buyer`, système | Commande marquée `paid` sans paiement réel, rejeu webhook | **Critique** | Tests signature HMAC-SHA256 + tests négatifs D5 + test sandbox |
| Validation boutiques & retraits (`shops/{id}`, `payouts/{id}`) | `vendor`, `admin`, `super_admin` | Auto-validation boutique ou virement frauduleux | **Critique** | Règles D3, D7, D8 + revue serveur |
| Journal d'audit (`/audit_logs/{logId}`) | `admin`, `super_admin` | Effacement ou falsification de preuves d'audit | **Élevé** | Règle D9 (`allow update, delete: if false`) |
| Upload média produit (`/api/uploads/product-image`) | `vendor`, `admin` | Upload non authentifié, saturation disque/mémoire (`> 110 Ko`), traversal | **Élevé** | `imageOptimization.test.ts` + tests API auth/MIME/taille |
| Catalogue, filtres 23 couleurs, proximité GPS, factures PDF, OG | `visitor`, `buyer` | Prix/totaux faux, distance Haversine erronée, 404 cassée | **Moyen** | `availabilityAndFilters.test.ts`, `geoDistance.test.ts`, `ogMeta.test.ts`, `pdfInvoice.test.ts` |
| Mode hors-ligne PWA & cache Workbox | `visitor`, `buyer` | Données périmées critiques, écran blanc hors réseau | **Moyen** | `pwaInstall.test.ts` + vérification manuelle offline |

### 5.1 Parcours métier critiques

| ID | Parcours | Résultat attendu | Test(s) / contrôle(s) associés | Statut |
|---|---|---|---|---|
| FLOW-001 | Checkout panier avec décompte stock atomique (`COD` ou `FedaPay`) | Stock décrémenté dans `runTransaction`, `priceFcfa` non modifiable par l'acheteur, statut initial strict (`pending` ou `cod_confirmed`) | `src/utils/marketplaceLogic.test.ts` + `firestore.rules.test.ts` (D4, D5) | Partiel (statique OK, intégration émulateur à faire) |
| FLOW-002 | Confirmation paiement via webhook `/api/webhooks/fedapay` et `/api/orders/verify` | Signature HMAC-SHA256 validée sur le raw body, rejet si signature absente/invalide, vérification serveur avant passage à `paid` | Vérification code `api/webhooks/fedapay.ts` + test automatisé HTTP à créer | À automatiser |
| FLOW-003 | Inscription, connexion Google et promotion Vendeur / Admin | Auto-inscription forcée en `role: 'buyer'`, `status: 'active'` ; seul `admin`/`super_admin` active une boutique (`shops/{id}`) ; `admins/{uid}` réservé `super_admin` | `firestore.rules.test.ts` (D1, D7, D12) + test émulateur à faire | Partiel (statique OK) |
| FLOW-004 | Lecture/écriture PII (`/users/{uid}/private/info`) et suppression/anonymisation APDP | Lecture/écriture limitée au propriétaire ou `admin` ; aucun dump anonyme possible | `firestore.rules.test.ts` (D2, D11) + test émulateur à faire | Partiel (statique OK) |
| FLOW-005 | Upload image produit vendeur (`/api/uploads/product-image`) | Token Firebase Auth vérifié via `api/_firebaseAuth.ts`, format WebP/JPEG/PNG `<= 110 Ko`, rejet si anonyme ou hors limite | `src/utils/imageOptimization.test.ts` + test endpoint HTTP à créer | Partiel |
| FLOW-006 | Rendu SSR/OG fiche produit & gestion 404 (`/market/product/:id`) | Balises OG dynamiques selon `?img=`, page 404 « Article introuvable » sur ID inconnu (zéro fallback sur `products[0]`) | `src/utils/ogMeta.test.ts` + vérif post-déploiement | Couvert en unitaire |

---

## 6. Stratégie de sécurité

### 6.1 Référentiels

- **Spécification interne :** [docs/security_spec.md](file:///c:/Users/HP/3D%20Objects/Goma/docs/security_spec.md) (6 invariants architecturaux + matrice *Dirty Dozen* D1–D12).
- **OWASP ASVS / WSTG / API Security Top 10 :** utilisés comme guides de contrôle pour les API Express/Vercel, l'authentification par jeton Bearer Firebase et les règles RBAC.
- **Conformité Bénin (APDP / Code du numérique) :** consentement et mécanisme de suppression/anonymisation dans `MarketAccountView` (`docs/legal_compliance.md`, `docs/todo_before_production.md`).

### 6.2 Contrôles à couvrir sur Goma

| Domaine | Contrôle concret sur le projet | État |
|---|---|---|
| Authentification | Google Sign-In Firebase + validation token ID côté serveur (`api/_firebaseAuth.ts`) ; bootstrap `super_admin` conditionné à `email_verified == true` | En place |
| Autorisation RBAC | 5 rôles (`visitor`, `buyer`, `vendor`, `admin`, `super_admin`) vérifiés dans `firestore.rules` et endpoints `/api/*` | En place |
| Isolation PII & commandes | `/users/{uid}/private/info` isolé ; `orders/{orderId}` accessible uniquement à `buyerUid`, `sellerUids` ou `isAdmin()` | En place |
| Intégrité transactionnelle | Mise à jour `products/{id}` par acheteur limitée à `['stockCount', 'updatedAt']`, `status == 'published'` et `0 <= new < old` | En place |
| Paiement & webhooks | Vérification HMAC-SHA256 sur raw body (`/api/webhooks/fedapay`), vérification transaction FedaPay côté serveur (`/api/orders/verify`) | En place |
| Secrets serveur | `GEMINI_API_KEY`, `FEDAPAY_SECRET_KEY`, `FEDAPAY_WEBHOOK_SECRET`, `RESEND_API_KEY`, `AFRICASTALKING_API_KEY` uniquement dans `process.env` (jamais préfixés `VITE_`) | En place |
| Surface réduite | Endpoint hérité `/api/assistant` fermé (`410 Gone`) ; route `/market/assistant` redirigée vers `/market` | En place |
| Uploads média | Authentification requise + limite `<= 110 Ko` WebP/JPEG/PNG | En place (migration Firebase Storage/S3 recommandée en prod Vercel) |
| Headers HTTP sécurité | CSP, `X-Frame-Options`, `Referrer-Policy` dans `vercel.json` / `server.ts` | **À configurer avant prod** |
| Journalisation | `/audit_logs/{logId}` immuable (`allow update, delete: if false`) ; aucun secret ou stack trace retourné au client | En place |

### 6.3 Tests négatifs d'autorisation obligatoires (*Dirty Dozen*)

Tout contrôle sur les règles Firestore ou les routes `/api/*` doit vérifier le refus (`DENY` / `401` / `403`) pour les vecteurs D1 à D12 de `docs/security_spec.md` :
- D1 : escalade de rôle (`users/{uid}` modifié avec `role: 'admin'`) ;
- D2 / D11 : lecture anonyme ou dump de `/users/{uid}/private/info`, `/orders`, `/payouts`, `/audit_logs` ;
- D3 : modification du produit d'un autre vendeur (`ownerUid != auth.uid`) ;
- D4 : stock négatif ou altération de `priceFcfa` lors du checkout ;
- D5 : création de commande avec `paymentStatus: 'paid'` côté client ;
- D6 : lecture publique d'un produit non publié (`status != 'published'`) ;
- D7 / D8 : auto-approbation de boutique (`verified: true`) ou de paiement vendeur (`payouts.status: 'paid'`) ;
- D9 : suppression ou modification d'un log dans `/audit_logs/{id}` ;
- D10 : note d'avis hors bornes (`[1..5]`) ou usurpation de `buyerUid` ;
- D12 : usurpation du compte bootstrap avec un e-mail non vérifié (`email_verified != true`).

### 6.4 Règles pour les audits actifs

- Aucun scan actif, fuzzing ou test de charge sur la production Vercel/Firebase.
- Les tests dynamiques s'exécutent uniquement sur instance locale (`localhost:3000`), Émulateur Firebase local ou environnement Preview explicitement isolé avec clés FedaPay `sandbox`.

---

## 7. Données et environnements de test

| Environnement | Usage | Données permises | Services actifs |
|---|---|---|---|
| Local (`localhost:3000`) | Développement, tests unitaires, build PWA, tests règles | Données synthétiques / catalogue seed (`src/data/catalog.ts`) | Express (`server.ts`), mode `preview_pending` si `FEDAPAY_SECRET_KEY` vide |
| CI (non configuré actuellement) | À mettre en place (lint, tests unitaires, build, audit deps) | Fixtures synthétiques jetables uniquement | Émulateur Firestore (cible recommandée) |
| Preview / Staging (Vercel) | Validation pré-production, tests FedaPay `sandbox`, vérifs OG/SEO | Données de test synthétiques, comptes de test | Vercel Preview + FedaPay `sandbox` + Firebase dédié/isolé |
| Production (Vercel + Firebase) | Usage réel | Données clients réelles (protégées APDP) | FedaPay `live`, Resend, Firebase Production — **tests destructifs interdits** |

Règles strictes :
- Ne jamais utiliser les clés `live` FedaPay ni de données clients réelles en local ou dans des tests automatisés.
- Ne jamais committer `.env` ni aucune clé secrète ; maintenir `.env.example` synchronisé.
- Zéro donnée fictive visible en production (`P-BLOQUANTS.md §DONNEES`).

---

## 8. Matrice CI/CD et release gates

**État constaté :** aucun pipeline CI (`.github/workflows`) n'est présent dans le dépôt. Les vérifications ci-dessous doivent être exécutées localement avant tout déploiement Vercel jusqu'à mise en place d'une CI automatisée.

| Étape | Contrôles requis | Statut actuel | Bloquant ? |
|---|---|---|---|
| Pré-commit / PR (local ou future CI) | `npm run lint` (`tsc --noEmit`), suite `tsx --test` (10 fichiers), `eslint` sur `firestore.rules`, `npm run build` | Scripts disponibles manuellement (pas de CI auto) | Oui |
| Pré-production / Staging | Vérification `npm audit`, headers HTTP sécurité (`vercel.json`/`server.ts`), tests FedaPay `sandbox`, vérification webhook HMAC, pages légales RCCM/IFU (`docs/todo_before_production.md`) | Actions ouvertes listées dans `docs/todo_before_production.md` | Oui pour ouverture commerciale |
| Après déploiement | `GET /api/health` (`{ "ok": true }`), `GET /sitemap.xml`, route 404 `/market/product/test-404`, balises OG `?img=`, test Livraison vs Retrait `0 F` | Checklist dans `docs/deployment_guide.md` | Rollback si échec critique |

### 8.1 Conditions minimales de blocage

Une mise en production est bloquée si au moins une condition est vraie :
- `npm run lint` (`tsc --noEmit`) ou `npm run build` échoue ;
- un test de `firestore.rules.test.ts` ou des utilitaires critiques (`marketplaceLogic.test.ts`, `ogMeta.test.ts`, etc.) échoue ;
- une faille `CRITICAL` ou `HIGH` non résolue est confirmée (fuite PII, bypass RBAC, signature webhook non vérifiée, secret exposé) ;
- `FEDAPAY_WEBHOOK_SECRET` est absent alors que `FEDAPAY_SECRET_KEY` est actif en mode `live` ;
- les tests requis n'ont pas été exécutés sans dérogation documentée.

---

## 9. Performance et fiabilité

Contraintes et objectifs tirés du dépôt (`docs/known_limitations.md`, `docs/todo_before_production.md`, `vite.config.ts`) :

| Indicateur | Configuration / cible observée dans le dépôt | Méthode de mesure | Statut |
|---|---|---|---|
| Poids upload image vendeur | Compression client WebP `<= 110 Ko` (`src/utils/imageOptimization.ts`) | `imageOptimization.test.ts` + contrôle `/api/uploads/product-image` | En place |
| Images vitrine / catalogue | Variantes WebP responsives `400 / 800 / 1200 px` + LQIP `20 px` (`scripts/optimize-images.mjs`) | Exécuté lors de `npm run build` | En place |
| Précache Service Worker PWA | Limite Workbox fixée à `6 MiB`, cache images `StaleWhileRevalidate` (300 entrées / 30j) | Inspection build `vite-plugin-pwa` | En place |
| Taille bundle JS principal | Cible `< 500 Ko` gzippés via ajout futur de `manualChunks` dans `vite.config.ts` | Output `npm run build` | Dette ouverte (`todo_before_production.md`) |
| Accessibilité / Perf globale | Score Lighthouse Accessibilité `>= 95` sur URL de production | Lighthouse sur URL déployée | À exécuter en pré-production |
| Latence / débit API | Aucun SLA chiffré défini à ce jour (`NON DÉFINI` — à mesurer après mise en prod) | Logs Vercel | À définir après baseline |

---

## 10. Couverture et qualité des tests

- L'outil actuel (`node:test` via `tsx --test`) valide les règles métier pures et les contrats statiques sur 10 fichiers :
  - `firestore.rules.test.ts`
  - `src/utils/availabilityAndFilters.test.ts`
  - `src/utils/geoDistance.test.ts`
  - `src/utils/imageOptimization.test.ts`
  - `src/utils/marketplaceLogic.test.ts`
  - `src/utils/ogMeta.test.ts`
  - `src/utils/pdfInvoice.test.ts`
  - `src/utils/pwaInstall.test.ts`
  - `src/utils/theme.test.ts`
  - `src/utils/uiHelpers.test.ts`
- Priorité de couverture future (dans cet ordre de risque) :
  1. Tests dynamiques `firestore.rules` avec Émulateur Firebase (`Dirty Dozen` D1–D12).
  2. Tests d'intégration HTTP des routes `/api/webhooks/fedapay`, `/api/fedapay/checkout`, `/api/orders/verify` et `/api/uploads/product-image`.
  3. Tests E2E des parcours checkout, authentification et console `/admin`.
- Aucun pourcentage de couverture minimal n'est imposé artificiellement avant instrumentation (`c8` / `tsx --experimental-test-coverage`).

---

## 11. Gestion des vulnérabilités et anomalies

Alignée sur `.agents/PROTOCOLES/P-BLOQUANTS.md §SECURITE` :

| Sévérité | Définition projet Goma | Décision / escalade |
|---|---|---|
| `CRITICAL` (BLOCKER) | Bypass Auth/RBAC, fuite PII (`/users/{uid}/private/info`, `/orders`), altération prix/stock, webhook FedaPay sans HMAC valide, secret exposé, build cassé, `README.md` désynchronisé | **ARRÊT immédiat** — rapport dans `RAPPORT_AGENTS.md`, correction bloquante avant toute livraison |
| `HIGH` | Risque architecture/sécurité ou UX majeur (ex. absence de headers HTTP sécurité en prod, upload non borné) | Corriger avant mise en production sauf acceptation formelle documentée |
| `MEDIUM` | Défaut fonctionnel localisé avec contournement, dette technique modérée (`manualChunks`, émulateur CI) | Corriger ou planifier dans `docs/tasks_tracking.md` |
| `LOW / INFO` | Cosmétique, amélioration accessibilité mineure, documentation secondaire | Corriger au fil de l'eau |

Chaque anomalie consignée inclut : identifiant, date, fichier/ligne, preuve reproductible sans exposer de secret, impact, sévérité, correctif et résultat de retest.

---

## 12. Commandes réelles et exécution

Commandes vérifiées dans `package.json`, `README.md` et `eslint.rules.config.mjs` :

| Action | Commande réelle | Résultat attendu |
|---|---|---|
| Installation des dépendances | `npm install` (prérequis : `node_modules` absent par défaut après clone ; dépôt contient `bun.lock`) | Dépendances installées (`node_modules`) |
| Typecheck (script `lint`) | `npm run lint` (`tsc --noEmit`, requiert `npm install`) | Code sortie `0`, aucune erreur TypeScript |
| Tests unitaires & contrats règles | `npx --yes tsx --test src/utils/availabilityAndFilters.test.ts src/utils/geoDistance.test.ts src/utils/imageOptimization.test.ts src/utils/marketplaceLogic.test.ts src/utils/ogMeta.test.ts src/utils/pdfInvoice.test.ts src/utils/pwaInstall.test.ts src/utils/theme.test.ts src/utils/uiHelpers.test.ts firestore.rules.test.ts` | Toutes les suites passent (`0` échec) |
| Lint règles sécurité Firestore | `npx eslint -c eslint.rules.config.mjs firestore.rules` | Vérification `@firebase/eslint-plugin-security-rules` |
| Build production & PWA | `npm run build` | Optimisation images, génération `api/_ogMeta.mjs`, `api/_shell.html` et `dist/` |
| Démarrage développement | `npm run dev` (`tsx server.ts`) | Serveur Express + Vite actif sur `http://localhost:3000` |
| Audit vulnérabilités npm | `npm audit` | Alertes critiques/élevées triées et traitées |

---

## 13. Critères d'acceptation d'une fonctionnalité

Une évolution sur **Goma** est validée uniquement lorsque :
- son comportement correspond au cahier des charges (`docs/cahier_des_charges.md`) et aux invariants de sécurité (`docs/security_spec.md`) ;
- `npm run lint` et les tests `tsx --test` pertinents passent sans régression ;
- si `firestore.rules` ou un endpoint `/api/*` est touché, les contrôles d'autorisation négatifs (accès refusés) sont vérifiés ;
- aucun secret ni donnée de test fictive n'est introduit en production ;
- la documentation vivante impactée (`docs/architecture.md`, `docs/decisions_log.md`, `docs/tasks_tracking.md`, `README.md`) est mise à jour conformément à `P-BLOQUANTS.md`.

---

## 14. Révision de la stratégie

Réviser ce document dès qu'une modification touche :
- `firestore.rules`, `firebase-blueprint.json` ou le modèle RBAC à 5 rôles ;
- les flux de paiement FedaPay, webhooks HMAC, notifications Resend/SMS ou stockage média (ex. migration Firebase Storage) ;
- l'ajout d'une CI (`.github/workflows`), de tests Émulateur Firestore ou de tests E2E Playwright ;
- la réactivation éventuelle d'endpoints IA (`/api/assistant`).

**Prochaine révision prévue :** Avant l'ouverture commerciale publique (clôture des éléments ouverts de `docs/todo_before_production.md`) ou à l'ajout du pipeline CI.

---

## 15. Checklist de conformité et validation

- [x] Dépôt réel inspecté (`package.json`, `README.md`, `docs/*`, `api/*`, `src/utils/*.test.ts`, `firestore.rules.test.ts`, `eslint.rules.config.mjs`).
- [x] Fonctionnalités, 5 rôles RBAC, actifs et matrice *Dirty Dozen* cartographiés.
- [x] Parcours métier critiques (`FLOW-001` à `FLOW-006`) identifiés.
- [x] Tests et scripts réellement présents inventoriés sans inventer d'outils non installés.
- [x] Environnements et données synthétiques / `sandbox` vs `live` isolés.
- [x] Scénarios négatifs d'autorisation et conditions de blocage définis.
- [ ] Ajouter un script dédié pour les tests complets (`npm test`) et le lint ESLint Firestore (nécessite validation si modification de `package.json`).
- [ ] Mettre en place une CI (`.github/workflows`) exécutant lint, tests, audit et build à chaque PR.
- [ ] Compléter les actions ouvertes de `docs/todo_before_production.md` (headers HTTP sécurité, `npm audit`, sauvegardes Firestore, `manualChunks`).
- [ ] Faire relire et approuver ce document par le responsable du projet avant de passer le statut à `VALIDÉ`.
