# 📋 Plan Fonctionnel & UI Lot 02 (P1–P2) : Espaces Client, Vendeur & Panel Admin / Super Admin

> **Fichier :** `plans/PLAN_2026-11-23_02-espaces-client-vendeur-admin.md`  
> **Date de génération :** 2026-11-23T17:30:00+01:00  
> **Statut :** `[x] EN ATTENTE D'ARBITRAGE UTILISATEUR` / `[ ] APPROUVÉ` / `[ ] MODIFICATIONS SOUHAITÉES`  
> **Dépend de :** Lot 01 (`PLAN_2026-11-23_01-socle-bdd-auth-rbac-fedapay.md`)

---

## 1. 🎯 Contexte & Objectif

- **Objectif :** Concevoir et déployer les trois espaces distincts par profil afin d'éliminer la confusion actuelle entre compte acheteur et publication vendeur, tout en dotant les exploitants non-développeurs de Goma — Delano Collection d'un back-office complet, sûr et lisible.
- **Agents mobilisés :** `PANEL_ADMIN/Agents-conception-panel-admin-client.md`, `PANEL_ADMIN/Agents-audit-panel-admin.md`, `CODE/AGENT-PAGES.md`, `CODE/AGENT-FORMS.md`, `SECURITY/AUDIT-SECURITE.md §FRONTEND`.

---

## 2. 🔍 Diagnostic & Preuves (Evidence-First)

- `src/components/market/MarketAccountView.tsx:51-270` : L'espace compte mélange raccourcis vendeur, favoris et commandes globales sans gestion de profil, sans suivi d'état de commande, et sans séparation acheteur/vendeur.
- `src/App.tsx:776-790` : `/market/assistant?tab=seller` est ouvert aux utilisateurs non connectés et non vérifiés comme vendeurs.
- `src/components/market/MarketAiView.tsx:427-737` : Aucune possibilité pour un vendeur de voir ses annonces publiées, les modifier, ajuster leur stock, changer leurs photos ou traiter les commandes reçues.
- `src/types/marketplace.ts:1-9` : Aucune route d'administration ou de modération n'existe.

---

## 3. 🛠️ Plan d'Action Détaillé : Architecture des 3 Espaces

### Étape 1 : Espace Client / Acheteur (`/market/account`)
- **Onglets structurés :**
  1. **Mon Profil & Adresses :** Modification du nom complet, téléphone Bénin, adresse favorite à Cotonou/Calavi/Porto-Novo/Parakou ; suppression/anonymisation conforme APDP Bénin (Loi 2017-20).
  2. **Mes Commandes :** Liste strictement filtrée sur `buyerUid === req.user.uid` avec timeline de statuts réels (`En attente paiement` → `Confirmée` → `En préparation` → `En livraison` → `Livrée` / `Annulée`), détail des articles, bouton « Réessayer paiement FedaPay » si `pending_payment`, bouton « Annuler » si non expédiée, bouton « Signaler un problème / Litige », et bouton « Laisser un avis » sur les articles livrés.
  3. **Mes Favoris synchronisés :** Accessible localement même hors ligne/déconnecté sans renvoi forcé au login (`MarketBottomNav`), avec invite de synchronisation unifiée.
  4. **Devenir Vendeur :** Formulaire de candidature (nom de boutique, ville, spécialité, description, téléphone Mobile Money) passant le statut boutique à `pending_verification`.

### Étape 2 : Espace Vendeur (`/market/vendor` — Protégé `role in ['seller','admin','super_admin']`)
- **Tableau de bord Boutique :** KPI réels calculés depuis PostgreSQL (CA net FCFA, commandes à préparer, stock faible / épuisé, solde disponible pour versement). États vides propres si 0 vente.
- **Mes Produits (CRUD complet) :**
  - Création avec **upload multi-photos réel** (1 à 5 images), champ **stock explicite** (bloqué à `1` si `Pièce unique`), tailles, matière, prix FCFA, et assistant rédaction IA `'gemini-4-hydrogen'`.
  - Édition, mise en pause (`archived`), réactivation et suppression (avec confirmation) exclusivement sur les produits de sa boutique (`shop.ownerUid === req.user.uid`).
- **Commandes Boutique :** Vue des `order_items` appartenant à la boutique, action « Marquer en préparation » puis « Marquer expédié » (notifie l'acheteur par email Resend).
- **Finances & Retraits :** Historique des ventes nettes de commission et demande de reversement Mobile Money / FedaPay Payouts (`POST /api/vendor/payouts`).

### Étape 3 : Panel Admin & Super Admin (`/admin` — Double vérification client + `requireRole('admin', 'super_admin')`)
- *Conception selon `Agents-conception-panel-admin-client.md` (français clair, KPI actionnables, filtres de recherche, tableaux alignés `tabular-nums`, confirmations sur actions destructives) :*
- **Vue d'ensemble Exécutive :** Commandes du jour, volume d'affaires XOF, boutiques en attente de validation, articles signalés/en attente, litiges ouverts.
- **Modération Catalogue & Boutiques :**
  - Approuver / Rejeter / Suspendre une boutique vendeur (avec motif obligatoire envoyé par email).
  - Approuver / Archiver / Retirer un article, éditer les statuts éditoriaux ou corriger une fiche non conforme.
  - Modérer les avis clients (`published` ↔ `hidden`).
- **Gestion Commandes & Litiges :**
  - Vue transversale filtrable par statut, ville, méthode de paiement (FedaPay vs COD).
  - Transition manuelle encadrée des statuts (ex. confirmation encaissement COD, résolution litige, remboursement).
- **Finances & Versements Vendeurs :** Validation des demandes de retrait vendeur (`requested` → `approved` → `sent` via FedaPay Payout) avec traçabilité complète dans `audit_logs`.
- **Gestion Utilisateurs & Rôles (Super Admin uniquement) :** Attribution/révocation des rôles (`buyer`, `seller`, `admin`), suspension de compte, consultation des `audit_logs`.

### Étape 4 : Isolation RBAC & Navigation Conditionnelle
- Le menu Compte / Header affiche les liens `Espace Vendeur` et `Administration` uniquement lorsque `session.role` l'autorise, tandis que toutes les routes `/api/vendor/*` et `/api/admin/*` bloquent strictement côté serveur (`401`/`403`).

---

## 4. 🛡️ Matrice des Risques, Tests & Rollback

| Risque potentiel | Probabilité | Impact | Stratégie d'atténuation / Rollback |
| :--- | :---: | :---: | :--- |
| Escalade de privilèges via modification du rôle dans le state client | Moyen | Critique | Rôle lu exclusivement depuis PostgreSQL (`users.role`) côté serveur à chaque requête API ; jamais lu depuis le payload client. |
| Suppression accidentelle d'un produit déjà présent dans des commandes | Élevé | Élevé | Interdire `DELETE` physique si lié à `order_items` : utiliser un soft-archive (`status = 'archived'`) pour préserver l'historique des reçus. |
| Surcharge visuelle du back-office sur mobile | Moyen | Moyen | Sidebar rétractable sur desktop (`240px`) et tiroir/onglets simples sur mobile, en conservant strictement la charte Argile & Moutarde. |

- **Vérifications Lot 02 :**
  1. Parcours complet Acheteur (favoris → checkout → suivi commande → avis).
  2. Parcours Vendeur (demande boutique → upload photo + stock → modification → expédition).
  3. Parcours Admin (approbation boutique → modération produit → validation versement → log d'audit).
