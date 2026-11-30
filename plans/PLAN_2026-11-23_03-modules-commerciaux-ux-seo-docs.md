# 📋 Plan Modules Commerciaux, UX/Cohérence, SEO & Documentation Lot 03 (P2–P4)

> **Fichier :** `plans/PLAN_2026-11-23_03-modules-commerciaux-ux-seo-docs.md`  
> **Date de génération :** 2026-11-23T17:30:00+01:00  
> **Statut :** `[x] EN ATTENTE D'ARBITRAGE UTILISATEUR` / `[ ] APPROUVÉ` / `[ ] MODIFICATIONS SOUHAITÉES`  
> **Dépend de :** Lots 01 et 02

---

## 1. 🎯 Contexte & Objectif

- **Objectif :** Remplacer les sélections statiques *Meilleures ventes* et *Nouveautés* par de véritables modules pilotés par les données réelles, corriger l'ensemble des boutons redondants/inactifs et contradictions de texte, assainir le routage (404 + sitemap), puis aligner intégralement la documentation vivante (`README.md`, `docs/`, `deployment_guide.md`).
- **Agents mobilisés :** `SECURITY/AUDIT-COHERENCE.md`, `SECURITY/AGENT-CONTRAT-LOGIQUE.md`, `CODE/AGENT-ECOM.md`, `UI_UX/Agents_Standards_Interface_Web.md`, `ANALYTICS_AND_FEEDBACK_USER/REFERENCEMENT.md`, `HELPER_AND_DOCS/Documentation_Architect.md`, `HELPER_AND_DOCS/Agents_Deployment_Instructions.md`.

---

## 2. 🔍 Diagnostic & Preuves (Evidence-First)

- `src/components/market/MarketHomeView.tsx:79-80, 253-330` : *Nouveautés* (`p.isNewArrival`) et *Meilleures ventes* (`p.isBestSeller`) sont des booléens statiques sans horodatage `< 14j`, sans ventes réelles, sans sélecteur de période et sans vue Top 50.
- `src/components/market/MarketHomeView.tsx:206, 270, 308, 343` : 4 boutons « Tout voir » déclenchent tous `onGoCatalogue()` sans paramètre de filtre.
- `src/components/market/MarketHeader.tsx:140-183` : Recherche ne focus pas `#market-search` ; Favoris et Compte ont le même handler sans scroll vers `#account-wishlist-heading`.
- `src/components/market/ProductDetailView.tsx:485-488, 531-553` : « Retrait en boutique » absent du checkout ; avis sans formulaire d'envoi ; `images.length <= 1` sur le catalogue initial.
- `src/utils/marketplaceLogic.ts:68, 273` : Livraison Cotonou retourne `isFree ? 0 : 0` (incohérent avec seuil `25 000 F`).
- `public/sitemap.xml:65-111` & `src/App.tsx:534-537` : 8 URLs produits inexistantes renvoyant silencieusement vers `products[0]` sans vue 404.
- Racine du dépôt : `README.md` et `docs/` (16 documents) absents ; `deployment_guide.md` périmé.

---

## 3. 🛠️ Plan d'Action Détaillé

### Étape 1 : Module « Meilleures ventes » (`GET /api/analytics/best-sellers` + UI dédiée)
- **Règles métier exactes :**
  - Agrégation uniquement sur les commandes valides : `paymentStatus === 'paid'` OU (`paymentMethod === 'cod'` ET `orderStatus IN ('confirmed','preparing','shipped','delivered')`). Exclusion stricte des commandes annulées, échouées, remboursées ou en brouillon.
  - Exclure les produits dont `status !== 'published'`.
  - Distinction explicite entre **Volume (unités vendues)** et **Chiffre d'affaires (FCFA)**.
  - Sélecteur de période complet : `Aujourd'hui`, `Hier`, `7 jours`, `14 jours`, `30 jours` (défaut), `Cette semaine`, `Mois en cours`, `Mois précédent`, et `Plage personnalisée (Du / Au)`.
  - Calcul de l'évolution vs période N-1 (delta en % + tendance) et classement complet jusqu'au **Top 50** via `/market/meilleures-ventes`.
  - État vide professionnel sans données factices si 0 vente sur la période sélectionnée.

### Étape 2 : Module « Nouveautés (< 14 jours) » (`GET /api/products?filter=nouveautes` + UI dédiée)
- **Règles métier exactes :**
  - Éligibilité automatique stricte : `status === 'published'` ET `publishedAt >= NOW() - INTERVAL '14 days'`.
  - Exclusion des brouillons, archivés, rejetés et ruptures si configuré en filtre actif.
  - Horodatages séparés `publishedAt` (première mise en ligne publique — ne change pas lors d'une simple correction de faute) vs `updatedAt` (dernière édition).
  - Affichage d'un aperçu trié du plus récent au plus ancien sur l'accueil (`/market`), relié au bouton « Tout voir les nouveautés » → `/market/catalogue?filter=nouveautes` avec pagination/affichage progressif.

### Étape 3 : Réparation des Contrôles UI, UX & Cohérence
- **`MarketHomeView` :** Chaque « Tout voir » ouvre le flux exact (`Catégories` → catalogue complet, `Nouveautés` → `?filter=nouveautes`, `Meilleures ventes` → `/market/meilleures-ventes`, `Toutes les pièces` → catalogue filtré Neuf/Frip).
- **`MarketHeader` & `MarketBottomNav` :**
  - Clic sur Loupe → ouvre le catalogue et focus `#market-search`.
  - Clic sur Cœur → ouvre `/market/account#account-wishlist-heading` (même hors connexion pour consulter/gérer les favoris locaux).
  - Clic sur Compte mobile déconnecté → accès clair entre favoris locaux et connexion.
- **`ProductDetailView` & `MarketCartView` :**
  - Ajout de l'option **Retrait en boutique (Haie Vive Cotonou / Abomey-Calavi — 0 F)** au checkout, débloquant `'Autre ville'` sans message bloquant mensonger.
  - Formulaire de soumission d'avis sur la fiche produit (réservé aux acheteurs authentifiés, rattaché à la BDD et modérable par l'Admin).
  - Vue **404 — Pièce introuvable** dédiée sur `/market/product/:id` inconnu (au lieu du fallback silencieux sur `products[0]`).
- **Correction `marketplaceLogic.ts:62-72` :** Aligner le calcul des frais de livraison Cotonou/Calavi selon la décision arbitrée et harmoniser tous les libellés (bannière header, PDP, panier).

### Étape 4 : SEO, Sitemap, PWA & Documentation Vivante (`README.md` + `docs/`)
- Régénérer `public/sitemap.xml` dynamiquement (ou lors du build + route `/sitemap.xml` dans `server.ts` / Vercel) avec les **vrais IDs** de `INITIAL_PRODUCTS` et des articles publiés en BDD.
- Créer `README.md` (règle du Strict Minimum anti-fuite selon `P-BLOQUANTS.md §README`).
- Initialiser et renseigner les **16 documents** dans `docs/` selon `HELPER_AND_DOCS/Documentation_Architect.md` (`architecture.md`, `decisions_log.md`, `tasks_tracking.md`, `environment_variables.md`, `legal_compliance.md` APDP/OHADA, `seo.md`, etc.) et mettre à jour `deployment_guide.md`.

---

## 4. 🛡️ Matrice des Risques, Tests & Rollback

| Risque potentiel | Probabilité | Impact | Stratégie d'atténuation / Rollback |
| :--- | :---: | :---: | :--- |
| Section *Nouveautés* vide si tous les articles seed datent de > 14j | Moyen | Moyen | Aligner les dates initiales du seed lors du déploiement + afficher un état vide élégant renvoyant vers le catalogue complet passé 14 jours. |
| Requêtes analytiques *Meilleures ventes* lentes sur volume croissant | Faible | Moyen | Index PostgreSQL sur `(orders.created_at, orders.payment_status, orders.order_status)` et `(order_items.product_id)`. |
| Casse des URLs partagées sur WhatsApp / Facebook (`ogMeta`) | Faible | Élevé | Conserver intactes les routes `/market/product/:id?img=N` et re-tester via `src/utils/ogMeta.test.ts`. |

- **Vérifications finales obligatoires (Lot 03 / Phase 10) :**
  1. Suite de tests unitaires & intégration (`marketplaceLogic`, `ogMeta`, endpoints *Meilleures ventes* / *Nouveautés* / 404).
  2. Exécution conjointe `compile_applet` et `lint_applet` avec 0 erreur.
  3. Vérification navigateur desktop + mobile et alignement documentaire complet (`README.md`, `docs/`, `RAPPORT_AGENTS.md`).
