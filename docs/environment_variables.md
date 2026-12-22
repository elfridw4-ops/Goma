# Variables d'Environnement — Goma — Delano Collection

**Dernière mise à jour :** 19/12/2026  
**Source canonique (SoT) :** Ce document recense l'intégralité des variables d'environnement du projet, synchronisé avec `/.env.example`.

---

## Registre Serveur (Railway Docker / Node 22)

| Variable | Description | Obligatoire ? | Exemple | Où l'obtenir |
|---|---|---|---|---|
| `PORT` | Port HTTP du serveur Express unifié (`3000` par défaut) | ⚙️ Optionnelle | `3000` | Environnement Railway / Docker |
| `NODE_ENV` | Mode d'exécution (`development` ou `production`) | ⚙️ Optionnelle | `production` | Configuration serveur |
| `APP_URL` | URL publique canonique du site (callbacks FedaPay, URLs OG absolues) | ✅ Recommandée | `https://goma-nine.vercel.app` | Domaine Vercel ou personnalisé |
| `CORS_ORIGIN` | Origines autorisées séparées par des virgules | ✅ Oui en prod | `https://goma-nine.vercel.app,http://localhost:3000` | Domaine Vercel Frontend |
| `DATABASE_URL` | Chaîne de connexion PostgreSQL 16 + PostGIS Supabase | ✅ Oui en prod (repli mémoire en dev si vide) | `postgresql://postgres:...@db.<ref>.supabase.co:5432/postgres` | Supabase → Settings → Database |
| `DATABASE_SSL` | Active TLS PostgreSQL (`true` sur Supabase, `false` sur Docker local) | ⚙️ Optionnelle (`true` par défaut) | `true` | Supabase / Docker local |
| `SUPABASE_URL` | URL du projet Supabase (vérification OAuth côté serveur) | ⚙️ Optionnelle | `https://<ref>.supabase.co` | Supabase → Settings → API |
| `SUPABASE_ANON_KEY` | Clé anonyme publique du projet Supabase côté backend | ⚙️ Optionnelle | `eyJ...` | Supabase → Settings → API |
| `SUPABASE_SERVICE_ROLE_KEY` | Clé Service Role Supabase (strictement serveur) | ⚙️ Optionnelle | `eyJ...` | Supabase → Settings → API |
| `SUPABASE_JWT_SECRET` | Secret de vérification des JWT émis par Supabase Auth | ⚙️ Recommandée si Supabase Auth actif | `...` | Supabase → Settings → API → JWT Secret |
| `JWT_SECRET` | Secret HS256 autonome Express (>= 32 caractères aléatoires ; éphémère auto en preview si absent) | ✅ Oui en prod | `<32+ random chars>` | Généré par `openssl rand -base64 32` |
| `JWT_ISSUER` | Émetteur (`iss`) des jetons JWT autonomes | ⚙️ Optionnelle (`goma-delano-api`) | `goma-delano-api` | Configuration interne |
| `UPSTASH_REDIS_REST_URL` | URL REST Redis Upstash (cache, rate-limiting, idempotence) | ⚙️ Recommandée en prod (repli mémoire si vide) | `https://....upstash.io` | Upstash Console → Redis |
| `UPSTASH_REDIS_REST_TOKEN` | Jeton d'accès REST Redis Upstash | ⚙️ Recommandée en prod | `AX...` | Upstash Console → Redis |
| `FEDAPAY_ENV` | Environnement FedaPay (`sandbox` ou `live`) | ⚙️ Optionnelle (`sandbox`) | `sandbox` | Tableau de bord FedaPay |
| `FEDAPAY_SECRET_KEY` | Clé secrète REST v1 FedaPay (`preview_pending` si absente) | ✅ Oui en prod | `sk_live_...` | Dashboard FedaPay → API |
| `FEDAPAY_WEBHOOK_SECRET` | Secret HMAC-SHA256 pour `/api/webhooks/fedapay` | ✅ Oui si `FEDAPAY_SECRET_KEY` actif | `whsec_...` | Dashboard FedaPay → Webhooks |
| `RESEND_API_KEY` | Clé API serveur Resend pour confirmations de commande | ⚙️ Optionnelle | `re_...` | Dashboard Resend → API Keys |
| `RESEND_FROM_EMAIL` | Adresse expéditeur vérifiée DNS | ⚙️ Optionnelle | `commandes@goma.bj` | Dashboard Resend → Domains |
| `AFRICASTALKING_API_KEY` | Clé API Africa's Talking pour `/api/notifications/order-sms` | ⚙️ Optionnelle | `atsk_...` | Dashboard Africa's Talking |
| `AFRICASTALKING_USERNAME` | Nom d'utilisateur Africa's Talking | ⚙️ Optionnelle | `goma_app` | Dashboard Africa's Talking |
| `AFRICASTALKING_SENDER_ID` | Identifiant expéditeur SMS | ⚙️ Optionnelle | `GOMA` | Dashboard Africa's Talking |

---

## Registre Frontend Public (Vercel — Préfixe `VITE_*` uniquement)

| Variable | Description | Obligatoire ? | Exemple |
|---|---|---|---|
| `VITE_API_URL` | URL de l'API Express sur Railway (laisser vide si même origine) | ✅ Oui si front Vercel & back Railway séparés | `https://goma-api.up.railway.app` |
| `VITE_SUPABASE_URL` | URL publique Supabase pour Google Sign-In OAuth côté client | ⚙️ Optionnelle | `https://<ref>.supabase.co` |
| `VITE_SUPABASE_ANON_KEY` | Clé publique anonyme Supabase pour OAuth client | ⚙️ Optionnelle | `eyJ...` |

---

## Secrets à Ne Jamais Exposer côté Client (`VITE_*`)

| Variable | Raison |
|---|---|
| `DATABASE_URL` | Contient les identifiants complets de connexion PostgreSQL Supabase. |
| `SUPABASE_SERVICE_ROLE_KEY` & `SUPABASE_JWT_SECRET` | Contournent RLS ou permettent de forger/valider des jetons Auth. |
| `JWT_SECRET` | Permet de signer des jetons HS256 pour tout rôle RBAC. |
| `UPSTASH_REDIS_REST_TOKEN` | Donne un accès complet en lecture/écriture au cache et aux verrous d'idempotence. |
| `FEDAPAY_SECRET_KEY` & `FEDAPAY_WEBHOOK_SECRET` | Permettent d'initier des transactions ou forger des webhooks payés. |
| `RESEND_API_KEY` & `AFRICASTALKING_API_KEY` | Quotas e-mails et SMS facturés. |

---

## Fichier `.env.example`

Voir le fichier canonique `/.env.example` à la racine du dépôt (100 % aligné avec ce registre).
