# Conformité Juridique — Goma — Delano Collection

**Dernière mise à jour :** 23/11/2026

---

## Périmètre Géographique

| Pays ciblé | Réglementation applicable |
|---|---|
| **République du Bénin** (Cotonou, Abomey-Calavi, Porto-Novo, Ouidah, Parakou) | Code du Numérique du Bénin (Loi n°2017-20 portant Code du Numérique), Autorité de Protection des Données Personnelles (APDP Bénin) |
| **Espace UEMOA / OHADA** | Actes uniformes OHADA sur le droit commercial général et la preuve électronique |

---

## Données

| Type de donnée | Collectée ? | Stockée ? | Où ? | Durée de rétention |
|---|---|---|---|---|
| **Identité & e-mail utilisateur** | ✅ Oui (via Google Sign-In) | ✅ Oui | Firebase Auth + Firestore (`users`) | Durée active du compte ou jusqu'à demande de suppression dans *Mon Profil* |
| **Téléphone & adresse livraison Bénin** | ✅ Oui (au panier / profil) | ✅ Oui | Firestore (`orders`, `users`) | Conservé pour suivi commande, SAV et obligations comptables |
| **Données de commande & paiement (statut/réf)** | ✅ Oui | ✅ Oui | Firestore (`orders`, `payouts`) | Archive comptable légale ; aucune donnée brute de carte bancaire ou PIN Mobile Money stockée chez Goma |
| **Favoris visiteur non connecté** | ✅ Oui | ✅ Oui (local navigateur uniquement) | `localStorage` | Contrôlé par le visiteur ; synchronisable lors de la connexion |
| **Historique de chat IA** | ✅ Oui (en session) | ⚠️ Éphémère en session + requête API | Navigateur + API `/api/assistant` | Non archivé nominativement en base par défaut |
| **Logs d'audit sécurité / modération** | ✅ Oui | ✅ Oui | Firestore (`audit_logs`) | Conservé de manière immuable (`read/create` admin/actor uniquement, `update/delete: false`) |

---

## Authentification & Autorisations

- **Mécanisme d'authentification** : Firebase Authentication (Google Sign-In OAuth côté client, validation de jetons JWT côté API routes via `firebase-admin` / vérification projet).
- **Niveaux d'accès (RBAC 5 profils)** :
  1. `visitor` : Lecture vitrine, catalogue public, panier local, favoris locaux, conseiller IA acheteur.
  2. `buyer` : Lecture/création de ses propres commandes, annulation avant expédition, ouverture de litige après livraison, modification/anonymisation de son profil APDP, dépôt de dossier vendeur.
  3. `vendor` : Création/édition/archivage de ses produits uniquement, upload média authentifié, lecture et transition fulfillment (`confirmed` → `shipped` → `delivered`) de ses commandes, demande de retrait vers numéro Mobile Money.
  4. `admin` : Validation/suspension des boutiques, modération des produits et avis, résolution des litiges, traitement des retraits, accès lecture aux `audit_logs`.
  5. `super_admin` : Prérogatives admin complètes + gestion des rôles utilisateurs (`buyer` / `vendor` / `admin`) avec protection contre la rétrogradation d'un `super_admin` ou de son propre compte admin.

---

## APIs Tierces

| API | Données transmises | Conditions d'utilisation | Conformité vérifiée ? |
|---|---|---|---|
| **Firebase (Google LLC)** | UID, e-mail, nom, profils, catalogue, commandes | Google Cloud / Firebase DPA | ✅ Configuré (`firestore.rules` strictes) |
| **Google Gemini API** | Question styliste utilisateur + catalogue public (sans PII client) | Google AI Terms | ✅ Aucun PII transmis dans les prompts catalogue |
| **FedaPay** | Montant XOF, référence commande, nom/e-mail/téléphone livraison | CGU FedaPay Bénin | 🔄 Prêt techniquement ; validation finale au passage clé Live |
| **Resend** | E-mail client, numéro commande, récapitulatif | Resend Privacy Policy | 🔄 Optionnel, déclenché uniquement si `RESEND_API_KEY` configuré |

---

## Documents Juridiques Nécessaires

| Document | Statut | Dernière mise à jour |
|---|---|---|
| Mentions légales | 🔄 À publier en page dédiée (coordonnées RCCM / IFU réelles de Delano Collection requises) | 23/11/2026 |
| Politique de confidentialité (APDP Bénin) | 🔄 Droits & consentement APDP intégrés dans l'onglet Profil ; texte complet page dédiée à finaliser avec données RCCM/DPO | 23/11/2026 |
| CGU / CGV Marketplace Bénin | 🔄 Règles livraison/retrait/retour/friperie documentées dans le tunnel ; page légale complète à publier avant lancement commercial | 23/11/2026 |

---

## Conformité Réglementaire

| Réglementation | Applicable ? | Conforme ? | Détails |
|---|---|---|---|
| **Code du Numérique du Bénin (Loi n°2017-20)** | ✅ Oui | 🔄 Partiel | Consentement APDP et option d'anonymisation/suppression profil implémentés côté client (`MarketAccountView`) ; formalités déclaratives APDP + mentions RCCM/IFU à compléter par le porteur de projet. |
| **Loi n°2017-20 (Livre V/VI — Protection des données & Commerce électronique)** | ✅ Oui | ✅ Technique / 🔄 Juridique | Prix affichés TTC en FCFA, frais de livraison explicites avant confirmation, piste d'audit immuable ; CGV publiques complètes à finaliser avant ouverture publique. |
| **OHADA** | ✅ Oui | ✅ Technique | Traçabilité des commandes, états et preuves de transaction horodatées. |
| **RGPD (si utilisateurs UE)** | ⚠️ Conditionnel | 🔄 Partiel | Application ciblée Bénin ; si ouverture internationale UE, bannière cookies analytiques (si ajoutés) requise. |

---

## Historique des Audits Juridiques

| Date | Périmètre | Résultat | Actions correctives |
|---|---|---|---|
| 23/11/2026 | Audit RBAC, Firestore Security Rules & données personnelles | ✅ Conforme techniquement (piste d'audit + isolement PII commandes/profils) | Ajouter mentions légales complètes (IFU/RCCM) et valider contrat marchand FedaPay avant passage Live. |
