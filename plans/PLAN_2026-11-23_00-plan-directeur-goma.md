# 📋 Plan Directeur d'Audit & Refonte Chirurgicale : Goma — Delano Collection

> **Fichier :** `plans/PLAN_2026-11-23_00-plan-directeur-goma.md`  
> **Date de génération :** 2026-11-23T17:30:00+01:00  
> **Statut :** `[x] EN ATTENTE D'ARBITRAGE UTILISATEUR` / `[ ] APPROUVÉ` / `[ ] MODIFICATIONS SOUHAITÉES` / `[ ] REJETÉ`  
> **Auteur du plan :** Assistant IA (Orchestration `.agents/`)  
> **Décideur :** Utilisateur / Donneur d'ordre  

---

## 1. 🎯 Contexte & Objectif

- **Demande initiale :** Exécuter une mission stratégique d'audit exhaustif (Phases 0 à 9) sur la plateforme **Goma — Delano Collection** en mobilisant les agents spécialisés `.agents/`, établir la cartographie fonctionnelle, les matrices de permissions, l'analyse des workflows, l'inventaire des anomalies, la conception des espaces Client/Vendeur/Admin et des modules *Meilleures ventes* & *Nouveautés*, puis livrer un plan d'exécution complet avant toute modification de code (Phase 10).
- **Objectif visé :** Transformer l'application actuelle (SPA client-only persistée en `localStorage`) en une marketplace transactionnelle multi-profils fiable, sécurisée et synchronisée côté serveur, avec séparation stricte des rôles, paiements FedaPay XOF vérifiés, gestion des stocks atomique, espaces Vendeur et Admin opérationnels, et règles commerciales vérifiables.
- **Périmètre strict :**
  - **Inclus (Architecture des plans fils) :**
    1. `plans/PLAN_2026-11-23_01-socle-bdd-auth-rbac-fedapay.md` (Lots **P0–P1** : BDD, Auth réelle, RBAC, Stock atomique, FedaPay HMAC, Upload médias, Resend).
    2. `plans/PLAN_2026-11-23_02-espaces-client-vendeur-admin.md` (Lots **P1–P2** : Espaces Client, Vendeur, Admin/Super Admin, Modération, Commandes, Litiges, Versements).
    3. `plans/PLAN_2026-11-23_03-modules-commerciaux-ux-seo-docs.md` (Lots **P2–P4** : *Meilleures ventes*, *Nouveautés < 14j*, contrôles UI, cohérence Cotonou, 404/sitemap, `README.md` & 16 `docs/`).
  - **Exclu / Invariant absolu :** Aucun changement du modèle IA `'gemini-4-hydrogen'` (`P-BLOQUANTS.md §MODEL`) ; conservation de la charte visuelle *Argile & Moutarde* (`#FDFCFB`, `#2B211B`, `#F5F3EF`, `#F2E9DA`, `#C08A2E`, `#8A5A36`) et des typographies (`Bricolage Grotesque`, `Source Serif 4`, `JetBrains Mono`).

---

## 2. 🔍 Synthèse des Phases 0 à 8 (Evidence-First)

### PHASE 0 — Cartographie & Agents mobilisés
* **Agents mobilisés :** `SECURITY/Antigravity_Analysts.md`, `SECURITY/AUDIT-SECURITE.md`, `SECURITY/AGENT-CONTRAT-LOGIQUE.md`, `SECURITY/AUDIT-COHERENCE.md`, `CODE/Agents_Conception_Backend.md`, `PANEL_ADMIN/Agents-conception-panel-admin-client.md`, `FINANCIAL_SYSTEME/Agents_Integration_Fedapay.md`, `ANALYTICS_AND_FEEDBACK_USER/REFERENCEMENT.md`, `HELPER_AND_DOCS/Documentation_Architect.md`.
* **Stack & Architecture vérifiées :**
  * Frontend : React `^19.0.1`, Vite `^8.3.0`, Tailwind CSS `^4.3.3`, Motion `^12.23.24`, Lucide React, `vite-plugin-pwa` (`package.json:14-36`, `vite.config.ts:14-100`).
  * Serveur / API : Express 4 (`server.ts:1-366`, port 3000) + fonctions Vercel (`api/health.ts`, `api/assistant.ts`, `api/render.ts`) + configuration rewrites `vercel.json:1-18`.
  * Routes existantes (`src/types/marketplace.ts:1-9`, `src/App.tsx:49-105`) : 8 vues (`vitrine`, `market-home`, `market-catalogue`, `market-product`, `market-cart`, `market-login`, `market-account`, `market-assistant`). **0 route vendeur dédiée, 0 route admin.**
  * Données & Persistance (`src/services/marketplaceStorage.ts:16-173`) : 100 % `window.localStorage` (`cart`, `session`, `customProducts`, `orders`, `guestWishlist`, `accountWishlists`). Catalogue initial statique de 32 articles et 3 boutiques (`src/data/catalog.ts:70-1063`).

### PHASE 1 — Matrice des Profils & Autorisations (État réel vs Cible)
* **État réel (`CONFIRMÉ`) :** `UserSession` (`src/types/marketplace.ts:83-91`) ne comporte aucun `role`, `status`, `shopId` ni `permissions`.

| Action / Ressource | Visiteur | Acheteur | Vendeur | Admin | Super Admin |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Vitrine, Catalogue, Fiche produit, Panier local | OK (OK) | OK (OK) | OK (OK) | OK (OK) | OK (OK) |
| Conseiller Acheteur IA (`/api/assistant`) | OK (OK) | OK (OK) | OK (OK) | OK (OK) | OK (OK) |
| Publier article (`?tab=seller`) | **FAILLE** (`App.tsx:776`) → **Interdit** | Doit exiger profil Vendeur (ou demande) | OK (sa boutique) | Modération / Override | Modération / Override |
| Modifier / Supprimer / Gérer stock article | Absent | Interdit | **À créer** (ses articles) | **À créer** (modération) | **À créer** (total) |
| Passer commande & payer | Redirigé Login (`MarketCartView.tsx:89`) | OK (à sécuriser serveur) | OK (hors ses propres articles) | Lecture | Lecture |
| Voir ses propres commandes / Suivi statuts | Interdit | **Fuite navigateur** (`App.tsx:155`) → Scopé `userId` | **À créer** (commandes de sa boutique) | **À créer** (toutes) | **À créer** (toutes) |
| Valider / Rejeter boutique, avis, litige, remboursement | Interdit | Interdit | Interdit | **À créer** (avec audit log) | **À créer** (total + RBAC) |
| Opérations financières (FedaPay payouts, commissions) | Interdit | Paiement uniquement | Demande retrait / Solde | Vérification / Validation 1 | Validation finale / Paramètres |
| Gérer rôles Admin / Clés / Paramètres plateforme | Interdit | Interdit | Interdit | Interdit | **À créer** |

### PHASES 2 & 3 — Workflows dégradés & Inventaire des contrôles inactifs/trompeurs
* **`authService.signInWithPhone` (`src/services/marketplaceStorage.ts:56-72`) & `MarketLoginView.tsx:66-70` :** *Factice* — mot de passe validé en UI mais jamais transmis ni vérifié ; ID `usr-${Date.now()}` régénéré à chaque connexion.
* **`authService.signInWithGoogle` (`src/services/marketplaceStorage.ts:74-86`) :** *Factice* — retourne un profil statique codé en dur (`Amina Tossou`, `+229 97 45 21 10`).
* **Mot de passe oublié (`MarketLoginView.tsx:364-378`) :** *Incomplet* — affiche uniquement une notice statique « arrive bientôt ».
* **`handleCompleteOrder` (`src/App.tsx:453-476`) :** *Factice / Non sécurisé* — total calculé côté client, zéro appel FedaPay/webhook, zéro attribution `userId`, **zéro décrémentation de `stockCount`** (`stockCount` reste inchangé même pour `Pièce unique`).
* **`MarketHomeView.tsx:206, 270, 308, 343` :** *Redondant* — les 4 boutons « Tout voir » pointent tous sur `onGoCatalogue()` (`App.tsx:630-634`) sans filtre `nouveautes` ni `meilleures-ventes`.
* **`MarketHeader.tsx:140-183` & `MarketBottomNav.tsx:48-54` :** Bouton Recherche ne focalise pas `#market-search` ; bouton Favoris et bouton Compte déclenchent exactement la même navigation ; sur mobile, « Compte » hors connexion ouvre `/market/login` au lieu d'afficher les favoris locaux sur `/market/account`.
* **`MarketAiView.tsx:427-737` & `marketplaceLogic.ts:375-432` :** Pas d'upload image (fallback générique injecté), pas de champ stock (`1` ou `5` forcé), pas d'édition/suppression après publication.
* **`ProductDetailView.tsx:485-488, 531-553` :** Mentionne « retrait en boutique » inexistant au checkout (`MarketCartView.tsx:454`) ; bloc avis dépourvu de formulaire de dépôt d'avis.
* **`public/sitemap.xml:65-111` & `App.tsx:534-537` :** 8 slugs produits introuvables qui retombent silencieusement sur `products[0]` sans vue 404.

### PHASES 4 à 8 — Cohérence, Modules Commerciaux, Latence & Intégrations
* **Cohérence (`AUDIT-COHERENCE`) :** `checkDeliveryByCity('Cotonou', ...)` (`marketplaceLogic.ts:68`) renvoie `feeFcfa: isFree ? 0 : 0` en contradiction avec `FREE_SHIPPING_THRESHOLD_FCFA = 25000` (`marketplaceLogic.ts:13, 273`) ; bandeau `MarketAccountView.tsx:60` dit « Compte synchronisé · Bénin » alors que tout est local au navigateur ; `README.md` et les 16 documents `docs/` sont absents ; `deployment_guide.md` est obsolète.
* **Modules Commerciaux (`MarketHomeView.tsx:79-80`) :** *Meilleures ventes* et *Nouveautés* sont de simples booléens statiques (`isBestSeller`, `isNewArrival`), sans horodatage `< 14 jours`, sans agrégation des commandes payées/validées, sans sélecteur de période ni Top 50.
* **Latence / Sync :** Absence de skeletons/états de chargement/reconciliation BDD ; contexte IA limité à `.slice(0, 40)` (`server.ts:66`, `api/assistant.ts:95`) sur un catalogue de 32+ pièces.
* **Intégrations :** Gemini `'gemini-4-hydrogen'` actif ; **FedaPay, Auth serveur/Firebase/Google OAuth réel, Email Resend et Upload médias sont non implémentés (0 %)**.

---

## 3. 🗺️ Programme d'Exécution Global Priorisé (P0 → P4)

```text
[P0 - SÉCURITÉ & DONNÉES]  ──►  [P1 - AUTH, RBAC & CHECKOUT FEDAPAY]
                                           │
                                           ▼
[P3 - MODULES COMMERCIAUX & UX] ◄── [P2 - ESPACES VENDEUR & ADMIN]
            │
            ▼
[P4 - SEO, DOCS VIVANTES, TESTS E2E & VERIFICATION BUILD]
```

| Priorité | Lot / Plan détaillé | Prérequis | Livrables principaux |
| :---: | :--- | :--- | :--- |
| **P0–P1** | `PLAN_2026-11-23_01-socle-bdd-auth-rbac-fedapay.md` | Choix BDD & Auth + Consentement UI AI Studio | BDD persistante, Auth réelle (zéro fake login), RBAC serveur, Stock atomique, FedaPay XOF + webhooks HMAC, Upload médias, Resend |
| **P1–P2** | `PLAN_2026-11-23_02-espaces-client-vendeur-admin.md` | Lot 01 (Auth + RBAC + APIs) | Espace Client complet, Espace Vendeur (CRUD articles, stock, commandes, retraits), Panel Admin & Super Admin (modération, litiges, payouts, logs) |
| **P2–P3** | `PLAN_2026-11-23_03-modules-commerciaux-ux-seo-docs.md` | Lots 01 & 02 (Commandes & Dates `publishedAt`) | *Meilleures ventes* (Top 50, périodes, CA/Qté), *Nouveautés (< 14j)*, UX/Boutons réparés, Retrait boutique, Avis vérifiés, 404 & Sitemap |
| **P4** | Intégré dans Lot 03 (`Documentation_Architect`) | Tous lots stabilisés | `README.md`, 16 fichiers `docs/`, `deployment_guide.md` à jour, tests unitaires + API, `compile_applet` + `lint_applet` |

---

## 4. 🛡️ Matrice Globale des Risques & Dépendances Critiques

| Risque / Dépendance | Probabilité | Impact | Mitigation / Garde-fou |
| :--- | :---: | :---: | :--- |
| Absence de BDD externe activée à ce stade | Élevée | Critique | Provisionnement explicite via l'UI AI Studio (`show_aistudio_ui` Cloud SQL ou `set_up_firebase`) uniquement après validation utilisateur. |
| Désynchronisation stock / double achat pièce unique | Élevée | Critique | Transaction SQL atomique (`UPDATE products SET stock_count = stock_count - qty WHERE id = $1 AND stock_count >= qty`) avant validation commande. |
| Validation frauduleuse de paiement côté client | Élevée | Critique | Statut commande initial `pending_payment` ; passage à `paid` exclusivement par webhook `x-fedapay-signature` vérifié ou `Transaction.retrieve()` serveur. |
| Régression du rendu Vitrine / Charte Argile & Moutarde | Faible | Moyen | Aucune altération de `HeroSection`, `VitrineUniversSection`, `ScrollytellingSection` hors liaisons documentaires ; respect strict des tokens existants. |

---

## 5. ✍️ ZONE D'ARBITRAGE & DÉCISION UTILISATEUR (À VALIDER AVANT PHASE 10)

> ⚠️ **Instructions pour l'utilisateur :**  
> Aucune modification de code source (`src/`, `api/`, `server.ts`) ne sera exécutée tant que vous n'aurez pas validé ce plan directeur et tranché les arbitrages ci-dessous.

### Décision Globale :
- [ ] **APPROUVÉ EN L'ÉTAT (Recommandations par défaut appliquées)** — Lancer l'exécution séquentielle P0 → P4 dès l'activation des services requis.
- [ ] **APPROUVÉ AVEC AJUSTEMENTS** — Préciser vos choix ci-dessous.
- [ ] **MODIFICATIONS DU PLAN REQUISES** — Ajuster le périmètre avant toute implémentation.
- [ ] **REJETÉ / ABANDONNÉ**

### Arbitrages Structurants à Trancher :
1. **Socle Base de Données & Authentification :**
   - `[ ]` **Option A (Recommandée) :** Cloud SQL PostgreSQL + Drizzle ORM + Firebase Auth (requêtes analytiques *Meilleures ventes* par période, transactions SQL atomiques de stock, grand livre financier FedaPay).
   - `[ ]` **Option B :** Firebase Firestore + Firebase Auth (NoSQL temps réel).
2. **Intégration Paiement FedaPay :**
   - `[ ]` **Option A (Recommandée) :** Intégration serveur complète FedaPay (`sandbox`/`live` via `.env`), paiement MTN/Moov/Carte + webhooks HMAC + option Paiement à la livraison (COD).
   - `[ ]` **Option B :** Statuts de commande + COD actifs dès maintenant, endpoints FedaPay préparés en attente de clés.
3. **Ouverture des comptes Vendeur :**
   - `[ ]` **Option A (Recommandée) :** Compte Client unique avec formulaire de demande de boutique Vendeur validé par l'Admin (`pending_verification` → `verified`).
   - `[ ]` **Option B :** Auto-activation Vendeur immédiate avec modération des articles avant publication.
4. **Règles « Meilleures ventes » & « Nouveautés » :**
   - *Meilleures ventes par défaut :* `[ ]` Quantité vendue sur 30 jours (avec bascule CA) / `[ ]` Chiffre d'affaires sur 30 jours.
   - *Nouveautés (< 14 jours) :* `[ ]` Strictement date de première publication (`publishedAt >= J-14`) / `[ ]` Inclure aussi les réassorts/modifications majeures.
5. **Livraison Cotonou & Abomey-Calavi :**
   - `[ ]` Gratuite sans minimum (aligner le code et retirer la règle cachée `25 000 F`) / `[ ]` Gratuite dès `25 000 F` (`1 000 F` en dessous).

**Horodatage de validation utilisateur :** `[ En attente ]`
