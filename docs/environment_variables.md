# Variables d'Environnement — Goma — Delano Collection

**Dernière mise à jour :** 23/11/2026  
**Source canonique (SoT) :** Ce document recense l'intégralité des variables d'environnement du projet. Voir aussi `.env.example` à la racine.

---

## Registre

| Variable | Description | Obligatoire ? | Exemple | Où l'obtenir |
|---|---|---|---|---|
| `GEMINI_API_KEY` | Clé API serveur Google Gemini utilisée par `/api/assistant` | ✅ Oui (pour l'IA) | `AIzaSy...` | Google AI Studio / Google Cloud Console |
| `APP_URL` | URL publique canonique de l'application (callbacks FedaPay, URLs OG absolues) | ✅ Recommandée | `https://goma-nine.vercel.app` | Domaine Vercel ou domaine personnalisé |
| `FEDAPAY_ENV` | Environnement FedaPay ciblé (`sandbox` ou `live`) | ⚙️ Optionnelle (`sandbox` par défaut) | `sandbox` | Tableau de bord FedaPay |
| `FEDAPAY_SECRET_KEY` | Clé secrète REST v1 FedaPay pour créer et vérifier les transactions XOF (vide = mode `preview_pending` sans redirection bancaire) | ⚙️ Optionnelle en prévisualisation / ✅ Oui en production | `sk_live_...` | Dashboard FedaPay → Paramètres API |
| `FEDAPAY_WEBHOOK_SECRET` | Secret HMAC-SHA256 de signature des webhooks `/api/webhooks/fedapay` | ✅ Oui si `FEDAPAY_SECRET_KEY` actif | `whsec_...` | Dashboard FedaPay → Webhooks |
| `RESEND_API_KEY` | Clé API serveur Resend pour les e-mails de confirmation de commande | ⚙️ Optionnelle | `re_...` | Dashboard Resend → API Keys |
| `RESEND_FROM_EMAIL` | Adresse expéditeur vérifiée DNS utilisée par `/api/notifications/order-confirmation` | ⚙️ Optionnelle | `commandes@goma.bj` | Dashboard Resend → Domains |
| `PORT` | Port HTTP du serveur Express unifié (`3000` par défaut) | ⚙️ Optionnelle | `3000` | Environnement d'exécution |

> **Note Firebase Client** : La configuration publique Firebase (`apiKey`, `authDomain`, `projectId`, `firestoreDatabaseId`) est embarquée côté client via `firebase-applet-config.json` conformément au SDK Web Firebase. La sécurité des données repose exclusivement sur `firestore.rules` et Firebase Auth.

---

## Variables Manquantes ou À Configurer

- [ ] `FEDAPAY_SECRET_KEY` — À renseigner sur Vercel / serveur avec la clé Live après validation KYC marchand Bénin.
- [ ] `FEDAPAY_WEBHOOK_SECRET` — À configurer simultanément avec l'URL webhook `https://<domaine>/api/webhooks/fedapay`.
- [ ] `RESEND_API_KEY` & domaine DNS `goma.bj` — À activer si l'envoi d'e-mails transactionnels automatiques est activé en production.
- [ ] ⚠️ NON DÉFINI (si migration Firebase Storage future) : nom de variable pour bucket média dédié hors Firebase Storage par défaut.

---

## Secrets à Ne Jamais Committer

| Variable | Raison |
|---|---|
| `GEMINI_API_KEY` | Donne accès aux quotas facturés Google Gemini ; strictement côté serveur (ne jamais préfixer par `VITE_`). |
| `FEDAPAY_SECRET_KEY` | Permet d'initier ou lire des transactions financières FedaPay. |
| `FEDAPAY_WEBHOOK_SECRET` | Permet de forger des confirmations de paiement HMAC sur `/api/webhooks/fedapay`. |
| `RESEND_API_KEY` | Permet d'envoyer des e-mails au nom du domaine officiel. |

---

## Fichier `.env.example`

Voir le fichier canonique `/.env.example` maintenu à la racine du dépôt (synchronisé avec la liste ci-dessus).
