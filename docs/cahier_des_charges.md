# Cahier des Charges — Goma (Delano Collection)

## Invite Initiale
> Référentiel consolidé : Marketplace e-commerce béninoise « Goma — Delano Collection » proposant une vitrine éditoriale (`/`), une place de marché binaire **Neuf d’atelier / Friperie premier choix** libellée en FCFA avec 32 références sur 7 gammes (Homme, Femme, Chaussure, Sacs, Bijoux, Enfant, Accessoires), un nuancier produit multicolore complet indépendant de la charte visuelle de marque (Argile & Moutarde), partage social Open Graph fidèle à l'image consultée et expérience PWA hors-ligne fluide.

## Exigences Fonctionnelles
- **Priorité haute** :
  - Catalogue public multi-segments (`Tous`, `Homme`, `Femme`, `Chaussure`, `Sacs`, `Bijoux`, `Enfant`, `Accessoires`) avec bascule `Neuf / Frip`, recherche, filtrage multi-critères (taille, **23 couleurs produit**, budget FCFA, proximité quartier/GPS Bénin via PostGIS `ST_DWithin` / `ST_Distance`) et tri.
  - Authentification hybride réelle (**Supabase Auth Google OAuth + JWT HS256 autonome**) + contrôle d'accès par rôles (`visitor`, `buyer`, `vendor`, `admin`, `super_admin`).
  - Panier et tunnel de commande avec décrémentation atomique des stocks en transaction SQL PostgreSQL (`SELECT ... FOR UPDATE`).
  - Livraison Bénin **paramétrable par vendeur** (`deliveryFeeFcfa` et seuil `freeShippingThresholdFcfa` optionnel configurés par chaque boutique dans `/market/vendor` onglet « Livraison », sans bandeau d'annonce global figé) et Retrait en boutique / point relais gratuit (`0 F`).
  - Paiements FedaPay (`mtn_money`, `moov_money`, `card`) avec grille compacte 2×2 (masquée dès que le Retrait est sélectionné) + webhook HMAC-SHA256 + idempotence Redis et paiement à la remise (`cod`).
  - Espace Client « Mon Dressing » (`/market/account`, navigation adaptée au rôle + galerie Favoris visuelle à 2 colonnes avec ajout panier rapide et dock flottant + aperçu de commande + support/règles/lois), Profil Public Boutique (`/market/shop/:shopId`), Page Devenir Vendeur (`/market/become-seller`), Espace Vendeur (`/market/vendor`), Console Admin/Super Admin (`/admin`).
- **Priorité moyenne** :
  - `[Ajout — 23/11/2026]` Classement dynamique **Meilleures ventes** (`/market/meilleures-ventes`) calculé sur les commandes payées/confirmées (9 filtres de périodes, bascule quantité / CA FCFA, Top 50, delta N-1, état vide propre sans fausses données).
  - `[Ajout — 23/11/2026]` Filtrage strict **Nouveautés** basé sur `status === 'published'` et `publishedAt < 14 jours` (indépendant de `updatedAt`).
  - `[Ajout — 23/11/2026]` Écran 404 explicite sur référence produit inexistante et `sitemap.xml` dynamique.
  - `[Ajout — 02/12/2026]` Découplage strict entre charte graphique UI (*Argile & Moutarde*) et nuancier produit multicolore (23 teintes + `Multicolore`) avec suggestion pixel `<canvas>` à l'import photo vendeur et surcharge manuelle.
  - `[Ajout — 07/12/2026]` Restriction stricte du suivi de disponibilité aux comptes connectés et panneau de filtres catalogue replié par défaut.
  - `[Ajout — 24/12/2026]` Publication produit vendeur ouverte aux catégories personnalisées au-delà des 7 segments initiaux et affichage PWA `fullscreen` sans barre de navigation inférieure sur panier, favoris, profil et connexion.
- **Priorité basse** :
  - Expérience PWA `fullscreen` installable à mise à jour instantanée (`skipWaiting`, `clientsClaim`, en-têtes HTTP `no-cache`/`no-store` sur HTML/API/SW, rechargement contrôlé sur `controllerchange`) + notification e-mail/SMS de confirmation de commande via Resend / Africa's Talking.

## Exigences Non-Fonctionnelles
- **Performance** : Images locales optimisées en responsive WebP (`400/800/1200px`) + LQIP 20px + skeleton shimmer, compression client stricte des photos vendeur (`<= 110 Ko` WebP), cache lecture catalogue Upstash Redis (`TTL 60s`).
- **Sécurité** : Zéro secret exposé côté client (`DATABASE_URL`, `JWT_SECRET`, `SUPABASE_SERVICE_ROLE_KEY`, `FEDAPAY_SECRET_KEY`, `RESEND_API_KEY` strictement serveur), validation Zod systématique des requêtes API, Helmet + CORS strict, rate-limiting glissant Redis et jeton JWT en mémoire JS côté client.
- **Accessibilité** : Contraste Argile/Moutarde conforme WCAG AA sur l'UI (Mode Clair par défaut + Mode Sombre activable dans Mon Dressing), navigation clavier, `aria-label` explicites sur boutons icônes, gestion de `prefers-reduced-motion`.

## Contraintes
- **Techniques** : Frontend SPA/PWA Vercel (`VITE_API_URL`) découplé du backend Express Docker Node `>= 22 LTS` sur Railway + PostgreSQL 16/PostGIS sur Supabase + Redis sur Upstash ; assistant IA retiré de l'interface V1 (`/market/assistant` redirigé vers `/market`, `/api/assistant` en HTTP `410`).
- **Commerciales** : Devise exclusive FCFA (`F`), couverture logistique Bénin, zéro donnée fictive affichée comme métrique réelle.
- **Juridiques** : Conformité Code du Numérique du Bénin (APDP) et OHADA — profil privé isolé dans `users` et consentement explicite e-commerce.
