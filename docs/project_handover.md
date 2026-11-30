# Transfert de Projet — Goma — Delano Collection

**Dernière mise à jour :** 23/11/2026

---

## Résumé Exécutif

**Goma — Delano Collection** est une marketplace de mode (pièces neuves d'atelier et friperie 1er choix) conçue pour le Bénin, adossée à une vitrine éditoriale, un conseiller style IA Gemini et une architecture React 19 + Express + Firebase (Auth & Firestore) déployable sur Vercel ou Node.js. L'application gère 5 rôles (`visitor`, `buyer`, `vendor`, `admin`, `super_admin`), la persistance Firestore sécurisée par règles strictes, le paiement FedaPay Mobile Money / paiement à la livraison et le partage social Open Graph dynamique. Le noyau applicatif, les règles Firestore déployées, les tests unitaires et la build de production sont opérationnels ; la mise en production commerciale finale requiert uniquement la saisie des clés live FedaPay/Resend dans les secrets serveur.

---

## Fonctionnalités Principales (Production-Ready)

- **Vitrine & Hub Marketplace** (`/`, `/market`, `/market/catalogue`) : Navigation fluide, bascule Neuf/Frip, recherche instantanée (`#market-search`), 32 produits initiaux avec visuels distincts.
- **Fiches Produit & Partage Social OG** (`/market/product/:id`) : Carrousel multi-images, avis clients, bouton partage avec OG dynamique par produit, page 404 dédiée pour les liens invalides.
- **Classement Meilleures Ventes Réel** (`/market/meilleures-ventes`) : Agrégation directe sur `orders` avec 9 fenêtres temporelles, bascule Quantité / Chiffre d'affaires FCFA, Top 50, delta N-1 et état vide strict sans fausse donnée.
- **Panier & Checkout Atomique** (`/market/cart`) : Calcul livraison Bénin (`1 000 F` ou gratuit dès `25 000 F`), Retrait en boutique (`0 F`), décrémentation de stock transactionnelle Firestore (`runTransaction`), hook FedaPay et email Resend.
- **Authentification & RBAC 5 Niveaux** (`visitor`, `buyer`, `vendor`, `admin`, `super_admin`) : Google Sign-In Firebase, règles `firestore.rules` déployées et vérifiées, journalisation `audit_logs`.
- **Espaces Client, Vendeur & Admin** (`/market/account`, `/market/vendor`, `/admin`) : Favoris invité/connecté, suivi/annulation/litige commande, gestion catalogue/stock/retraits vendeur, console de modération et synchronisation catalogue initial côté admin.
- **Conseiller IA & Studio Vendeur IA** (`/market/assistant`) : Chat acheteur sur stock complet + aide rédactionnelle vendeur protégée par token Firebase.

---

## Fonctionnalités Secondaires

- **PWA Installable** : Service worker Workbox (`vite-plugin-pwa`), `site.webmanifest`, icônes multi-tailles.
- **Upload d'Images Authentifié** (`/api/uploads/product-image`) : Réservé aux rôles `vendor`/`admin`/`super_admin`, validation MIME/taille et compression JPEG/WebP côté client si besoin.
- **Newsletter & Préférences APDP** : Gestion du consentement et suppression/anonymisation dans l'onglet Profil.

---

## Fonctionnalités Incomplètes

- **Upload persistant Cloud Storage en environnement Serverless** : L'endpoint `/api/uploads/product-image` écrit localement sur disque en dev Express ou renvoie une DataURL compressée (`90 %`) sans bucket objet persistant dédié sur Vercel Serverless (impact : pièces uploadées sur Vercel stateless utilisent le stockage optimisé ou nécessiteront Firebase Storage / R2 à grande échelle).
- **Vérification du webhook FedaPay en environnement Live Bénin** : Implémentée (`/api/webhooks/fedapay`, HMAC-SHA256) et prête pour clé live, non testée sur transaction bancaire réelle tant que `FEDAPAY_SECRET_KEY` live n'est pas renseignée.

---

## Intégrations & APIs

| Service | Usage | Documentation | Clé requise ? |
|---|---|---|---|
| **Firebase Auth & Firestore** | Authentification Google, base documentaire temps réel et transactions stock | `firebase-applet-config.json`, `firestore.rules` | Oui (config client publique + règles IAM/Project) |
| **Google Gemini (`@google/genai`)** | Conseiller style acheteur et assistant rédaction vendeur (`gemini-4-hydrogen`) | `api/assistant.ts`, `server.ts` | Oui (`GEMINI_API_KEY` serveur) |
| **FedaPay REST v1** | Encaissement MTN Mobile Money, Moov Money, Carte bancaire en XOF + Webhooks | `api/fedapay/checkout.ts`, `api/webhooks/fedapay.ts` | Optionnelle en prévisualisation (`FEDAPAY_SECRET_KEY`, `FEDAPAY_WEBHOOK_SECRET`) |
| **Resend** | E-mails transactionnels de confirmation de commande | `api/notifications/order-confirmation.ts` | Optionnelle (`RESEND_API_KEY`) |

---

## Dépendances Critiques

| Dépendance | Version | Risque si mise à jour | Alternative |
|---|---|---|---|
| `react` / `react-dom` | `^19.0.1` | Moyen (compatibilité bibliothèques tierces) | Standard React |
| `firebase` | `^13.4.0` | Moyen (API modulaire Firestore / Named DB) | SDK REST / Supabase |
| `firebase-admin` | `^14.5.1` | Moyen (vérification JWT côté API routes) | Vérification JWKS manuelle `jose` |
| `@google/genai` | `^2.4.0` | Élevé si rupture signature `ai.models.generateContent` | API REST Gemini directe |
| `vite-plugin-pwa` | `^2.0.0` | Faible (surveiller limite Workbox 5 MiB) | Service worker manuel |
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
2. **Ne jamais exposer `GEMINI_API_KEY` ou `FEDAPAY_SECRET_KEY` avec le préfixe `VITE_`** : toute variable préfixée `VITE_` est injectée en clair dans le bundle navigateur.
3. **Amorçage Super Admin** : Le compte `gil412615@gmail.com` dispose du rôle `super_admin` dans `firestore.rules` et peut initialiser/synchroniser le catalogue initial dans Firestore via l'onglet Admin (`/admin`) dès la première connexion.
4. **Ne pas toucher au modèle `'gemini-4-hydrogen'`** : verrouillé par les règles projet.
