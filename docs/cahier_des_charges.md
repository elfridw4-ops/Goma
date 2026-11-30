# Cahier des Charges — Goma (Delano Collection)

## Invite Initiale
> Référentiel initial consolidé : Marketplace e-commerce béninoise « Goma — Delano Collection » proposant une vitrine éditoriale et une place de marché binaire **Neuf d’atelier / Friperie premier choix** libellée en FCFA, avec 32 références sur 7 gammes (Homme, Femme, Chaussure, Sacs, Bijoux, Enfant, Accessoires), partage social Open Graph fidèle à l'image consultée, expérience mobile fluide et assistant IA vendeur/acheteur.

## Exigences Fonctionnelles
- **Priorité haute** :
  - Catalogue public multi-segments (`Tous`, `Homme`, `Femme`, `Chaussure`, `Sacs`, `Bijoux`, `Enfant`, `Accessoires`) avec bascule `Neuf / Frip`, recherche et tri.
  - Authentification réelle via Firebase Auth + contrôle d'accès par rôles (`visitor`, `buyer`, `vendor`, `admin`, `super_admin`).
  - Panier et tunnel de commande avec décrémentation atomique des stocks en transaction Firestore.
  - Livraison Bénin (`1 000 F` Cotonou/Calavi `< 25 000 F`, offerte `>= 25 000 F`) et Retrait en boutique gratuit (`0 F`).
  - Paiements FedaPay (`mtn_money`, `moov_money`, `card`) avec webhook HMAC-SHA256 et paiement à la remise (`cod`).
  - Espace Client (`/market/account`), Espace Vendeur (`/market/vendor`), Console Admin/Super Admin (`/admin`).
- **Priorité moyenne** :
  - `[Ajout — 23/11/2026]` Classement dynamique **Meilleures ventes** (`/market/meilleures-ventes`) calculé sur les commandes payées/confirmées (9 filtres de périodes, bascule quantité / CA FCFA, Top 50, delta N-1, état vide propre sans fausses données).
  - `[Ajout — 23/11/2026]` Filtrage strict **Nouveautés** basé sur `status === 'published'` et `publishedAt < 14 jours` (indépendant de `updatedAt`).
  - `[Ajout — 23/11/2026]` Écran 404 explicite sur référence produit inexistante et `sitemap.xml` dynamique.
- **Priorité basse** :
  - Installation PWA hors-ligne basique et notification e-mail de confirmation de commande via Resend.

## Exigences Non-Fonctionnelles
- **Performance** : Chargement initial rapide, compression client des photos uploadées (`< 960px`, WebP/JPEG), mise en cache PWA sans bloquer le build.
- **Sécurité** : Zéro secret exposé côté client (`GEMINI_API_KEY`, `FEDAPAY_SECRET_KEY`, `FEDAPAY_WEBHOOK_SECRET`, `RESEND_API_KEY`), règles Firestore validées par ESLint Security Rules, vérification de jetons Firebase ID Token côté endpoints sensibles.
- **Accessibilité** : Contraste Argile/Moutarde conforme WCAG AA, navigation clavier, `aria-label` explicites sur boutons icônes, gestion de `prefers-reduced-motion`.

## Contraintes
- **Techniques** : Modèle IA strictement figé sur `gemini-4-hydrogen` ; compatibilité Vercel Serverless Functions (`/api/*`) + Express local (`server.ts`).
- **Commerciales** : Devise exclusive FCFA (`F`), couverture logistique Bénin, zéro donnée fictive affichée comme métrique réelle.
- **Juridiques** : Conformité Code du Numérique du Bénin (APDP) et OHADA — séparation des données personnelles (`users/{uid}/private/info`) et consentement e-commerce.
