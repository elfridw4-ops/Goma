# Transfert de Projet — Goma — Delano Collection

**Dernière mise à jour :** 02/12/2026

---

## Résumé Exécutif

**Goma — Delano Collection** est une marketplace de mode (pièces neuves d'atelier et friperie 1er choix) conçue pour le Bénin, adossée à une vitrine éditoriale (`/`), une PWA complète avec persistance hors-ligne (`persistentLocalCache` + Workbox) et une architecture React 19 + Express + Firebase (Auth & Firestore) déployable sur Vercel ou Node.js. L'application gère 5 rôles (`visitor`, `buyer`, `vendor`, `admin`, `super_admin`), la persistance Firestore sécurisée par règles strictes, le paiement FedaPay Mobile Money / paiement à la livraison, un nuancier produit multicolore à 23 teintes avec détection pixel `<canvas>` à l'import photo, et le partage social Open Graph dynamique.

---

## Fonctionnalités Principales (Production-Ready)

- **Vitrine & Hub Marketplace** (`/`, `/market`, `/market/catalogue`, `/market/shop/:shopId`) : sections vitrine (`#univers`, `#parcours`, `#boutiques`), bascule Neuf/Frip, recherche instantanée (`#market-search`), 32 produits initiaux avec visuels WebP optimisés (`400/800/1200px` + LQIP + skeleton shimmer), nuancier produit multicolore 23 teintes et filtre de proximité géographique Haversine par quartier/GPS Bénin.
- **Fiches Produit & Partage Social OG** (`/market/product/:id`) : carrousel multi-images, pastille couleur, panneau de partage natif (`ProductSharePanel`), avis clients, alerte de réapprovisionnement et page 404 dédiée pour les liens invalides.
- **Classement Meilleures Ventes Réel** (`/market/meilleures-ventes`) : agrégation directe sur `orders` avec 9 fenêtres temporelles, bascule Quantité / Chiffre d'affaires FCFA, Top 50, delta N-1 et état vide strict sans fausse donnée.
- **Panier & Checkout Atomique** (`/market/cart`) : calcul livraison Bénin (`1 000 F` ou gratuit dès `25 000 F`), Retrait en boutique (`0 F`), QR code retrait, décrémentation de stock transactionnelle Firestore (`runTransaction`), hook FedaPay et e-mail Resend.
- **Authentification, Mon Dressing & RBAC 5 Niveaux** (`visitor`, `buyer`, `vendor`, `admin`, `super_admin`) : Google Sign-In Firebase, règles `firestore.rules` déployées et vérifiées, journalisation `audit_logs`.
- **Espaces Client, Vendeur & Admin** (`/market/account`, `/market/vendor`, `/admin`) : Mon Dressing (favoris invité/connecté, tailles préférées, alertes réappro, récemment vus), suivi/annulation/litige commande, gestion catalogue/stock/upload WebP + détection couleur photo/retraits vendeur, console de modération et synchronisation catalogue initial côté admin.

---

## Fonctionnalités Secondaires & Retraits V1

- **PWA Installable & Accès Hors-Ligne Complet** : Service Worker Workbox (`vite-plugin-pwa`, précache `<= 6 MiB`, cache images `StaleWhileRevalidate` 300 entrées / 30j), `site.webmanifest`, icônes multi-tailles, `persistentLocalCache` Firestore et indicateur réseau (`OfflineIndicator`, `PWABanner`, `PWAInstallButton`).
- **Upload d'Images Authentifié** (`/api/uploads/product-image`) : réservé aux rôles `vendor`/`admin`/`super_admin`, compression WebP stricte client (`<= 110 Ko`), génération LQIP 20px, suggestion automatique de couleur dominante via `colorDetection.ts` et stockage `/uploads/products/`.
- **Newsletter & Préférences APDP** : gestion du consentement et suppression/anonymisation dans l'onglet Profil.
- **Assistant IA retiré en V1** : `/market/assistant` redirige vers `/market` et `POST /api/assistant` retourne HTTP `410` (recentrage V1).

---

## Fonctionnalités Incomplètes

- **Upload persistant Cloud Storage en environnement Serverless** : L'endpoint `/api/uploads/product-image` écrit localement sur disque en dev Express (`/uploads/products/`) ou renvoie une DataURL compressée WebP (`<= 110 Ko`) sans bucket objet persistant dédié sur Vercel Serverless.
- **Vérification du webhook FedaPay en environnement Live Bénin** : Implémentée (`/api/webhooks/fedapay`, HMAC-SHA256) et prête pour clé live, non testée sur transaction bancaire réelle tant que `FEDAPAY_SECRET_KEY` live n'est pas renseignée.

---

## Intégrations & APIs

| Service | Usage | Documentation | Clé requise ? |
|---|---|---|---|
| **Firebase Auth & Firestore** | Authentification Google, base documentaire temps réel + `persistentLocalCache`, transactions stock | `firebase-applet-config.json`, `firestore.rules` | Oui (config client publique + règles IAM/Project) |
| **FedaPay REST v1** | Encaissement MTN Mobile Money, Moov Money, Carte bancaire en XOF + Webhooks | `api/fedapay/checkout.ts`, `api/webhooks/fedapay.ts` | Optionnelle en prévisualisation (`FEDAPAY_SECRET_KEY`, `FEDAPAY_WEBHOOK_SECRET`) |
| **Resend** | E-mails transactionnels de confirmation de commande | `api/notifications/order-confirmation.ts` | Optionnelle (`RESEND_API_KEY`) |

---

## Dépendances Critiques

| Dépendance | Version | Risque si mise à jour | Alternative |
|---|---|---|---|
| `react` / `react-dom` | `^19.0.1` | Moyen (compatibilité bibliothèques tierces) | Standard React |
| `firebase` | `^13.4.0` | Moyen (API modulaire Firestore / Named DB) | SDK REST / Supabase |
| `firebase-admin` | `^14.5.1` | Moyen (vérification JWT côté API routes) | Vérification JWKS manuelle `jose` |
| `vite-plugin-pwa` | `^2.0.0` | Faible (surveiller limite Workbox 6 MiB) | Service worker manuel |
| `express` | `^4.21.2` | Faible (serveur unifié local + SSR dev) | Fastify / Hono |

---

## Services Externes Utilisés

| Service | Rôle | Coût | Compte associé |
|---|---|---|---|
| **Google Cloud / Firebase** | Auth, Firestore (`ai-studio-orionimmersivede-9df959eb-318d-452a-9018-a552676a1729`) | Free / Spark / Blaze selon trafic | Projet `gen-lang-client-0415070795` |
| **Vercel** | Hébergement front statique + fonction SSR `api/render.ts` | Hobby / Pro | Team `elfridw4-ops-projects` |
| **FedaPay** | Passerelle paiement Mobile Money Bénin (XOF) | Commission par transaction | Compte marchand Goma (⚠️ À connecter en Live) |
| **Resend** | Envoi d'e-mails transactionnels | Free tier / Pay-as-you-go | Domaine expéditeur `commandes@goma.bj` (⚠️ DNS à vérifier) |

---

## Points d'Attention

1. **Base Firestore nommée obligatoire** : Le client utilise `getFirestore(app, firebaseConfig.firestoreDatabaseId)` pointant sur `ai-studio-orionimmersivede-9df959eb-318d-452a-9018-a552676a1729` (ne pas réinitialiser vers `(default)`).
2. **Ne jamais exposer `FEDAPAY_SECRET_KEY` ou `RESEND_API_KEY` avec le préfixe `VITE_`** : toute variable préfixée `VITE_` est injectée en clair dans le bundle navigateur.
3. **Amorçage Super Admin** : Le compte `gil412615@gmail.com` dispose du rôle `super_admin` dans `firestore.rules` et peut initialiser/synchroniser le catalogue initial dans Firestore via l'onglet Admin (`/admin`) dès la première connexion.
4. **Découplage Charte vs Produits** : La charte *Argile & Moutarde* régit uniquement l'UI ; la validation `firestore.rules` + `firebase-blueprint.json` accepte les **23 couleurs produits** (incluant `Multicolore`).
