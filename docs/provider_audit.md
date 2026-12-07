# Audit des Providers — Goma — Delano Collection

**Dernière mise à jour :** 23/11/2026

---

## Architecture des Providers

```text
Navigateur Client (React 19 SPA / PWA)
  ├──► Firebase Auth (Google Sign-In OAuth)
  ├──► Cloud Firestore (Base nommée ai-studio-orionimmersivede-9df959eb-318d-452a-9018-a552676a1729)
  └──► Vercel / Express Server (server.ts & api/*.ts)
         ├──► Google Gemini API (@google/genai · modèle gemini-4-hydrogen)
         ├──► FedaPay REST v1 API (Encaissement XOF MTN/Moov/Carte + Webhooks HMAC)
         └──► Resend API (E-mails transactionnels optionnels)
```

---

## Registre des Providers

| Provider | Rôle | Plan | Coût | Limites (rate limiting, quotas) |
|---|---|---|---|---|
| **Vercel** | Hébergement front statique + fonction SSR OG `api/render.ts` + routes `/api/*` | Hobby / Pro | Gratuit (Hobby) ou $20/mois | Taille bundle Serverless & timeout exécution (10s Hobby) ; stockage disque éphémère hors `/tmp` |
| **Firebase (Auth & Firestore)** | Authentification Google, base NoSQL temps réel, règles sécurité serveur | Spark / Blaze | Gratuit jusqu'aux seuils Spark | 50k lectures/jour & 20k écritures/jour (Spark) |
| **Google Gemini (`@google/genai`)** | Conseiller style acheteur et générateur d'annonces vendeur | Free / Pay-as-you-go AI Studio | Variable selon tokens | Quotas RPM/TPM selon palier clé `GEMINI_API_KEY` |
| **FedaPay** | Passerelle Mobile Money & Carte Bénin (FCFA) | Compte Marchand | Commission % par transaction | Nécessite validation KYC marchand pour passage `sandbox` → `live` |
| **Resend** | Envoi d'e-mails transactionnels de commande | Free / Pro | Gratuit jusqu'à 3 000 e-mails/mois | Nécessite vérification DNS (SPF/DKIM) du domaine `goma.bj` |

---

## Historique des Audits

### 23/11/2026 — Vercel Serverless (`api/render.ts`)
- **Bugs rencontrés** : Erreur fatale `ERR_MODULE_NOT_FOUND: Cannot find module '/var/task/src/utils/ogMeta'` empêchant le rendu SSR `/` et des aperçus Open Graph en production.
- **Corrections appliquées** : Compilation dédiée de `api/_ogMeta.mjs` et copie de `api/_shell.html` durant `vite build` (`vite.config.ts`) + inclusion explicite `"includeFiles": "api/_*"` dans `vercel.json`.
- **Décisions prises** : Voir `docs/decisions_log.md` et `docs/architecture.md`.

### 23/11/2026 — Firebase Auth & Cloud Firestore
- **Bugs rencontrés** : Absence initiale d'authentification réelle (connexion simulée) et absence de base de données sécurisée persistante.
- **Corrections appliquées** : Provisionnement du projet `gen-lang-client-0415070795` (base nommée `ai-studio-orionimmersivede-9df959eb-318d-452a-9018-a552676a1729`), déploiement des règles `firestore.rules` (8 piliers RBAC) et transactions stock atomiques `runTransaction`.

### 23/11/2026 — FedaPay
- **Bugs rencontrés** : Flux paiement inexistant lors de l'audit initial.
- **Corrections appliquées** : Implémentation des routes `/api/fedapay/checkout`, `/api/orders/verify` et `/api/webhooks/fedapay` (signature HMAC-SHA256) avec repli propre `preview_pending` si clé absente.

---

## Matrice de Risque

| Provider | Risque si indisponible | Alternative identifiée | Temps de migration estimé |
|---|---|---|---|
| **Vercel** | Site et API SSR inaccessibles | Render / Railway / Fly.io exécutant directement `npm start` (`server.ts`) | 1–2 heures |
| **Firebase Auth / Firestore** | Connexion et commandes bloquées | Cloud SQL (PostgreSQL + Drizzle) ou Supabase | 2–3 jours |
| **Google Gemini** | Assistant IA `/market/assistant` indisponible (le catalogue et le panier restent 100% fonctionnels) | Fallback vers autre modèle compatible ou recherche filtrée classique | 1 heure |
| **FedaPay** | Paiement Mobile Money en ligne indisponible ; le paiement à la livraison (Cash on Delivery) et le Retrait en boutique restent opérationnels | KKiaPay (très répandu au Bénin) ou Stripe (cartes intl.) | 4–6 heures |
| **Resend** | E-mails de confirmation non envoyés ; l'état commande reste consultable en temps réel dans `/market/account` | Nodemailer SMTP / Postmark / Brevo | 1 heure |
