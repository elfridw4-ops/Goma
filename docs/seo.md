# Stratégie SEO & Partage Social — Goma — Delano Collection

**Dernière mise à jour :** 02/12/2026  
**Domaine canonique configuré :** `https://goma-nine.vercel.app` (adaptatif via `APP_URL` / `Host` sur déploiement)

---

## SEO Technique

- **Performance (Core Web Vitals)** : Police variables préconnectées (`fonts.googleapis.com`, `fonts.gstatic.com`), images locales optimisées `/optimized/images/*-{400,800,1200}.webp` + LQIP 20px, compression SVG/PNG PWA et `overflow-x: clip` évitant les décalages de mise en page (CLS).
- **Sitemap XML** :
  - Statique fallback : `public/sitemap.xml` (contenant les 32 fiches produits réelles, les 3 boutiques `/market/shop/...` et `/market/meilleures-ventes`, zéro slug mort).
  - Dynamique Express : `GET /sitemap.xml` dans `server.ts` synchronisé sur le catalogue réel.
- **Robots & LLM Discovery (GEO)** :
  - `public/robots.txt` autorise les moteurs classiques et IA, bloque `/api/`, `/market/checkout`, `/market/login`, et référence `Sitemap`.
  - `public/llms.txt` et `public/llms-full.txt` documentent l'offre béninoise, les moyens de paiement et les routes publiques.
- **Canonical URLs & SSR Meta Injection** :
  - `api/render.ts` (Vercel Serverless, accompagné de `api/_ogMeta.mjs` et `api/_shell.html` générés au build par `vite.config.ts`) et `server.ts` (Express) injectent dynamiquement `<title>`, `<meta name="description">`, `og:*`, `twitter:*` et `<link rel="canonical">` avant l'envoi du HTML.
  - Les routes `/market/product/:productId` utilisent l'image exacte du produit (convertie en URL absolue `/og/images/...`) pour l'aperçu WhatsApp/Facebook/X ; la route inconnue renvoie `404` HTML propre sans se rabattre sur `products[0]`.
- **Structured Data (JSON-LD)** :
  - `index.html` embarque un graphe Schema.org (`WebSite` avec `SearchAction`, `Organization`, `OnlineStore` pour Cotonou/Calavi/Porto-Novo/Ouidah/Parakou, `XOF`, Mobile Money, `SpeakableSpecification`).

---

## SEO Contenu

### Mots-clés principaux

| Mot-clé | Volume estimé | Difficulté | Pages ciblées |
|---|---|---|---|
| marketplace vêtements Bénin | Moyen (local BJ) | Faible–Moyenne | `/`, `/market` |
| friperie Cotonou 1er choix | Moyen (local BJ) | Faible | `/market/catalogue?etat=frip`, `/` |
| boutique prêt-à-porter Cotonou Haie Vive | Faible–Moyen | Faible | `/market/shop/shop-delano-cotonou` |
| paiement Mobile Money vêtements Bénin | Moyen | Faible | `/market/cart`, `/market` |

### Mots-clés secondaires / Longue traîne

| Mot-clé | Intention de recherche | Page ciblée |
|---|---|---|
| chemise lin homme Cotonou FCFA | Transactionnelle | `/market/catalogue?segment=Homme` |
| sac cuir artisanal Abomey-Calavi | Transactionnelle | `/market/shop/shop-atelier-calavi` |
| mode femme friperie prix Cotonou | Découverte / Transactionnelle | `/market/catalogue?segment=Femme` |
| meilleures ventes mode Bénin | Découverte / Preuve sociale | `/market/meilleures-ventes` |

---

## SEO Structure (par page)

| Page | H1 | Meta Title (≤60 car. visés) | Meta Description (≤160 car. visés) |
|---|---|---|---|
| `/` (Vitrine) | *Delano Collection — L'atelier textile béninois* | `Goma — Delano Collection \| Mode Neuf & Friperie au Bénin` | `DELANO COLLECTION, votre marketplace de vêtements et accessoires neufs et friperie 1er choix au Bénin avec retrait point relais et Mobile Money.` |
| `/market` | Hero dynamique *Neuf & Friperie* | `Goma Marketplace \| Mode Neuf & Friperie au Bénin` | `Découvrez nos articles neufs d’atelier et friperie 1er choix livrés en 48h à Cotonou et Calavi.` |
| `/market/catalogue` | *Catalogue filtrable* | `Catalogue Goma \| Vêtements, Chaussures, Sacs & Bijoux` | `Filtrez tout le catalogue Goma par catégorie, taille, couleur, budget FCFA et proximité Bénin.` |
| `/market/meilleures-ventes` | *Meilleures ventes* | `Meilleures ventes Goma \| Top articles au Bénin` | `Classement vérifié des pièces les plus commandées sur Goma par période et chiffre d’affaires.` |
| `/market/product/:id` | Nom exact du produit | `[Produit] — [Prix] F \| Goma Bénin` | `[Boutique] · [Description courte du produit] — disponible sur Goma en FCFA.` |
| `/market/shop/:shopId` | Nom de la boutique | `[Boutique] \| Boutique partenaire Goma` | `Découvrez toutes les pièces disponibles chez [Boutique] sur la marketplace Goma Bénin.` |
| `/market/product/inexistant` | *Article introuvable* | `Article introuvable \| Goma` | `Cet article n’est plus disponible ou le lien est invalide.` |

---

## Open Graph & Twitter Cards

| Propriété | Valeur |
|---|---|
| `og:type` | `website` (ou `product` sur fiches produit dynamiques) |
| `og:site_name` | `Goma — Delano Collection` |
| `og:locale` | `fr_BJ` (`og:locale:alternate` : `fr_FR`) |
| `og:image` | `/og-image.jpg` par défaut ; image exacte du produit sur `/market/product/:id` (`og:image:width: 1200`, `og:image:height: 630` par défaut) |
| `twitter:card` | `summary_large_image` |
| `twitter:image` | Aligné dynamiquement sur l'image Open Graph de la route |

---

## Stratégie Long Terme

- **3 mois** : Indexation Google Search Console des 32+ fiches produits et pages boutiques, validation Rich Results (Schema.org `OnlineStore` et `Product` dynamique sur SSR).
- **6 mois** : Pages éditoriales thématiques (tenues de cérémonie Cotonou, guide d'entretien du lin et du cuir au Bénin) et avis acheteurs vérifiés indexables.
- **12 mois** : Sitemap dynamique connecté directement à Firestore côté serveur pour indexer instantanément chaque nouvelle annonce vendeur publiée.
