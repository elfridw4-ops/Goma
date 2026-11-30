# Charte Graphique — Goma — Delano Collection

> Système visuel « Argile & Moutarde » : éditorial artisanal béninois alliant chaleur de la terre cuite, sobriété typographique et lisibilité e-commerce sur mobile et desktop.

**Version :** 1.0  
**Thème :** light (`#FDFCFB` canvas principal)  
**Dernière mise à jour :** 23/11/2026

---

## Table des matières

- [6.7.1 — Couleurs](#671--couleurs)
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
- [Tokens CSS — Quick Start](#tokens-css--quick-start)
- [Éléments à Définir](#éléments-à-définir)

---

### 6.7.1 — Couleurs

Source directe : `src/index.css` (`@theme` et `:root`).

| Nom sémantique | Valeur hex | Token CSS | Rôle primaire | Restrictions | Niveau |
|---|---|---|---|---|---|
| **Argile (Primary)** | `#8A5A36` | `--color-primary` / `--color-focus` | Couleur d'action principale, focus ring, liens actifs | Ne pas utiliser sur fond sombre sans contraste vérifié | Principale |
| **Argile Profond (Hover)** | `#74492A` | `--color-primary-hover` | État survol des actions principales | Réservé aux interactions hover/active | Principale |
| **Terre d'Ombre (Secondary)** | `#2B211B` | `--color-secondary` / `--bg-umber` | CTA principaux, barre d'annonce, header/footer sombres, `theme-color` | Ne pas surcharger de grands paragraphes en body clair | Principale |
| **Moutarde (Accent)** | `#C08A2E` | `--color-accent` | Badges Friperie, repères visuels d'état, accent éditorial | Pas en texte normal fin sur `#FDFCFB` ou `#FFFFFF` | Secondaire |
| **Moutarde Chaude** | `#D4973B` | `--color-accent-warm` | Dégradés chauds et accents décoratifs sur fond sombre | Usage décoratif uniquement ; pas pour texte courant | Décorative |
| **Terre Battue (Clay)** | `#7A5B45` | `--color-clay` | Sous-titres chaleureux, icônes secondaires, repères d'artisanat | Éviter sur surfaces `#F2E9DA` si petit texte | Secondaire |
| **Sable (Sand)** | `#F2E9DA` | `--color-sand` / `--bg-sand` | Cartes éditoriales, fonds de mise en avant, surface glass claire | Ne pas poser de texte `#78716C` petit format dessus | Secondaire |
| **Lin Blanc (Canvas)** | `#FDFCFB` | `--color-canvas` / `--bg-canvas` | Fond global de l'application (`html`, `body`) | Fond neutre unique de base | Principale |
| **Surface Pure (+1)** | `#FFFFFF` | `--color-surface-1` / `--bg-surface-1` | Cartes produits, champs de formulaire, modales | Toujours délimité par `--color-border` ou élévation | Principale |
| **Surface Pierre (+2)** | `#F5F3EF` | `--color-surface-2` / `--bg-surface-2` | Zones secondaires, onglets inactifs, vignettes neutres | Usage de regroupement léger | Secondaire |
| **Bordure Grès** | `#E7E2D9` | `--color-border` | Séparateurs fins 1px, bordures d'inputs et cartes | Ne pas épaissir au-delà de `2px` hors focus | Décorative |
| **Encre Sombre (Text High)** | `#201F1C` | `--color-text-high` / `--text-high` | Titres principaux et texte courant prioritaire | Réservé aux fonds clairs | Principale |
| **Encre Moyenne (Text Medium)** | `#44403C` | `--color-text-medium` / `--text-medium` | Descriptions éditoriales, métadonnées secondaires | Réservé aux fonds `#FDFCFB` / `#FFFFFF` | Secondaire |
| **Pierre Muted (Text Muted)** | `#78716C` | `--color-text-muted` / `--text-muted` | Libellés tertiaires, placeholders, horodatages | Ne pas utiliser pour les CTA ni textes critiques | Secondaire |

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
| **H3 / Carte Produit** | `16px–20px` (`text-base sm:text-xl`) | `1.3` | `0em` | `h3` (`--font-display`) | Neutre pour lisibilité maximale |
| **Body courant** | `14px–16px` (`text-sm sm:text-base`) | `1.6` | `0em` | `--font-body` | Jamais inférieur à `16px` sur champs mobiles |
| **Prix / Montants FCFA** | `14px–24px` | `1.2` | `0em` | `.font-mono-tabular` | `font-variant-numeric: tabular-nums` obligatoire |
| **Micro-labels / Badges** | `11px–12px` (`text-[11px] sm:text-xs`) | `1.3` | `0.05em`–`0.18em` | `uppercase tracking-wider` | Tracking positif élargi pour capitales courtes |

---

### 6.7.3 — Espacement

| Champ | Description |
|---|---|
| **Unité de base** | `4px` (échelle Tailwind `0.25rem`). |
| **Échelle complète** | Multiples Tailwind : `4px` (`1`), `8px` (`2`), `12px` (`3`), `16px` (`4`), `20px` (`5`), `24px` (`6`), `32px` (`8`), `48px` (`12`), `64px` (`16`). Tokens CSS dédiés au spacing : `⚠️ NON DÉFINI` (géré via utilitaires Tailwind). |
| **Densité** | **Comfortable** (`p-4` à `p-6` sur cartes, `gap-4` à `gap-6` en grille) pour laisser respirer la photographie textile sans encombrement visuel. |
| **Paramètres de layout** | `max-w-7xl` (`1280px`) pour le contenu marketplace, `px-4 sm:px-6 lg:px-8` en marges latérales, `scroll-margin-top: 5.5rem` sur ancres. |

---

### 6.7.4 — Border Radius

| Champ | Description |
|---|---|
| **Valeur par élément** | Boutons principaux / badges pills : `rounded-full` (`9999px`) ou `rounded-xl` (`12px`) ; Cartes produits et panels : `rounded-2xl` (`16px`) à `rounded-3xl` (`24px`) ; Champs texte / sélecteurs : `rounded-xl` (`12px`). |
| **Token CSS** | `⚠️ NON DÉFINI` (défini via classes utilitaires Tailwind v4). |
| **Règle globale** | Géométrie organique adoucie (`12px`–`24px`) sans angles vifs (`0px`) ni arrondis excessifs sur grands blocs de formulaire. |
| **Exceptions** | Avatars, pastilles statut et boutons icône circulaires utilisent `rounded-full`. |

---

### 6.7.5 — Composants UI

#### Bouton Primaire (CTA Sombre / Argile)

| Champ | Valeur |
|---|---|
| Nom | Bouton Primaire (`btn-primary` logique) |
| Rôle | Action transactionnelle clé (commander, valider, payer, publier) |
| Background | `#2B211B` (`--color-secondary`) ou `#8A5A36` (`--color-primary`) |
| Couleur texte | `#FFFFFF` (`--color-surface-1`) |
| Taille police | `14px` (`text-sm`) |
| Poids police | `600` (`font-semibold`) |
| Letter-spacing | `0em` |
| Casse | `none` (phrase normale) |
| Padding | `12px 20px` (`px-5 py-3`) |
| Border-radius | `12px` (`rounded-xl`) ou `9999px` (`rounded-full`) selon contexte |
| Border | `none` |
| Ombre | `var(--shadow-sm)` |

**États interactifs :**
- **Default** : Fond `#2B211B` ou `#8A5A36`, texte `#FFFFFF`.
- **Hover** : Passage à `#74492A` (`--color-primary-hover`) ou `#3D2F27`.
- **Focus-visible** : `outline: 2px solid #8A5A36; outline-offset: 2px;` (global `src/index.css`).
- **Active** : Légère atténuation / retour visuel immédiat.
- **Disabled** : `opacity-50` + `cursor-not-allowed`.
- **Loading** : Icône `Loader2 animate-spin` + libellé explicite d'attente.

#### Carte Produit (`ProductCard` / Grille Catalogue)

| Champ | Valeur |
|---|---|
| Nom | Carte Article Marketplace |
| Rôle | Présentation synthétique d'un article (photo, état Neuf/Frip, prix FCFA, stock, boutique) |
| Background | `#FFFFFF` (`--color-surface-1`) |
| Couleur texte | `#201F1C` (`--color-text-high`), secondaire `#78716C` (`--color-text-muted`) |
| Taille police | Titre `15px–16px`, prix `16px` tabular |
| Poids police | `600` titre, `700` prix |
| Letter-spacing | `0em` |
| Casse | `none` |
| Padding | `12px–16px` (`p-3` à `p-4`) |
| Border-radius | `16px`–`24px` (`rounded-2xl` / `rounded-3xl`) |
| Border | `1px solid #E7E2D9` (`--color-border`) |
| Ombre | `var(--shadow-sm)`, `hover:shadow-md` sur desktop |

**États interactifs :**
- **Default** : Bordure `#E7E2D9`, visuel `aspect-[4/5]` `object-cover`.
- **Hover** : Ombre élevée `--shadow-md`, léger zoom image (`scale-[1.03]`), bordure accentuée.
- **Focus-visible** : Anneau `2px solid #8A5A36`.
- **Active** : Navigation vers `/market/product/:id`.
- **Disabled** : Badge « Épuisé » (`stockCount === 0`), ajout au panier bloqué.
- **Loading** : `⚠️ NON DÉFINI` (données hydratées via snapshot Firestore / catalogue).

#### Champs de Saisie (`input`, `select`, `textarea`)

| Champ | Valeur |
|---|---|
| Background | `#FFFFFF` (`select` forcé `#FFFFFF` / `#201F1C` pour résilience Windows High-Contrast) |
| Couleur texte | `#201F1C` (`--color-text-high`) |
| Taille police | `16px` forcé sous `640px` (`@media (max-width: 639px)`) pour bloquer le zoom auto iOS Safari, `14px` sur desktop |
| Border | `1px solid #E7E2D9` |
| Border-radius | `12px` (`rounded-xl`) |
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
| **Types autorisés** | Photographies réelles / visuels éditoriaux produits stockés localement (`/assets/...`) ou téléversés de façon authentifiée dans `/assets/uploads/` ou DataURL compressée. |
| **Style** | Lumière naturelle chaude, tons sable/terre/lin, mise en scène atelier ou portée sobre. |
| **Restrictions** | Interdiction de dupliquer la même image sur deux articles distincts du catalogue initial ; interdiction de fallbacks aléatoires hors contexte. |
| **Traitement** | `object-cover` centré, ratios `4:5` ou `1:1` sur fiches produit, overlay gradient sombre uniquement sous texte blanc lisible (`from-[#2B211B]/80`). |

---

### 6.7.11 — Layout

| Champ | Description |
|---|---|
| **Système de grille** | CSS Grid responsive (`grid-cols-2` mobile catalogue, `md:grid-cols-3`, `lg:grid-cols-4`). |
| **Max-width** | `1280px` (`max-w-7xl`) pour la marketplace ; `1440px` max sur bannières vitrine. |
| **Breakpoints** | Tailwind standard : `sm` (`640px`), `md` (`768px`), `lg` (`1024px`), `xl` (`1280px`). |
| **Comportements responsive** | Header desktop complet remplacé sous `md` par barre compacte + `MarketBottomNav` fixe en bas (`pb-24` de dégagement). |
| **Philosophie** | `overflow-x: clip` sur `html, body` pour autoriser le `position: sticky` tout en interdisant le défilement horizontal accidentel. |

---

### 6.7.12 — Do's & Don'ts

#### Do's (7 minimum)
1. **Utiliser `font-mono-tabular` pour tout montant FCFA** — *Pourquoi* : garantit l'alignement vertical des prix dans les paniers et tableaux — *Si non respecté* : chiffres décalés dans les colonnes KPI vendeur/admin.
2. **Conserver `overflow-x: clip` plutôt que `hidden`** — *Pourquoi* : permet aux barres sticky et headers de fonctionner sans scrollbar horizontale — *Si non respecté* : casse la navigation sticky de la vitrine et des filtres.
3. **Maintenir des champs >= `16px` sur mobile** — *Pourquoi* : évite le zoom automatique d'iOS Safari sur les inputs — *Si non respecté* : zoom brutal cassant le cadrage du panier ou de l'assistant IA.
4. **Distinguer visuellement `Neuf` et `Frip`** — *Pourquoi* : les pièces friperie sont des exemplaires uniques (`1 seul`) alors que le neuf gère du stock multiple — *Si non respecté* : confusion acheteur sur la disponibilité.
5. **Respecter les fallbacks `.glass-surface-*` sous `@supports not`** — *Pourquoi* : assure la lisibilité sur navigateurs sans `backdrop-filter` — *Si non respecté* : texte illisible sur fond transparent.
6. **Conserver `prefers-reduced-motion`** — *Pourquoi* : désactive transitions/animations pour les utilisateurs sensibles — *Si non respecté* : inconfort vestibulaire dans les animations Motion.
7. **Utiliser des états vides explicites (0 donnée fictive)** — *Pourquoi* : reflète la réalité métier sans tromper l'utilisateur — *Si non respecté* : fausses commandes ou faux classements Meilleures ventes affichés à tort.

#### Don'ts (7 minimum)
1. **Ne jamais ajouter de valeurs hex arbitraires hors palette** — *Pourquoi* : brise l'identité Argile & Moutarde — *Si non respecté* : interface incohérente type modèle générique bleu/violet.
2. **Ne jamais utiliser `window.alert` / `window.confirm`** — *Pourquoi* : bloqué/inadapté en iframe AI Studio et design mobile — *Si non respecté* : blocage silencieux des confirmations de commande ou suppression.
3. **Ne jamais placer de texte gris muted `#78716C` en petit corps sur fond `#F2E9DA`** — *Pourquoi* : contraste insuffisant — *Si non respecté* : échec WCAG AA.
4. **Ne jamais masquer le bouton `Compte` de la navigation mobile** — *Pourquoi* : empêche l'accès invité aux favoris et à la connexion — *Si non respecté* : perte des articles sauvegardés sur mobile.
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

## Tokens CSS — Quick Start

```css
:root {
  --bg-canvas: #FDFCFB;
  --bg-surface-1: #FFFFFF;
  --bg-surface-2: #F5F3EF;
  --bg-sand: #F2E9DA;
  --bg-umber: #2B211B;
  --color-primary: #8A5A36;
  --color-secondary: #2B211B;
  --color-accent: #C08A2E;
  --color-clay: #7A5B45;
  --color-border: #E7E2D9;
  --color-focus: #8A5A36;
  --text-high: #201F1C;
  --text-medium: #44403C;
  --text-muted: #78716C;
  --z-background: 0;
  --z-default: 1;
  --z-sticky: 100;
  --z-dropdown: 200;
  --z-modal: 300;
  --z-toast: 400;
}
```

---

## Éléments à Définir

- [ ] Formaliser des variables CSS nommées pour les espacements (`--space-*`) et rayons (`--radius-*`) si un design system multi-apps est extrait ultérieurement.
- [ ] Compléter l'état `loading` par squelettes (skeleton cards) lors du premier chargement asynchrone Firestore.
