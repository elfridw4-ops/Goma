# Goma — Delano Collection

## Présentation du Projet
- **Nom** : Goma — Delano Collection
- **Objectif** : Marketplace béninoise combinant prêt-à-porter neuf d’atelier et friperie premier choix en FCFA, avec paiements locaux (MTN Money, Moov Money, Carte via FedaPay ou à la livraison), gestion des stocks en temps réel, espaces Client / Vendeur / Administration et conseiller style IA.
- **Utilisateurs cibles** : Visiteurs anonymes, acheteurs béninois (Cotonou, Abomey-Calavi, Porto-Novo, Ouidah, Parakou), boutiques et friperies partenaires vérifiées, administrateurs et super-administrateur.
- **Fonctionnalités principales** :
  - Vitrine éditoriale `/` et accueil marketplace `/market`
  - Catalogue filtrable par état (`Neuf` / `Frip`), segment (7 catégories), nouveautés (`< 14j`), boutique et recherche
  - Classement temps réel des Meilleures ventes `/market/meilleures-ventes` basé sur les commandes valides
  - Fiche produit avec stock atomique, calculateur livraison/retrait gratuit, avis vérifiés et aperçu Open Graph dynamique
  - Panier et checkout avec transaction atomique Firestore, FedaPay REST v1 et e-mails Resend
  - Espaces protégés RBAC (`/market/account`, `/market/vendor`, `/admin`)

## Architecture
- **Description** : Architecture hybride React 19 + Vite SPA servie avec SSR Open Graph via `api/render.ts` / `server.ts`, persistance cloud temps réel sur Firebase Authentication & Firestore, et endpoints serverless Node.js pour IA Gemini, upload d'images, FedaPay et notifications.
- **Technologies** :
  - Interface : React 19, TypeScript, Tailwind CSS v4, Lucide Icons, Motion, Vite PWA
  - Serveur / API : Express (`server.ts`), Vercel Serverless Functions (`api/*.ts`), `firebase-admin`
  - Base de données & Auth : Cloud Firestore (base nommée) + Firebase Auth (Google) + `firestore.rules`
  - Hébergement : Vercel + Firebase

## Décisions Techniques
Voir la source unique de vérité : `docs/decisions_log.md`.

## Historique des Modifications

| Date | Version | Description | Impact | Documents mis à jour |
|---|---|---|---|---|
| 2026-11-22 | v1.0 | Création initiale de la vitrine et marketplace Goma (32 articles, assistant IA Gemini, PWA, Open Graph SSR Vercel) | Front SPA complet avec persistance locale temporaire (`localStorage`) | `deployment_guide.md` |
| 2026-11-23 | v2.0 | Audit exhaustif et refonte P0–P4 : migration Firebase Auth + Firestore (RBAC 5 rôles, `firestore.rules`, transaction atomique stock/commande), FedaPay Checkout + Webhook HMAC, Resend, upload images authentifié, Meilleures ventes dynamiques, Nouveautés strictes `< 14j`, Retrait boutique 0 F, 404 produit réel, correction `sitemap.xml` et navigation (Loupe, Cœur, Tout voir, BottomNav mobile). | Remplacement complet de la fausse persistance locale ; mise en conformité sécurité et parcours métiers complets | Ensemble du système documentaire (`README.md`, `docs/*`, `security_spec.md`, `RAPPORT_AGENTS.md`) |
