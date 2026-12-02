# Charte Graphique — Goma — Delano Collection

> Système visuel « Argile & Moutarde » : éditorial artisanal béninois alliant chaleur de la terre cuite, sobriété typographique et lisibilité e-commerce sur mobile et desktop — compatible Mode Clair (`:root`) et Mode Sombre (`@media (prefers-color-scheme: dark)` + `.dark`), distinct du nuancier produit multicolore des articles vendus sur la marketplace.

**Version :** 1.3  
**Thème par défaut :** Mode Clair (`:root` actif par défaut sans bascule automatique de l'OS)  
**Contrôle du thème :** Réservé à l'espace Mon Dressing / Paramètres (`/market/account`), sans bouton de changement sur la page d'accueil ni dans l'en-tête  
**Dernière mise à jour :** 02/12/2026

---

## Table des matières

- [6.7.1 — Couleurs, Variables CSS & Nuancier Produits](#671--couleurs-variables-css--nuancier-produits)
- [6.7.2 — Typographie](#672--typographie)
- [6.7.3 — Espacement](#673--espacement)
- [6.7.4 — Border Radius](#674--border-radius)
- [6.7.5 — Composants UI](#675--composants-ui)
- [6.7.6 — Logo](#676--logo)
- [6.7.7 — Iconographie](#677--iconographie)
- [6.7.8 — Surfaces & Élévation](#678--surfaces--élévation)
- [6.7.9 — Règle de Séparation Visuelle Responsive](#679--règle-de-séparation-visuelle-responsive)
- [6.7.10 — Imagerie](#6710--imagerie)
- [6.7.11 — Layout](#6711--layout)
- [6.7.12 — Do's & Don'ts](#6712--dos--donts)
- [6.7.13 — Accessibilité](#6713--accessibilité)
- [Tokens CSS — Configuration Complète & Tailwind v4](#tokens-css--configuration-complète--tailwind-v4)
- [Éléments à Définir](#éléments-à-définir)

---

### 6.7.1 — Couleurs, Variables CSS & Nuancier Produits

#### A. Palette de marque & UI (« Argile & Moutarde » en Clair & Sombre)

> **Principe fondamental :** La palette **Argile & Moutarde** habille exclusivement l'identité de marque Goma et son interface utilisateur (navigation, boutons, cadres, bannières, badges d'état). **Elle ne restreint jamais les couleurs réelles des articles** (neufs ou friperie) mis en vente sur la plateforme.

Source directe : `src/index.css` (`:root`, `@media (prefers-color-scheme: dark)`, `.dark`, `@theme`).

| Token CSS | Mode Clair (`:root`) | Mode Sombre (`.dark` / `@media dark`) | Rôle sémantique | Règle de contraste & Accessibilité |
|---|---|---|---|---|
| `--bg-canvas` | `#F2E9DA` (Sable chaud) | `#1A120D` (Terre d'ombre nuit) | Fond global de l'application (`html`, `body`) | Contraste d'arrière-plan universel |
| `--bg-surface-1` | `#FBF7EF` (Écru doux) | `#2B211B` (Brun profond) | Cartes, volets latéraux, modales, conteneurs | Délimité par `--color-border` |
| `--bg-surface-2` | `#F0E6D6` (Sable dense) | `#3B2D23` (Brun grès) | Inputs, panneaux de filtres, puces, zones d'attente | Surélévation subtile sur surface 1 |
| `--color-primary` | `#C08A2E` (Moutarde d'or) | `#D4A574` (Terre cuite dorée) | Actions d'accentuation, focus ring, pastilles actives | Ne pas poser en texte fin sur fond clair (utiliser `text-secondary` en clair) |
| `--color-secondary` | `#7A5B45` (Terre cuite) | `#A98A70` (Argile chamoisée) | Textes d'accentuation, labels de sections, icônes | Ratio >= 4.5:1 sur les surfaces correspondantes |
| `--color-accent` | `#D4A574` (Argile douce) | `#E9C88F` (Moutarde lumineuse) | Survol des boutons primaires, rehauts | Réservé aux états actifs/survol et repères |
| `--color-border` | `#E4D9C6` (Grès clair) | `#453528` (Brun ombré) | Bordures fines 1px des cartes, inputs, séparateurs | Toujours visible pour délimiter les zones interactives |
| `--text-high` | `#2B211B` (Brun noir encre) | `#F2E9DA` (Sable lumineux) | Titres principaux (`h1`, `h2`), texte prioritaire | Ratio WCAG AAA (> 10:1) |
| `--text-medium` | `#5A4433` (Brun terre) | `#C7B49E` (Sable moyen) | Corps de texte, descriptions, labels de formulaires | Ratio WCAG AA (> 4.8:1) |
| `--text-muted` | `#9C8B78` (Pierre ocrée) | `#8D7A66` (Argile atténuée) | Placeholders, métadonnées secondaires, séparateurs | Réservé aux éléments non critiques |
| `--status-success` | `#4E7C5B` | `#6FA87E` | Commandes livrées, stocks vérifiés, badges actifs | Conforme WCAG AA |
| `--status-warning` | `#C08A2E` | `#D4A574` | Alertes de stock, retraits en attente | Conforme WCAG AA |
| `--status-error` | `#B5432E` | `#D4654A` | Erreurs formulaires, annulations, alertes sécurité | Conforme WCAG AA |
| `--status-info` | `#7A5B45` | `#A98A70` | Conseils livraison, informations neutres | Conforme WCAG AA |

#### B. Nuancier Produits Multicolore (23 teintes & détection couleur)

Sources directes : `src/types/marketplace.ts` (`ProductColor`), `src/utils/catalogHelpers.ts` (`PRODUCT_COLORS`, `COLOR_HEX_MAP`, `getColorSwatchStyle`, `deriveProductColor`), `src/utils/colorDetection.ts` (`detectDominantColorFromRgba`), `src/utils/imageUpload.ts`, `firebase-blueprint.json`, `firestore.rules`.

Les pastilles produit (`ProductCard`, `ProductDetailView`) et les filtres `?color=` (`MarketCatalogueView`) prennent en charge un spectre textile complet de **23 teintes** indépendant du branding Argile & Moutarde :

| Famille | Teintes (`ProductColor`) & hex / rendu |
|---|---|
| **Neutres** | `Noir` (`#1E1A16`), `Blanc` (`#FFFFFF`), `Ivoire` (`#F3EEE4`), `Gris` (`#8C8984`), `Beige` (`#DFD3C3`), `Sable` (`#D6C5AA`) |
| **Terres & Cuirs** | `Marron` (`#6B4423`), `Cognac` (`#7E4526`), `Argile` (`#B4533C`) |
| **Bleus & Verts** | `Bleu` (`#2563EB`), `Indigo` (`#2B4467`), `Vert` (`#2E7D4F`), `Olive` (`#5E6B47`) |
| **Chauds & Vifs** | `Jaune` (`#EAB308`), `Moutarde` (`#C78A22`), `Orange` (`#E06D1F`), `Rouge` (`#C83232`), `Bordeaux` (`#721B2E`), `Rose` (`#E06D94`), `Violet` (`#7C3AED`) |
| **Métallisés & Imprimés** | `Doré` (`#D4AF37`), `Argenté` (`#B8BDC2`), `Multicolore` (`conic-gradient` multicolore via `getColorSwatchStyle`) |

**Mécanisme de détection et filtrage :**
1. **Détection pixel automatique à l'import photo (`MarketVendorView` + `imageUpload.ts` + `colorDetection.ts`)** : Lorsqu'un vendeur importe une photo, le client analyse un échantillon `<canvas>` `64×64` en pondérant **×3 la zone centrale (`60% × 60%`)** et en atténuant les bordures claires (fond studio). Si `>= 3` teintes chromatiques occupent chacune `>= 16%` du poids chromatique, la couleur `Multicolore` est suggérée automatiquement dans le sélecteur `#v-color` (modifiable manuellement à tout moment).
2. **Inférence de repli par métadonnées (`deriveProductColor`)** : Pour les fiches sans champ `color` explicite, la fonction lit dans l'ordre `nom` -> `matière` -> `description` après filtrage des mentions de quincaillerie secondaire (ex. « à boucle laiton », « zip laiton ») afin d'éviter les faux positifs (ex. une casquette/ceinture marron taguée `Moutarde`). Les fiches du catalogue initial portent désormais leur couleur exacte explicite dans `src/data/catalog.ts`.
3. **Affichage non encombré dans `/market/catalogue`** : Le filtre affiche par défaut `Toutes` + les couleurs réellement présentes dans le catalogue courant, avec un bouton `Toutes les couleurs (+N)` pour révéler les 23 teintes.

---

### 6.7.2 — Typographie

Chargée via Google Fonts dans `index.html` et exposée dans `src/index.css` :

| Police | Source | Substituts | Poids utilisés | Rôle par poids | Rationale |
|---|---|---|---|---|---|
| **Bricolage Grotesque** | Google Fonts (`opsz 12..96, wdth 75..100, wght 200..800`) | `system-ui, sans-serif` | `500`, `600`, `700`, `800` | `700–800` titres display (`h1`, `h2`), `600` titres cartes & CTA, `500` navigation | Caractère expressif, moderne et artisanal aligné avec la mode contemporaine béninoise |
| **Source Serif 4** | Google Fonts (`opsz 8..60, wght 200..900`) | `Georgia, 'Times New Roman', serif` | `400`, `500`, `600` | `400` paragraphes et descriptions produit, `500–600` citations éditoriales | Apporte une texture de maison de couture et un fort confort de lecture |
| **JetBrains Mono** | Google Fonts (`wght 100..800`) | `Consolas, 'Courier New', monospace` | `500`, `600`, `700` | `500–700` prix FCFA, quantités, KPIs, références commande | Alignement tabulaire (`tabular-nums`) fiable des montants FCFA et compteurs |

**Échelle typographique :**

| Rôle | Taille (px / Tailwind) | Line-height | Letter-spacing | Token / Classe CSS | Règle de tracking |
|---|---|---|---|---|---|
| **H1 Éditorial** | `30px–56px` (`text-3xl sm:text-5xl`) | `1.05`–`1.15` | `-0.03em` | `h1` (`--font-display`) | Resserré (`-0.03em`) sur grands titres uniquement |
| **H2 Section** | `24px–36px` (`text-2xl sm:text-3xl`) | `1.2` | `-0.018em` | `h2` (`--font-display`) | Tracking léger négatif |
| **H3 / Carte Produit** | `14px–20px` (`text-sm` à `text-xl`) | `1.3` | `0em` | `h3` (`--font-display`) | Neutre pour lisibilité maximale |
| **Body courant** | `14px–16px` (`text-sm sm:text-base`) | `1.6` | `0em` | `--font-body` | Jamais inférieur à `16px` sur champs mobiles |
| **Prix / Montants FCFA** | `12px–24px` | `1.2` | `0em` | `.font-mono-tabular` | `font-variant-numeric: tabular-nums` obligatoire |
| **Micro-labels / Badges** | `10px–12px` (`text-[10px]` à `text-xs`) | `1.3` | `0.05em`–`0.18em` | `uppercase tracking-wider` | Tracking positif élargi pour capitales courtes |

---

### 6.7.3 — Espacement

| Champ | Description |
|---|---|
| **Unité de base** | `4px` (échelle Tailwind `0.25rem`). |
| **Échelle complète** | Multiples Tailwind : `4px` (`1`), `8px` (`2`), `12px` (`3`), `16px` (`4`), `20px` (`5`), `24px` (`6`), `32px` (`8`), `48px` (`12`), `64px` (`16`). Tokens CSS dédiés au spacing : gérés via utilitaires Tailwind v4. |
| **Densité** | **Comfortable** (`p-3` à `p-6` sur cartes, `gap-3` à `gap-6` en grille) pour laisser respirer la photographie textile sans encombrement visuel. |
| **Paramètres de layout** | `max-w-[1280px]` pour la marketplace, `px-4 sm:px-6` en marges latérales, `scroll-margin-top: 5.5rem` sur ancres. |

---

### 6.7.4 — Border Radius

| Champ | Description |
|---|---|
| **Valeur par élément** | Boutons d'action & champs texte/sélecteurs : `rounded-[10px]` (`10px`) ; cartes produits et sous-blocs filtres : `rounded-xl` (`12px`) ou `rounded-lg` (`8px`) ; grands panneaux, galeries & bannières : `rounded-2xl` (`16px`) ; badges d'état/prix : `rounded-md` (`6px`). |
| **Règle zéro pill** | Aucun badge de métadonnée, prix ou tag n'utilise `rounded-full` — les badges restent en rectangle adouci (`rounded-md` / `rounded-lg`). |
| **Exceptions** | Les pastilles circulaires de couleur (`ProductCard`, `ProductDetailView`, filtre couleur) et les boutons icône / fermetures modales circulaires utilisent `rounded-full`. |

---

### 6.7.5 — Composants UI

#### Bouton Primaire (CTA Moutarde / Terre d'Ombre)

| Champ | Valeur |
|---|---|
| Nom | Bouton Primaire |
| Rôle | Action transactionnelle clé (ajouter au panier, valider, payer, publier) |
| Background | `#C08A2E` (`--color-accent`) ou `#2B211B` (`--color-secondary`) |
| Couleur texte | `#201F1C` sur Moutarde ; `#FDFCFB` sur Terre d'Ombre |
| Taille police | `14px` (`text-sm`) ou `12px` (`text-xs` mobile) |
| Poids police | `700` (`font-bold`) |
| Letter-spacing | `0em` |
| Casse | `none` (phrase normale) |
| Padding | `12px 20px` (`px-5 py-3`) |
| Border-radius | `10px` (`rounded-[10px]`) |
| Border | `none` ou `1px solid #2B211B` |
| Ombre | `.shadow-layer-sm` optionnelle |

**États interactifs :**
- **Default** : Fond `#C08A2E` (texte `#201F1C`) ou `#2B211B` (texte `#FDFCFB`).
- **Hover** : `#D4973B` (Moutarde Chaude) ou `#201F1C` (Encre Sombre).
- **Focus-visible** : `outline: 2px solid #8A5A36; outline-offset: 2px;` (global `src/index.css`).
- **Active** : `active:scale-[0.98]`.
- **Disabled** : `opacity-50` ou `opacity-60` + blocage clic.
- **Loading** : Icône `Loader2 animate-spin` + libellé explicite d'attente + `aria-busy="true"`.

#### Carte Produit (`ProductCard` / Grille Catalogue)

| Champ | Valeur |
|---|---|
| Nom | `ProductCard` (`src/components/market/ProductCard.tsx`) |
| Rôle | Présentation synthétique d'un article (photo, état `1 seul` / `Neuf` / `Rupture de stock`, distance km optionnelle, prix FCFA, pastille couleur, taille, boutique) |
| Background | `#FFFFFF` (`--color-surface-1`) |
| Couleur texte | `#201F1C` (`--color-text-high`), secondaire `#78716C` (`--color-text-muted`) |
| Taille police | Titre `14px` (`text-sm`), prix `12px` tabular (`text-xs`) |
| Poids police | `700` titre et badge prix |
| Padding | `12px` mobile / `14px` desktop (`p-3 sm:p-3.5`) |
| Border-radius | `12px` (`rounded-xl`) |
| Border | `1px solid #E7E2D9` (`--color-border`) |
| Ombre | `hover:shadow-layer-sm` + `hover:border-[#C08A2E]` |

**États interactifs :**
- **Default** : Visuel `aspect-[4/5]` `object-cover` via `ResilientImage`, badge d'état en haut à gauche (`rounded-md`), pastille couleur + taille à droite du prix.
- **Hover** : Déplacement `hover:-translate-y-0.5`, bordure `#C08A2E`, zoom image `scale-[1.03]`.
- **Focus-visible** : Anneau `2px solid #8A5A36`.
- **Active** : Navigation vers `/market/product/:id`.
- **Disabled / Épuisé** : Badge `Rupture de stock`, image atténuée (`opacity-65 grayscale-[25%]`).
- **Loading** : Aperçu progressif `ResilientImage` combinant micro-aperçu LQIP 20px flouté + animation `.goma-skeleton-shimmer` (`src/index.css`).

#### Champs de Saisie (`input`, `select`, `textarea`)

| Champ | Valeur |
|---|---|
| Background | `#FFFFFF` (`select` forcé `#FFFFFF` / `#201F1C` pour résilience Windows High-Contrast) |
| Couleur texte | `#201F1C` (`--color-text-high`) |
| Taille police | `16px` forcé sous `640px` (`@media (max-width: 639px)`) pour bloquer le zoom auto iOS Safari, `14px` sur desktop |
| Border | `1px solid #E7E2D9` |
| Border-radius | `10px` (`rounded-[10px]`) ou `8px` (`rounded-lg`) |
| Focus-visible | `outline: 2px solid #8A5A36; outline-offset: 2px;` |

---

### 6.7.6 — Logo

| Champ | Description |
|---|---|
| **Variantes** | Monogramme `G` sur carré sombre arrondi + wordmark `Goma` ; déclinaisons icônes PWA (`public/icon.svg`, `public/icon-maskable.svg`, `public/pwa-192x192.png`, `public/pwa-512x512.png`). |
| **Couleurs par variante** | Carré fond `#2B211B` (`--color-secondary`), glyphe / lettre en `#FDFCFB` ou `#C08A2E`. |
| **Tailles recommandées** | Header desktop/mobile : `32px–36px` ; Favicon : `16px` / `32px` ; Apple touch : `180px` ; PWA : `192px` / `512px`. |
| **Zone de protection** | Marge minimale libre équivalente à `25%` de la hauteur de l'icône autour du bloc logo. |
| **Fonds autorisés** | `#FDFCFB`, `#FFFFFF`, `#F2E9DA` (variante sombre), ou `#2B211B` (variante claire inversée). |
| **Interdictions** | Ne pas étirer, ne pas appliquer d'ombre portée floue sur le SVG, ne pas remplacer `#2B211B` par une teinte néon. |

---

### 6.7.7 — Iconographie

| Champ | Description |
|---|---|
| **Style** | Line / outline uniforme |
| **Stroke** | `1.5px` à `2px` (standard `lucide-react`) |
| **Tailles utilisées** | `14px` (`w-3.5`), `16px` (`w-4`), `20px` (`w-5`), `24px` (`w-6`) |
| **Couleurs autorisées** | `#201F1C`, `#44403C`, `#78716C`, `#8A5A36`, `#C08A2E`, `#FFFFFF` selon le fond |
| **Source** | `lucide-react` (`^0.546.0`) |
| **Règle d'usage** | Icônes d'actions globales accompagnées d'un `aria-label` explicite ; navigation principale accompagnée de libellé texte |

---

### 6.7.8 — Surfaces & Élévation

| Champ | Description |
|---|---|
| **Niveaux de surface** | Canvas (`#FDFCFB`) → Surface +1 (`#FFFFFF`) → Surface +2 (`#F5F3EF`) → Sable (`#F2E9DA`) → Modale/Toast glass (`rgba(43,33,27,0.92)`). |
| **Couleur par niveau** | Défini dans `src/index.css` via `--bg-canvas`, `--bg-surface-1`, `--bg-surface-2`, `--bg-sand`, `.glass-surface-light`, `.glass-surface-dark`, `.glass-surface-toast`. |
| **Philosophie d'élévation** | Contraste tonal subtil + bordure `1px solid #E7E2D9` + ombres chaudes dérivées de `#2B211B` (`rgba(43,33,27,...)`). |
| **Règle** | Z-index hiérarchisé strictement : `--z-background: 0`, `--z-default: 1`, `--z-sticky: 100`, `--z-dropdown: 200`, `--z-modal: 300`, `--z-toast: 400`. |

---

### 6.7.9 — Règle de Séparation Visuelle Responsive

| Règle | Description |
|---|---|
| **Signal unique** | Sur viewports mobiles (`< 768px`), un conteneur structurel privilégie un seul signal de séparation actif (bordure `#E7E2D9` OU fond `#FFFFFF`/`#F5F3EF` OU rayon `rounded-2xl`). |
| **Pas d'empilement** | Éviter l'imbrication de cartes ombrées dans d'autres cartes ombrées sur mobile pour conserver la lisibilité sur petits écrans. |
| **Séparateur mobile par défaut** | Espacement (`gap-3` / `gap-4` / `space-y-4`) et respirations verticales avant d'ajouter des cadres imbriqués. |
| **Exception** | Le dock de navigation bas mobile (`MarketBottomNav`) combine fond translucide et bordure supérieure pour rester distinct du flux produit défilant. |

---

### 6.7.10 — Imagerie

| Champ | Description |
|---|---|
| **Types autorisés** | Photographies réelles / visuels éditoriaux produits stockés dans `/src/assets/images/` (déclinés en `/optimized/images/*-{400,800,1200}.webp` + LQIP via `scripts/optimize-images.mjs` et `src/data/imageManifest.ts`), ou téléversés de façon authentifiée via `/api/uploads/product-image` vers `/uploads/products/` (compression WebP stricte `<= 110 Ko` ou repli DataURL). |
| **Style** | Mise en scène atelier ou portée soignée ; les vêtements et accessoires reflètent fidèlement leurs vraies couleurs (du noir au multicolore wax) tandis que l'interface environnante reste Argile & Moutarde. |
| **Restrictions** | Interdiction de dupliquer la même image sur deux articles distincts du catalogue initial ; interdiction de fallbacks aléatoires hors contexte. |
| **Traitement** | `ResilientImage.tsx` avec `<picture>` responsive + aperçu LQIP 20px + animation `.goma-skeleton-shimmer`, `object-cover` centré, ratios `4:5` ou `1:1` sur fiches produit. |

---

### 6.7.11 — Layout

| Champ | Description |
|---|---|
| **Système de grille** | CSS Grid responsive (`grid-cols-2` mobile catalogue, `md:grid-cols-4` grille produit). |
| **Max-width** | `1280px` (`max-w-[1280px]`) pour la marketplace ; `1200px–1440px` sur sections vitrine (`VitrineUniversSection`, `ScrollytellingSection`, `VitrineMaisonsSection`). |
| **Breakpoints** | Tailwind standard : `sm` (`640px`), `md` (`768px`), `lg` (`1024px`), `xl` (`1280px`). |
| **Comportements responsive** | Header desktop complet remplacé sous `md` par barre compacte + `MarketBottomNav` fixe en bas (`pb-24` de dégagement). |
| **Philosophie** | `overflow-x: clip` sur `html, body` pour autoriser le `position: sticky` tout en interdisant le défilement horizontal accidentel. |

---

### 6.7.12 — Do's & Don'ts

#### Do's (7 minimum)
1. **Utiliser `font-mono-tabular` pour tout montant FCFA** — *Pourquoi* : garantit l'alignement vertical des prix dans les paniers et tableaux — *Si non respecté* : chiffres décalés dans les colonnes KPI vendeur/admin.
2. **Conserver `overflow-x: clip` plutôt que `hidden`** — *Pourquoi* : permet aux barres sticky et headers de fonctionner sans scrollbar horizontale — *Si non respecté* : casse la navigation sticky de la vitrine et des filtres.
3. **Maintenir des champs >= `16px` sur mobile** — *Pourquoi* : évite le zoom automatique d'iOS Safari sur les inputs — *Si non respecté* : zoom brutal cassant le cadrage du catalogue, des filtres ou du panier.
4. **Distinguer visuellement `Neuf` et `Frip`** — *Pourquoi* : les pièces friperie sont des exemplaires uniques (`1 seul`) alors que le neuf gère du stock multiple — *Si non respecté* : confusion acheteur sur la disponibilité.
5. **Respecter les fallbacks `.glass-surface-*` sous `@supports not`** — *Pourquoi* : assure la lisibilité sur navigateurs sans `backdrop-filter` — *Si non respecté* : texte illisible sur fond transparent.
6. **Conserver `prefers-reduced-motion`** — *Pourquoi* : désactive transitions/animations pour les utilisateurs sensibles — *Si non respecté* : inconfort vestibulaire dans les animations Motion.
7. **Utiliser des états vides explicites (0 donnée fictive)** — *Pourquoi* : reflète la réalité métier sans tromper l'utilisateur — *Si non respecté* : fausses commandes ou faux classements Meilleures ventes affichés à tort.

#### Don'ts (7 minimum)
1. **Ne jamais ajouter de valeurs hex arbitraires sur l'interface de marque (hors nuancier produits)** — *Pourquoi* : préserve l'identité Argile & Moutarde des composants UI tout en autorisant les 23 couleurs réelles sur les pastilles et filtres articles — *Si non respecté* : interface incohérente type modèle générique.
2. **Ne jamais utiliser `window.alert` / `window.confirm`** — *Pourquoi* : bloqué/inadapté en iframe AI Studio et design mobile — *Si non respecté* : blocage silencieux des confirmations de commande ou suppression.
3. **Ne jamais placer de texte gris muted `#78716C` en petit corps sur fond `#F2E9DA`** — *Pourquoi* : contraste insuffisant — *Si non respecté* : échec WCAG AA.
4. **Ne jamais masquer le bouton `Dressing` / `Compte` de la navigation mobile** — *Pourquoi* : empêche l'accès invité aux favoris, tailles préférées et à la connexion — *Si non respecté* : perte des articles sauvegardés sur mobile.
5. **Ne jamais tronquer le texte des prix FCFA** — *Pourquoi* : un prix tronqué induit une erreur financière immédiate — *Si non respecté* : confusion client au checkout.
6. **Ne jamais empiler plus de deux niveaux de z-index sans variable déclarée** — *Pourquoi* : évite que les toasts passent sous la barre de navigation — *Si non respecté* : alertes invisibles derrière le sticky header.
7. **Ne jamais substituer l'image d'un produit inexistant par celle du premier produit** — *Pourquoi* : masque les erreurs 404 et fausse les partages sociaux — *Si non respecté* : fiche produit erronée partagée sur WhatsApp/Facebook.

---

### 6.7.13 — Accessibilité

| Champ | Description |
|---|---|
| **Contrastes vérifiés** | `#201F1C` sur `#FDFCFB` (~16.1:1, AAA) ; `#FFFFFF` sur `#2B211B` (~15.5:1, AAA) ; `#FFFFFF` sur `#8A5A36` (~5.6:1, AA). |
| **Niveau cible** | WCAG 2.1 AA |
| **Combinaisons à risque** | `#C08A2E` (Moutarde) et `#78716C` (Muted) sur `#F2E9DA` : réserver aux badges à fond plein, icônes accompagnées ou grands titres. |
| **Focus visible** | `:focus-visible { outline: 2px solid #8A5A36; outline-offset: 2px; }` défini globalement dans `src/index.css`. |
| **Motion** | `@media (prefers-reduced-motion: reduce)` réduit toute durée d'animation/transition à `0.01ms`. |
| **Texte alternatif** | Attribut `alt` descriptif obligatoire sur chaque image produit (`article.name`, catégorie, boutique) ; `aria-hidden="true"` sur icônes décoratives. |

---

## Tokens CSS — Configuration Complète & Tailwind v4

### Variables CSS (`:root` Clair & Mode Sombre)

```css
:root {
  --bg-canvas: #F2E9DA;
  --bg-surface-1: #FBF7EF;
  --bg-surface-2: #F0E6D6;
  --color-primary: #C08A2E;
  --color-secondary: #7A5B45;
  --color-accent: #D4A574;
  --color-border: #E4D9C6;
  --text-high: #2B211B;
  --text-medium: #5A4433;
  --text-muted: #9C8B78;
  --status-success: #4E7C5B;
  --status-warning: #C08A2E;
  --status-error: #B5432E;
  --status-info: #7A5B45;
  --space-1: 4px;
  --space-2: 8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-6: 24px;
  --space-8: 32px;
  --space-12: 48px;
  --space-16: 64px;
  --radius-button: 12px;
  --radius-card: 18px;
  --radius-input: 12px;
  --radius-badge: 9999px;
  --radius-modal: 24px;
  --font-display: 'Bricolage Grotesque', sans-serif;
  --font-body: 'Source Serif 4', serif;
  --shadow-sm: 0 1px 2px 0 rgba(43, 33, 27, 0.06), 0 1px 3px 1px rgba(43, 33, 27, 0.04);
  --shadow-md: 0 4px 8px -2px rgba(43, 33, 27, 0.08), 0 2px 4px -2px rgba(43, 33, 27, 0.06);
  --shadow-lg: 0 12px 24px -4px rgba(43, 33, 27, 0.12), 0 4px 8px -4px rgba(43, 33, 27, 0.08);
  --z-background: 0;
  --z-default: 1;
  --z-sticky: 100;
  --z-dropdown: 200;
  --z-modal: 300;
  --z-toast: 400;
}

@media (prefers-color-scheme: dark) {
  :root:not(.light) {
    --bg-canvas: #1A120D;
    --bg-surface-1: #2B211B;
    --bg-surface-2: #3B2D23;
    --color-primary: #D4A574;
    --color-secondary: #A98A70;
    --color-accent: #E9C88F;
    --color-border: #453528;
    --text-high: #F2E9DA;
    --text-medium: #C7B49E;
    --text-muted: #8D7A66;
    --status-success: #6FA87E;
    --status-warning: #D4A574;
    --status-error: #D4654A;
    --status-info: #A98A70;
    --shadow-sm: 0 1px 2px 0 rgba(0, 0, 0, 0.3), 0 1px 3px 1px rgba(0, 0, 0, 0.2);
    --shadow-md: 0 4px 8px -2px rgba(0, 0, 0, 0.4), 0 2px 4px -2px rgba(0, 0, 0, 0.3);
    --shadow-lg: 0 12px 24px -4px rgba(0, 0, 0, 0.5), 0 4px 8px -4px rgba(0, 0, 0, 0.4);
  }
}

.dark {
  --bg-canvas: #1A120D;
  --bg-surface-1: #2B211B;
  --bg-surface-2: #3B2D23;
  --color-primary: #D4A574;
  --color-secondary: #A98A70;
  --color-accent: #E9C88F;
  --color-border: #453528;
  --text-high: #F2E9DA;
  --text-medium: #C7B49E;
  --text-muted: #8D7A66;
  --status-success: #6FA87E;
  --status-warning: #D4A574;
  --status-error: #D4654A;
  --status-info: #A98A70;
  --shadow-sm: 0 1px 2px 0 rgba(0, 0, 0, 0.3), 0 1px 3px 1px rgba(0, 0, 0, 0.2);
  --shadow-md: 0 4px 8px -2px rgba(0, 0, 0, 0.4), 0 2px 4px -2px rgba(0, 0, 0, 0.3);
  --shadow-lg: 0 12px 24px -4px rgba(0, 0, 0, 0.5), 0 4px 8px -4px rgba(0, 0, 0, 0.4);
}
```

### Configuration Tailwind CSS v4 (`@theme`)

```css
@theme {
  --color-bg-canvas: var(--bg-canvas);
  --color-bg-surface-1: var(--bg-surface-1);
  --color-bg-surface-2: var(--bg-surface-2);
  --color-primary: var(--color-primary);
  --color-secondary: var(--color-secondary);
  --color-accent: var(--color-accent);
  --color-border: var(--color-border);
  --color-text-high: var(--text-high);
  --color-text-medium: var(--text-medium);
  --color-text-muted: var(--text-muted);
  --color-success: var(--status-success);
  --color-warning: var(--status-warning);
  --color-error: var(--status-error);
  --color-info: var(--status-info);
  --spacing-1: var(--space-1);
  --spacing-2: var(--space-2);
  --spacing-3: var(--space-3);
  --spacing-4: var(--space-4);
  --spacing-6: var(--space-6);
  --spacing-8: var(--space-8);
  --spacing-12: var(--space-12);
  --spacing-16: var(--space-16);
  --radius-button: var(--radius-button);
  --radius-card: var(--radius-card);
  --radius-input: var(--radius-input);
  --radius-badge: var(--radius-badge);
  --radius-modal: var(--radius-modal);
  --font-display: var(--font-display);
  --font-body: var(--font-body);
  --shadow-sm: var(--shadow-sm);
  --shadow-md: var(--shadow-md);
  --shadow-lg: var(--shadow-lg);
}

@custom-variant dark (&:where(.dark, .dark *));
```

---

## Éléments à Définir

- [x] Compléter l'état `loading` des visuels produit (implémenté via micro-aperçu LQIP + `.goma-skeleton-shimmer` dans `ResilientImage.tsx`).
- [x] Formaliser les variables CSS complètes pour le Mode Clair et le Mode Sombre (`:root`, `@media dark`, `.dark`, `@theme`).
- [x] Implémenter le sélecteur de thème 3-voies (`Système`, `Clair`, `Sombre`) avec persistance `localStorage` et script zero-FOUC dans `index.html`.
- [x] Conserver le spectre 23 couleurs indépendant des produits sur le catalogue et les filtres.

