# Contexte IA & Choix Produit — Goma — Delano Collection

**Dernière mise à jour :** 23/11/2026

---

## Prompts Système

L'assistant IA de Goma (`api/assistant.ts` et `server.ts`, route `POST /api/assistant`) opère sous deux modes explicites contrôlés côté serveur :

1. **Mode Acheteur (`mode: "buyer"`)** :
   - **Rôle** : Conseiller styliste & personnal shopper Goma au Bénin.
   - **Données injectées** : L'intégralité du catalogue disponible transmis dans le contexte (sans troncature `.slice(0, 40)`), filtré sur les articles en stock ou actifs, avec ID exact, titre, catégorie, état (`new`/`frip`), prix en FCFA et boutique.
   - **Contrainte métier** : Recommander uniquement des articles existants en retournant leurs identifiants exacts pour permettre l'ajout au panier en un clic. Budget exprimé en FCFA.

2. **Mode Vendeur (`mode: "seller"`)** :
   - **Rôle** : Rédacteur e-commerce expert mode béninoise & mise en valeur produit.
   - **Contrôle d'accès (RBAC)** : Exige impérativement un jeton Firebase Auth valide (`Authorization: Bearer <idToken>`) appartenant à un utilisateur `vendor`, `admin` ou `super_admin` (`verifySellerOrAdminFromRequest`).
   - **Rôle fonctionnel** : Génère titre accrocheur, description claire, estimation de prix cohérente en FCFA et tags SEO à partir de la description brute ou photo fournie par le vendeur.

---

## Choix IA

- **Modèle utilisé** : `gemini-4-hydrogen` via le SDK officiel `@google/genai` (`^2.4.0`).
- **Règle d'immuabilité modèle** : Le nom de modèle `'gemini-4-hydrogen'` est protégé par le protocole projet (`.agents/PROTOCOLES/P-BLOQUANTS.md §MODEL`) et ne doit jamais être remplacé sans instruction explicite de l'utilisateur.
- **Sécurité** : Exécution strictement côté serveur (`GEMINI_API_KEY` lu via `process.env`, jamais exposé au client sous `VITE_*`).

---

## Choix UX

- **Accès Favoris sans friction** : Un visiteur non connecté peut sauvegarder des favoris localement et consulter son espace `/market/account#account-wishlist-heading` depuis le cœur du header et le bouton `Compte` de la barre mobile, avant d'être invité à se connecter via Google pour synchroniser et passer commande.
- **Distinction claire Neuf vs Friperie** : Un toggle global `Neuf / Frip` et des badges explicites précisent qu'un article de friperie est une pièce unique (`1 seul`, quantité panier bloquée à 1) tandis qu'un article neuf gère un stock multi-unités.
- **Zéro donnée fictive dans les classements** : L'écran *Meilleures ventes* (`/market/meilleures-ventes`) calcule les ventes réelles depuis les commandes payées/confirmées. En l'absence de commandes sur la période, un état vide professionnel sans données simulées s'affiche.
- **Livraison & Retrait transparents** : Forfait `1 000 F` à Cotonou/Calavi sous `25 000 F` (offert dès `25 000 F`), et option **Retrait en boutique (0 F)** dès le panier.

---

## Choix SEO

- **Rendu méta côté serveur (OG Injection)** : Sur Vercel (`api/render.ts`) comme sur Express (`server.ts`), chaque URL produit (`/market/product/:id`) injecte l'image du produit vu à l'écran pour garantir un aperçu riche exact sur WhatsApp, Facebook et X.
- **True 404 sans fallback trompeur** : Un identifiant produit inexistant ne redirige plus silencieusement vers le premier article du catalogue ; l'interface rend une page 404 explicite (*Article introuvable*).
- **Indexation saine** : `public/sitemap.xml` et `/sitemap.xml` reflètent exclusivement les 32 produits et 3 boutiques existants (suppression des anciens slugs morts).

---

## Fonctionnalités Abandonnées

- **Connexion simulée / Profil fictif « Amina Tossou »** :
  - *Raison* : Risque de sécurité majeur et confusion entre état démo et utilisateur réel (`23/11/2026`).
  - *Alternative retenue* : Authentification réelle via Firebase Auth (Google Sign-In) + profil Firestore persisté.
- **Classements « Meilleures ventes » basés sur la propriété statique `sold` ou `rating` ou des chiffres hardcodés** :
  - *Raison* : Non-fiabilité commerciale ; ne reflétait pas la période ni les vraies transactions (`23/11/2026`).
  - *Alternative retenue* : Agrégation réelle à partir de la collection `orders` via `computeBestSellersRanking`.
- **Import ESM direct de `src/utils/ogMeta` non transpilé depuis `/api/render.js` sur Vercel** :
  - *Raison* : Provoquait une erreur fatale `ERR_MODULE_NOT_FOUND` en production Serverless (`23/11/2026`).
  - *Alternative retenue* : Bundle explicite de `api/_ogMeta.mjs` et `api/_shell.html` pendant `vite build` via `esbuildSync` et `includeFiles: "api/_*"`.

---

## Hypothèses de Conception

- La zone de livraison prioritaire reste le Bénin (Cotonou, Abomey-Calavi, Porto-Novo, Ouidah, Parakou) avec facturation exclusivement en FCFA (`XOF`).
- Les vendeurs initiaux utilisent Google Sign-In + dépôt de dossier vendeur avant validation administrateur pour l'accès au studio vendeur complet.
- Pour les petits catalogues (< 200 articles), l'injection complète du catalogue disponible dans le prompt Gemini reste dans la fenêtre de contexte sans RAG vectoriel externe ; au-delà, un pré-filtrage sémantique ou par catégorie sera requis.
