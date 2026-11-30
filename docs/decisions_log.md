# Journal des Décisions Architecturales (ADR) — Goma

---
### ADR-001 — Conservation du modèle IA `gemini-4-hydrogen`
- **Date** : 23/11/2026
- **Statut** : Acceptée
- **Contexte** : L'assistant acheteur et vendeur repose sur l'API Google GenAI dans `/api/assistant.ts` et `server.ts`.
- **Décision** : Conserver impérativement le modèle `gemini-4-hydrogen` sans modification, tout en supprimant le plafond `.slice(0, 40)` qui tronquait le catalogue transmis au contexte IA.
- **Alternatives envisagées** :
  1. Remplacer le modèle IA — Rejetée par contrainte stricte projet (`P-BLOQUANTS.md §MODEL`).
- **Conséquences** :
  - Positives : Recommandations cohérentes sur 100 % des articles publiés en stock.
  - Négatives : Légère hausse de tokens consommés proportionnelle au nombre d'articles actifs.
- **Documents impactés** : `docs/architecture.md`, `docs/ai_context.md`.
---

---
### ADR-002 — Adoption de Firebase Auth + Cloud Firestore comme source de vérité RBAC & Stocks
- **Date** : 23/11/2026
- **Statut** : Acceptée
- **Contexte** : L'application v1 utilisait uniquement `localStorage` et un faux compte simulé sans persistance partagée, ni contrôle d'accès serveur, ni gestion de stock.
- **Décision** : Utiliser Firebase Authentication (Google Sign-In) et Cloud Firestore (avec `firestore.rules` 8 piliers) pour les comptes, profils privés, boutiques, produits, avis, commandes atomiques (`runTransaction`), retraits, favoris et journal d'audit. Seuls le panier navigateur et les favoris hors-connexion restent en `localStorage` avant synchronisation à la connexion.
- **Alternatives envisagées** :
  1. Conserver `localStorage` — Rejetée car impossible de partager les commandes entre acheteur, vendeur et admin.
  2. Base SQL dédiée — Rejetée après validation utilisateur pour Firebase / Firestore déjà provisionné.
- **Conséquences** :
  - Positives : Transactions atomiques anti-survente, RBAC réel, isolation des PII dans `/users/{uid}/private/info`.
  - Négatives : En environnement Starter Tier sans clé de service Admin Firestore, les lectures/écritures Firestore passent par le SDK client authentifié sous contrôle strict des `firestore.rules`, tandis que la vérification des tokens HTTP côté `/api/*` passe par `firebase-admin/auth`.
- **Documents impactés** : `docs/architecture.md`, `docs/local_setup.md`, `docs/provider_audit.md`, `security_spec.md`.
---

---
### ADR-003 — Calcul des Meilleures Ventes uniquement sur commandes réelles et empty state strict
- **Date** : 23/11/2026
- **Statut** : Acceptée
- **Contexte** : Les « Meilleures ventes » étaient auparavant pilotées par un booléen statique `isBestSeller` dans le catalogue de démonstration.
- **Décision** : Implémenter `computeBestSellers` agrégeant uniquement les commandes valides (`paymentStatus` payé ou `cod_confirmed`, hors `cancelled` et `refunded`) sur 9 fenêtres temporelles + plage personnalisée, avec bascule quantité / CA FCFA et écart N-1. Si aucune vente n'existe sur la période, afficher un état vide propre (`0` donnée factice).
- **Alternatives envisagées** :
  1. Injecter des ventes simulées — Rejetée (contraire aux règles de véracité métier et zéro donnée fictive).
- **Conséquences** :
  - Positives : Transparence commerciale exacte et réutilisation de la logique pure testée unitairement.
  - Négatives : Tant qu'un compte visiteur est déconnecté (sans accès global aux commandes privées des clients), la section affiche l'état vide propre.
- **Documents impactés** : `docs/cahier_des_charges.md`, `docs/architecture.md`.
---

---
### ADR-004 — Bundling isolé de `ogMeta` pour le runtime ESM Vercel (`api/_ogMeta.mjs`)
- **Date** : 23/11/2026
- **Statut** : Acceptée
- **Contexte** : Sur Vercel Node ESM, `api/render.ts` échouait avec `ERR_MODULE_NOT_FOUND` en important dynamiquement `src/utils/ogMeta` sans extension `.js`.
- **Décision** : Compiler `src/utils/ogMeta.ts` via `esbuildSync` pendant le hook `closeBundle` de `vite.config.ts` vers `api/_ogMeta.mjs`, inclus dans le package Vercel via `vercel.json`.
- **Alternatives envisagées** :
  1. Dupliquer manuellement la table des produits dans `api/render.ts` — Rejetée car source de désynchronisation.
- **Conséquences** :
  - Positives : Zéro désynchronisation entre le SSR Open Graph Vercel et les 32 produits du catalogue.
  - Négatives : Nécessite de lancer `npm run build` pour régénérer `api/_ogMeta.mjs`.
- **Documents impactés** : `docs/deployment_guide.md`, `docs/seo.md`.
---

---
### ADR-005 — Paiement FedaPay REST v1 avec Webhook HMAC et mode dégradé contrôlé
- **Date** : 23/11/2026
- **Statut** : Acceptée
- **Contexte** : Les paiements MTN Money, Moov Money et Carte étaient uniquement déclaratifs.
- **Décision** : Ajouter les endpoints serveur authentifiés `/api/fedapay/checkout`, `/api/orders/verify` et le webhook signé HMAC-SHA256 `/api/webhooks/fedapay` (monté avant `express.json()` via `express.raw` dans `server.ts`). En l'absence de `FEDAPAY_SECRET_KEY`, l'endpoint retourne proprement `mode: 'preview_pending'` sans casser le flux de commande atomique.
- **Alternatives envisagées** :
  1. Appeler FedaPay directement depuis le navigateur — Rejetée car exposerait la clé secrète FedaPay.
- **Conséquences** :
  - Positives : Sécurité bancaire préservée et activation immédiate par simple ajout des clés dans l'environnement.
  - Négatives : Tant que `FEDAPAY_SECRET_KEY` est vide, les commandes en ligne restent en `paymentStatus: 'pending'`.
- **Documents impactés** : `docs/environment_variables.md`, `docs/provider_audit.md`, `docs/legal_compliance.md`.
---
