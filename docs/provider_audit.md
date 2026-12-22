# Audit des Providers — Goma — Delano Collection

**Dernière mise à jour :** 19/12/2026

---

## Architecture des Providers

```text
Navigateur Client (React 19 SPA / PWA sur Vercel + Supabase Auth Google OAuth optionnel)
  └──► Railway Docker Backend (Node.js >= 22 LTS / Express 4 + Zod)
         ├──► Supabase PostgreSQL 16 + PostGIS (Transactions SQL, index GIST, Auth/RLS)
         ├──► Upstash Redis (Cache catalogue, Rate-limiting, Idempotence FedaPay)
         ├──► FedaPay REST v1 API (Encaissement XOF MTN/Moov/Carte + Webhooks HMAC)
         ├──► Resend API (E-mails transactionnels optionnels)
         └──► Africa's Talking API (SMS transactionnels optionnels)
```

---

## Registre des Providers

| Provider | Rôle | Plan | Coût | Limites (rate limiting, quotas) |
|---|---|---|---|---|
| **Vercel** | Hébergement front statique SPA/PWA + fonction SSR OG `api/render.ts` | Hobby / Pro | Gratuit (Hobby) ou $20/mois | Taille bundle Serverless & timeout exécution (10s Hobby) |
| **Railway (Docker)** | Exécution du backend Express/Zod Node 22 LTS (`Dockerfile` non-root) | Starter / Pro | Pay-as-you-go | Stockage disque éphémère hors volumes persistants |
| **Supabase** | Base PostgreSQL 16 + PostGIS + Auth Google OAuth | Free / Pro | Gratuit jusqu'aux seuils Free | 500 Mo BDD & pause après inactivité prolongée en Free Tier |
| **Upstash Redis** | Cache catalogue, rate-limiting API et verrous d'idempotence | Free / Pay-as-you-go | Gratuit (10k req/jour) | Latence réseau REST selon région choisie |
| **FedaPay** | Passerelle Mobile Money & Carte Bénin (FCFA) | Compte Marchand | Commission % par transaction | Nécessite validation KYC marchand pour passage `sandbox` → `live` |
| **Resend** | Envoi d'e-mails transactionnels de commande | Free / Pro | Gratuit jusqu'à 3 000 e-mails/mois | Nécessite vérification DNS (SPF/DKIM) du domaine `goma.bj` |

---

## Historique des Audits

### 19/12/2026 — Migration Stack Définitive & Audit Dépendances (`bun audit`)
- **Changements** : Découplage complet du backend Node 22 + Express + Zod (`Dockerfile` Railway), adoption de PostgreSQL 16 + PostGIS (`pg` natif, `db/migrations/0001_init_postgis.sql`), cache/idempotence Upstash Redis (`@upstash/redis`) et authentification hybride Supabase Auth / JWT HS256 autonome (`jose` + `scryptSync`).
- **Audit sécurité dépendances (`bun audit`)** : `0` vulnérabilité détectée sur l'ensemble des paquets ajoutés (`zod`, `pg`, `@upstash/redis`, `@supabase/supabase-js`, `jose`, `cors`, `helmet`). 15 avis transitifs préexistants subsistent uniquement sur la chaîne dev/legacy (`firebase`, `firebase-admin`, `eslint`, `vite-plugin-pwa`).

### 23/11/2026 — Vercel Serverless (`api/render.ts`) & FedaPay
- **Corrections appliquées** : Compilation dédiée de `api/_ogMeta.mjs` et copie de `api/_shell.html` durant `vite build` (`vite.config.ts`) + inclusion `"includeFiles": "api/_*"` dans `vercel.json`. Routes FedaPay HMAC-SHA256 sécurisées avec repli propre `preview_pending`.

---

## Matrice de Risque

| Provider | Risque si indisponible | Alternative identifiée | Temps de migration estimé |
|---|---|---|---|
| **Vercel** | Front SPA et SSR OG inaccessibles | Railway / Cloudflare Pages / Netlify | 30 min |
| **Railway** | API backend et checkout indisponibles | Render / Fly.io avec le même `/Dockerfile` | 30 min |
| **Supabase (PostgreSQL + Auth)** | Base indisponible ; l'app passe en mode lecture catalogue local cache PWA | PostgreSQL Railway / Neon (`DATABASE_URL` standard) | 1–2 heures |
| **Upstash Redis** | Cache désactivé ; repli automatique sans coupure vers le store TTL mémoire serveur | Redis Railway / Redis Cloud | 15 min |
| **FedaPay** | Paiement Mobile Money indisponible ; paiement à la livraison (COD) et Retrait restent opérationnels | KKiaPay ou Stripe (cartes intl.) | 4–6 heures |
| **Resend** | E-mails de confirmation non envoyés ; suivi commande disponible en temps réel dans `/market/account` | Nodemailer SMTP / Postmark / Brevo | 1 heure |
