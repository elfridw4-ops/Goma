# Limitations Connues — Goma — Delano Collection

**Dernière mise à jour :** 02/12/2026

---

## Bugs Connus

| # | Description | Sévérité | Contournement | Ticket / ADR |
|---|---|---|---|---|
| — | Aucun bug bloquant P0/P1 recensé à l'issue du build et des tests unitaires actuels (vérification navigateur finale à clôturer sur ce cycle). | — | — | Voir `docs/tasks_tracking.md` |

---

## Limitations Volontaires

| Limitation | Raison | Impact utilisateur | Évolution prévue ? |
|---|---|---|---|
| **Authentification uniquement par Google Sign-In** | Évite la gestion risquée de mots de passe et mots de passe OTP SMS coûteux au Bénin en phase initiale | Les utilisateurs doivent posséder un compte Google pour finaliser une commande ou devenir vendeur | Possible ajout OTP Téléphone Firebase en V2 |
| **Connexion requise pour finaliser la commande** | Garantit l'attribution stricte des commandes dans `firestore.rules` (`buyerUid == request.auth.uid`) et la traçabilité anti-fraude | Un visiteur invité peut remplir panier, favoris et tailles préférées mais doit se connecter au moment du paiement | Maintenu par sécurité |
| **Assistant IA retiré de la V1 publique** | Recentrer l'expérience sur la vitrine, les filtres déterministes (couleurs, tailles, proximité Haversine) et la fiabilité hors-ligne | `/market/assistant` redirige vers `/market` et `POST /api/assistant` répond `410 Gone` | Réactivation envisageable en V2 (voir `ADR-007`) |
| **Catalogue initial en fallback lecture seule** | Permet l'affichage immédiat de la vitrine et des 32 articles avant que l'Admin ait exécuté la synchronisation initiale Firestore | Tant que la synchronisation admin n'est pas déclenchée sur un environnement vierge, les écritures transactionnelles de stock s'appuient sur la base synchronisée | Bouton « Synchroniser catalogue » disponible dans `/admin` |
| **Mode `preview_pending` si `FEDAPAY_SECRET_KEY` vide** | Permet de tester le flux commande de bout en bout sans créditer un compte marchand FedaPay | La commande est créée avec statut `pending` sans redirection bancaire externe tant que la clé n'est pas fournie | Renseigner `FEDAPAY_SECRET_KEY` pour basculer en Sandbox/Live réel |

---

## Compromis Techniques

| Compromis | Ce qu'on gagne | Ce qu'on perd | Réversible ? |
|---|---|---|---|
| **Compression image client stricte (`<= 110 Ko` WebP) vers `/uploads/products/` ou repli DataURL si FS lecture seule** | Zéro dépendance stockage tierce payante immédiate ; upload fonctionnel en dev Express, LQIP 20px + détection pixel `<canvas>` couleur intégrée | Les DataURL fallback sur déploiement Vercel stateless alourdissent le document Firestore au-delà d'un gros volume d'uploads | ✅ Oui — bascule aisée vers Firebase Storage ou Cloudflare R2 |
| **Limite précaching PWA relevée à 6 MiB (`vite.config.ts`) + cache `StaleWhileRevalidate` images (300 entrées / 30j)** | Permet au Service Worker Workbox de précacher l'intégralité du shell applicatif + images hors-ligne (`persistentLocalCache` Firestore) sans erreur de build | Téléchargement initial SW plus important sur réseau 3G lent | ✅ Oui — ajout de `manualChunks` Rollup pour découper `firebase` et `motion` |
| **Bundle `api/_ogMeta.mjs` généré au `vite build`** | Élimine l'erreur `ERR_MODULE_NOT_FOUND` sur Vercel Serverless ESM tout en gardant une source unique `src/utils/ogMeta.ts` | Oblige à exécuter `npm run build` après modification de `ogMeta.ts` | ✅ Oui — automatique dans le script de build Vercel |

---

## Dette Technique

| Élément | Description | Effort estimé | Priorité |
|---|---|---|---|
| **Code-splitting Rollup (`manualChunks`)** | Découper `firebase`, `lucide-react` et `motion` hors du chunk principal pour réduire le JS initial sous 500 Ko gzippés | 1–2 heures | Moyenne |
| **Tests d'intégration Émulateur Firestore** | Exécuter `firestore.rules` contre l'émulateur Firebase local en CI pour tester dynamiquement chaque requête refusée/acceptée | 3 heures | Moyenne |
| **Stockage objet persistant pour médias vendeurs** | Connecter Firebase Storage (avec règles MIME/taille) pour remplacer le stockage disque local `/public/uploads/products/` sur déploiement Serverless | 2–4 heures | Haute avant forte montée en charge |
