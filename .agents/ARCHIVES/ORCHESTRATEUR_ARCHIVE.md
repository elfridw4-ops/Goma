# ORCHESTRATEUR — Bibliothèque d'Agents IA & Matrice de Compatibilité

> **Dernière mise à jour :** 24 septembre 2026 (version 4.0).
> **Système de Routage Dynamique :** Pour le routage instantané par intention/mots-clés dans le chat et la matrice de compatibilité exhaustive, se référer au fichier maître **`/.agents/ROUTAGE_ET_COMPATIBILITE_AGENTS.md`**.

Quatre fonctions dans ce fichier :
1. **Index** de tous les agents disponibles, par catégorie (sections 1 à 9, 11, 12).
2. **Chaînes types** : quels agents enchaîner selon la situation (section 0).
3. **Règles d'exécution** quand plusieurs agents se chevauchent : audits (section 10),
   conception/construction (section 13), intégrations partageant le consentement (section 14).
4. **Matrice de Routage Rapide** : aiguillage direct vers `ROUTAGE_ET_COMPATIBILITE_AGENTS.md`.

La section 15 liste les **incohérences détectées** entre fichiers — à trancher, pas à corriger en silence.

> ⚠️ Numérotation : les sections 1 à 10 gardent leur numéro d'origine car d'autres fichiers y
> renvoient (`AGENT-CONTRAT-LOGIQUE.md` et `Agents-audit-panel-admin.md` citent « section 10 »).
> Les nouvelles catégories sont ajoutées à partir de la section 11. Ne pas renuméroter.

---

## Comment lire cet index

Chaque agent est **scopé à un domaine précis**. Ne pas activer deux agents qui se chevauchent
sur le même périmètre dans la même session sans arbitrer lequel prévaut (section 10 pour les
audits, section 13 pour la conception/construction).

**RÈGLE MAÎTRESSE DE PLANIFICATION & VALIDATION (HUMAN-IN-THE-LOOP) :**  
Dès qu'une tâche complexe ou nécessitant un plan est sollicitée, **aucun code ne doit être produit immédiatement**. L'assistant génère un plan `.md` dans le répertoire `/plans/` (suivant `plans/TEMPLATE_PLAN.md`) avec une zone d'arbitrage et de décision utilisateur réservée. L'assistant s'arrête dans le chat et attend le feu vert explicite de l'utilisateur avant d'engager toute modification.

Les fichiers `Agents_*.md` de design commencent par un bloc **AGENT PROTOCOL** avec une phrase de
confirmation obligatoire ; les fichiers `AGENT-*.md` fonctionnent par phases bloquées par validation.

---

## 0. Chaînes types — quel agent, dans quel ordre

| Situation | Chaîne recommandée |
|---|---|
| **Nouveau projet depuis zéro** (vitrine, SaaS, e-commerce, portfolio, outil — hors panel admin) | `AGENT-NOMMAGE` (Partie A, si le nom reste à trouver) → `Agents_Direction_Artistique` (Mode A, cadrage) → `Agents_Bibliotheque_Palettes` + `Agents_Bibliotheque_Typographies` → `Agents_Design_Reference` (si refs) → `Agents_Conception_Site_Immersif` (site vitrine/landing/marketing) ou `Agents_General_Immersif` (SaaS, e-commerce, blog/média, outil) ; portfolio et catalogue produit : l'un ou l'autre, choisi au cadrage — document « Conception [NOM] » ; jamais les deux sur un même projet (section 13, point 8) → `Agents_Conception_Backend` si le projet a un backend (ses entités doivent correspondre au contenu défini côté front) → construction via `AGENT-CORE` + modules (section 11) → `Agents_Standards_Interface_Web` (Mode CRÉATION) → `Agents_Revue_Code` → audits (section 10) → `Agents_Deployment_Instructions` → `REFERENCEMENT` + `LLMS-TXT`. `Documentation_Architect` tourne en continu. |
| **Refonte visuelle d'un projet existant** | `Agents_Refonte_Complete` seul pilote la séquence (il appelle DA, Palettes, Typos, Traitement_Visuel, Standards, Revue, Commentaire, Debug). Ne pas lancer `Agents_General_Immersif` dessus. |
| **Ajustement ponctuel** (une seule dimension : couleurs, un bug, un commentaire) | Le fichier spécialisé seul (`Agents_Bibliotheque_Palettes`, `Agents_Debug_Correction`, etc.). `Agents_Refonte_Complete` ne s'active pas. |
| **Logo** | `AGENT-NOMMAGE` Partie B — exige palette ET typo déjà verrouillées (sinon renvoi vers les deux bibliothèques). |
| **Vidéo IA (hero, boucle, transition)** | `Agents_Generation_Video_IA` — produit des prompts uniquement, jamais un générateur embarqué dans le projet livré. |
| **Panel admin** | Conception : `Agents-conception-panel-admin-client`. Audit : `Agents-audit-panel-admin`. |
| **Backend / API d'un projet** | `Agents_Conception_Backend` (document « Conception backend [NOM] »), puis `Agents_Revue_Code` → `AUDIT-SECURITE` (Backend) sur le code produit. Paiement ouest-africain : renvoi obligatoire vers `Agents_Integration_Fedapay`. |
| **Paiement FedaPay** | `Agents_Integration_Fedapay` (source unique) ; tarifs = §18 de ce fichier. |
| **Analytics / Clarity / Resend / Feedback** | Voir section 14 (consentement partagé). |
| **Avant livraison / mise en prod** | Les 3 audits de la section 10, dans l'ordre, puis `Agents_Deployment_Instructions`. |

---

## 1. Gouvernance / Meta (à lire avant les autres)

| Fichier | Rôle | Statut |
|---|---|---|
| `ROUTAGE_ET_COMPATIBILITE_AGENTS.md` | Matrice de routage instantané par intention/mots-clés dans le chat et règles de compatibilité | ✅ Nouveau document maître (v4.0) |
| `AGENTS.md` | Charte opérationnelle générale — raisonnement, documentation, protocoles spéciaux (rebranding, modèles IA, mobile, données de dev) | ✅ Aligné sur `Documentation_Architect` le 20/09/2026 (16 documents obligatoires, renvoi charte → Section 6.7) — voir section 15, point 2 |
| `CLAUDE.md` | Routage des sessions Claude Code : charge `AGENT-CORE.md` puis le module selon la demande | Ne route que la bibliothèque de prompts (section 11) — les agents des autres sections ne sont pas référencés |
| `ORCHESTRATEUR.md` | Ce fichier — index complet, chaînes types et arbitrage d'audits | — |
| `Documentation_Architect.md` | Agent documentaliste (v3.0, 2026-08-01) — doc vivante, matrice de dépendances, audit pré-export | Références croisées incohérentes avec `AGENTS.md` — voir section 15, point 2 |
| `AUDIT-COHERENCE.md` | Audit des incohérences de texte/terminologie/format dans le code et l'UI | Commandes : `audit:cohérence`, `audit:cohérence [dossier]`, `audit:cohérence --type [type]` — voir section 10 |

## 2. Code — Architecture, Qualité, Revue, Debug

| Fichier | Rôle |
|---|---|
| `Agents_Conception_Backend.md` | Architecte backend : document « Conception backend [NOM] » en 10 blocs obligatoires (architecture, modèle de données réel, endpoints, auth/rôles, intégrations, logique métier, sécurité, performance, déploiement, tests). Stack adaptée à l'échelle (jamais PostgreSQL + MongoDB « par sécurité »), paiement renvoyé vers FedaPay, entités alignées sur le front, déploiement renvoyé vers `Agents_Deployment_Instructions`. Mis à jour juillet 2026 |
| `Agents_Revue_Code.md` | Revue de code senior — À MODIFIER ABSOLUMENT / SOUHAITÉ / FACULTATIF, jamais de préférence de style bloquante |
| `Agents_Debug_Correction.md` | Debug — cause racine obligatoire, fix minimal, jamais de correction de symptôme |
| `Agents_Commentaire_Code.md` | Documentation du code — commente le pourquoi, jamais le quoi, ne touche jamais à la logique |
| `Antigravity_Analysts.md` | Audit projet complet en 4 phases (Reconnaissance → Inspection → Diagnostic → Restitution) — voir section 10 |
| `AUDIT-SECURITE.md` | Audit sécurité applicatif — sous-prompts Global/Frontend/Backend, score /100, grille de gravité fixe — voir section 10 |
| `AGENT-CONTRAT-LOGIQUE.md` | Intégrité intention↔implémentation — audit rétroactif + contrat préventif. Invocation manuelle uniquement (`logique:audit` / `logique:contrat` / `logique:verifier`), aucun déclencheur automatique — voir section 10 |

## 3. Design / Direction Artistique / Motion

| Fichier | Rôle |
|---|---|
| `Agents_Direction_Artistique.md` | DA senior — Mode A (projet neuf) / Mode B (projet existant), 2 passes (brainstorm + critique), 3 looks génériques proscrits + 4e look émergent (3ter), catalogue de techniques signature (4.4bis, **31 entrées**, extensible, plancher : au moins 1 par projet), gate de livraison avec preuves |
| `Agents_Bibliotheque_Palettes.md` | Palettes nommées par tonalité (7 familles), anti-répétition inter-projets, sur-mesure (Section 5) après filtrage explicite |
| `Agents_Bibliotheque_Typographies.md` | Pairings typographiques nommés, croisés avec les palettes ; champ Source obligatoire pour toute nouvelle entrée ; dette de vérification des anciennes entrées (3bis) |
| `Agents_Design_Reference.md` | Analyse UI/UX/Motion d'une référence externe — 18 sections, fait observé vs hypothèse, généralisation du principe (jamais copie littérale) |
| `design_reference_langchain-megamenu.md` | Réf analysée (vidéo) — nav pill qui s'élargit avant de dérouler un mega menu, stagger par item, palette noir/blanc/gris |
| `design_reference_fitness-dashboard.md` | Réf analysée (vidéo) — dashboard mobile dark, un seul accent réservé à un point focal, morph card → bottom sheet |
| `Agents_Traitement_Visuel.md` | Détourage, compositing, fonds génératifs (bibliothèque d'effets, Section 5, extensible), prompts de génération d'image (1bis) |
| `Agents_Standards_Interface_Web.md` | Checklist comportement/accessibilité/performance/contenu — Mode CRÉATION ou Mode AUDIT, classification [CRITIQUE]/[AMÉLIORATION] |
| `Agents_General_Immersif.md` | Conception d'un projet depuis zéro (tout type, hors panel admin et refonte) → document « Conception [NOM] » : palette, typo, chorégraphie, prompts d'image A/B, technique signature. Couvre les projets hors vitrine/landing/marketing (SaaS, e-commerce, portfolio, blog/média, outil fonctionnel) ; `portfolio` et `catalogue produit` partagés avec `Agents_Conception_Site_Immersif`. Version élargie (sept. 2026) : plancher de technique signature, détection des briques fonctionnelles, deux prompts d'image par visuel. Ne s'active jamais sur le même projet que `Agents_Conception_Site_Immersif` (répartition validée le 20/09/2026, section 13 point 8) |
| `Agents_Conception_Site_Immersif.md` | Conception de sites vitrine/landing/marketing, plus `portfolio` et `catalogue produit` (partagés avec `Agents_General_Immersif`), sans plancher de technique signature, sans détection des briques fonctionnelles, un seul prompt d'image par visuel. Sa banque de patterns (4bis) a 5 entrées propres aux vitrines, absentes de `Agents_General_Immersif` (normal depuis la répartition). Une variante retenue y est ajoutée « immédiatement » (règle conservée par Hora le 20/09/2026, différente de `General_Immersif` et `Direction_Artistique` qui exigent la validation). Citée, avec `General_Immersif`, par `Agents_Conception_Backend` et `Agents_Generation_Video_IA` |
| `Agents_Refonte_Complete.md` | Chef d'orchestre de la refonte visuelle complète (projet entier ou page ciblée) — test de non-reconnaissance, lots, gate interne, fiche de décisions verrouillées |
| `Agents_Generation_Video_IA.md` | Prompts de génération vidéo (Veo 3 / Omni Flash) — asset statique livré par Hora, jamais d'appel API vidéo en runtime, durée ≤ 10 s |
| `Directives_Recreation_Templates.md` | 3 gabarits de recréation à slots : page « en construction », hero produit à titre géant, hero portfolio duotone + cercle |

## 4. Panel Admin

| Fichier | Rôle |
|---|---|
| `Agents-audit-panel-admin.md` | Audit d'un panel admin existant — fonctionnel + sécurité (contrôle d'accès uniquement) + design/UX par inférence, 5 étapes |
| `Agents-conception-panel-admin-client.md` | Conception d'un panel admin from scratch pour client non-développeur — socle commun + modules sectoriels, vérification de faisabilité (2.8) |
| `AGENT-FEEDBACK.md` | Système de feedback utilisateur + panel admin dédié (statuts, filtres, accès protégé côté serveur) |

## 5. Intégrations tierces

| Fichier | Rôle |
|---|---|
| `AGENT-ANALYTICS-GA4.md` | Audit + intégration GA4, Consent Mode v2, dashboard interne — voir section 14 |
| `AGENT-CLARITY.md` | Audit + intégration Microsoft Clarity (session replay/heatmap) — voir section 14 |
| `AGENT-EMAIL-RESEND.md` | Audit + intégration Resend (transactionnel + marketing) — voir section 14 |
| `Agents_Integration_Fedapay.md` | Intégration FedaPay — n'utilise QUE le document + la doc officielle, interdiction des patterns Stripe. Contient les tarifs (§18) et la couverture géographique (§19), mis à jour le 13/09/2026 |

## 6. SEO / GEO / Contenu

| Fichier | Rôle |
|---|---|
| `REFERENCEMENT.md` | Checklist SEO/GEO transverse — technique, on-page, Open Graph, données structurées, GEO, rapport d'audit imposé |
| `Agentic-browsing.md` | Génération des fichiers d’« agentic browsing » (llms.txt + WebMCP)|

> `prompts-site-complet.md`, listé dans la version du 15/07/2026, n'est plus dans le Project — sa fonction
> est couverte par `AGENT-PROMPTS.md` / `AGENT-CORE.md` + modules (section 11). À confirmer — section 15, point 8.

## 7. Légal / Licences

| Fichier | Rôle | Statut |
|---|---|---|
| `AGENT-LICENCES.md` | Licences de code + documents produit (CGU/CGV/EULA/confidentialité), cadre OAPI/Bangui + OHADA + APDP (loi n°2017-20) | ⚠️ Placeholder `[STRUCTURE]` non renseigné — section 15, point 7 |

## 8. Déploiement

| Fichier | Rôle |
|---|---|
| `Agents_Deployment_Instructions.md` | Génère `deployment_guide.md` en autonomie à partir du scan du projet, zéro question sauf info indéductible — **propriétaire du contenu réel** de ce document (`Documentation_Architect` lui délègue) |

## 9. Stratégie / Business

| Fichier | Rôle | Statut |
|---|---|---|
| `AGENT-STRATEGIE-PRICING.md` | Challenger SaaS/PM/UX/Pricing — Étape 0 auto-détection via le code, formats [COURT]/[COMPLET], benchmarks passés par recherche web ou marqués non vérifiés, renvoi vers `AUDIT-COHERENCE.md` si contradiction de pricing. Dépend de `Agents_Integration_Fedapay.md` §18 pour les frais réels | ⚠️ Placeholder `[STRUCTURE]` — section 15, point 7 |

---

## 10. Orchestration — les 3 agents d'audit

`Antigravity_Analysts.md`, `AUDIT-SECURITE.md` et `AUDIT-COHERENCE.md` auditent le même
projet à des niveaux différents et se chevauchent partiellement (ex : secrets en clair vérifiés
par `Antigravity_Analysts` ET `AUDIT-SECURITE`). Règles ci-dessous — aucune des 3 n'est
court-circuitée, chacune garde ses propres gates de validation internes.

### Ordre d'exécution obligatoire

**1. `Antigravity_Analysts.md` — toujours en premier.**
Vue d'ensemble large et peu coûteuse : architecture, dépendances, qualité, sécurité de surface.
Sert de carte du projet pour les deux agents suivants.

**2. `AUDIT-SECURITE.md` — en second, sur ce que Antigravity a signalé sécurité.**
Reprend chaque point sécurité soulevé en phase 1 et va plus loin (SSTI, IDOR, BFLA, etc.).
Choisir Global/Frontend/Backend selon la règle déjà définie dans ce fichier. Ne pas relancer
Antigravity_Analysts après coup pour la sécurité — l'audit dédié est strictement plus profond.

**3. `AUDIT-COHERENCE.md` — toujours en dernier.**
Corrige libellés/messages une fois le code fonctionnel et sécurisé stabilisé. Corriger une
faille de sécurité change souvent le texte affiché (ex : message d'erreur trop verbeux) —
faire la cohérence avant obligerait à la refaire après.

### Règle de précédence en cas de contradiction

**Sécurité > Fonctionnel/Architecture > Cohérence de texte.**

- `AUDIT-SECURITE` gagne toujours sur `AUDIT-COHERENCE` — jamais harmoniser un message
  d'erreur d'une façon qui réintroduit une fuite d'info (ex : réunifier « email inconnu » et
  « mot de passe incorrect » casserait la protection anti-énumération déjà couverte par l'audit
  sécurité).
- `Antigravity_Analysts` gagne sur `AUDIT-COHERENCE` pour tout ce qui touche architecture/config.
- Si `Antigravity_Analysts` et `AUDIT-SECURITE` se contredisent sur un même finding :
  `AUDIT-SECURITE` prévaut — seul des deux à appliquer une grille de gravité fixe et
  une exigence de preuve fichier+ligne.

### Règle anti-doublon

Jamais les 3 en parallèle sur le même périmètre dans la même session. Un finding qui apparaît
dans 2 rapports (ex : secret exposé signalé par Antigravity ET l'audit sécurité) n'est traité
qu'une fois, au niveau de l'agent le plus profond concerné.

### Cas où un seul agent suffit

- Petit projet, premier passage, rien de sensible → `Antigravity_Analysts` seul peut suffire.
- Après intégration paiement/webhook/auth → `AUDIT-SECURITE` obligatoire.
- Avant livraison client / mise en prod → les 3, dans l'ordre ci-dessus, systématiquement.

### Annonce avant de lancer la séquence

```
ORCHESTRATEUR AUDITS — séquence prévue :
1. Antigravity_Analysts.md
2. AUDIT-SECURITE.md (Global/Frontend/Backend — préciser lequel)
3. AUDIT-COHERENCE.md
Attendre validation de chaque rapport avant de passer à l'agent suivant.
```

### Agent complémentaire — AGENT-CONTRAT-LOGIQUE.md (optionnel, invocation manuelle)

Contrairement aux 3 agents ci-dessus, `AGENT-CONTRAT-LOGIQUE.md` ne fait jamais partie de la
séquence automatique — il n'a aucun déclencheur par mot-clé et s'invoque explicitement
(`logique:audit`). Utile en particulier après une phase où des fonctionnalités ont été
ajoutées sans définition de structure préalable.

Si l'utilisateur choisit de l'inclure dans un audit complet :
- Le lancer **après `Antigravity_Analysts.md`** (qui sert de carte du projet) et **avant
  `AUDIT-COHERENCE.md`** (corriger un écart de logique change souvent le texte affiché,
  même raisonnement que pour la séquence sécurité → cohérence).
- Indépendant de `AUDIT-SECURITE.md` — les deux peuvent tourner dans l'ordre qui
  arrange, sauf si un écart trouvé ici a une implication sécurité, auquel cas la règle de
  précédence habituelle s'applique (Sécurité > Fonctionnel > Cohérence).
- Ne pas le lancer en même temps que `Agents-audit-panel-admin.md` sur le panel admin : traiter le
  panel via ce dernier et scoper `logique:audit` au reste du projet.

### Audits périphériques (hors séquence des 3, périmètres distincts)

| Agent | Périmètre | Quand |
|---|---|---|
| `Agents-audit-panel-admin.md` | Panel admin uniquement (fonctionnel + contrôle d'accès + UX) | Avant livraison d'un projet avec back-office. Renvoie les autres failles vers `AUDIT-SECURITE` en une ligne |
| `Agents_Standards_Interface_Web.md` (Mode AUDIT) | Comportement/accessibilité/perf/contenu du front | Après une construction, ou sur un front existant. Rapport d'abord, correction seulement sur validation |
| `REFERENCEMENT.md` | SEO/GEO/données structurées | Avant mise en production, après stabilisation du contenu et des routes |

---

## 11. Bibliothèque de prompts de construction (AGENT-CORE + modules)

Charger **`AGENT-CORE.md` en premier**, puis le module qui correspond à la demande (routage dans `CLAUDE.md`).
`AGENT-CORE.md` impose le protocole ÉTAPE 0 (sauvegarde) → 1 (audit) → 2 (conception) → 3 (proposition, validation
explicite) → 4 (implémentation), le mot de restauration `RESTAURER VERSION_PRÉCÉDENTE` et les règles de fusion CAS A/B/C.

| Fichier | Prompts couverts |
|---|---|
| `AGENT-CORE.md` | Protocole, interdictions/obligations, fusion de prompts, table de sélection |
| `AGENT-NAV.md` | `nav-header`, `nav-mobile`, `nav-breadcrumb`, `nav-sidebar`, `nav-pagination` |
| `AGENT-PAGES.md` | `page-home`, `page-about`, `page-contact`, `page-blog-list`, `page-article`, `page-category`, `page-search`, `page-profile`, `page-dashboard`, `page-settings`, `page-legal` |
| `AGENT-ECOM.md` | `ecom-product`, `ecom-catalog`, `ecom-cart`, `ecom-checkout`, `ecom-confirmation`, `ecom-tracking`, `ecom-wishlist`, `ecom-compare` |
| `AGENT-AUTH.md` | `auth-login`, `auth-register`, `auth-forgot`, `auth-verify`, `auth-onboarding` |
| `AGENT-UI.md` | `ui-hero`, `ui-testimonials`, `ui-faq`, `ui-team`, `ui-logos`, `ui-stats`, `ui-features`, `ui-pricing`, `ui-blog-preview`, `ui-banner`, `ui-modal`, `ui-toast`, `ui-cookie`, `ui-chat` |
| `AGENT-EMAIL.md` | `email-welcome`, `email-order`, `email-reset`, `email-cart`, `email-newsletter`, `email-invoice` |
| `AGENT-PERF.md` | `perf-skeleton`, `perf-maintenance`, `perf-500`, `perf-403` |
| `AGENT-FOOTERS.md` | `footer-minimal`, `-columns`, `-mega`, `-newsletter`, `-sitemap`, `-sticky`, `-cta`, `-social` |
| `AGENT-LP.md` | `lp-lead-gen`, `-click-through`, `-sales`, `-squeeze`, `-splash`, `-webinar`, `-thank-you`, `-launch`, `-pricing`, `-portfolio`, `-404`, modificateurs `lp-mod-short` / `lp-mod-long` |
| `AGENT-FORMS.md` | `table-data`, `form-data` + formulaires avancés (règles absolues JAMAIS/TOUJOURS, `form-conditional`, `-wizard`, `-survey`, `-reservation`, `-import`, `-admin`, `-signature`) |
| `AGENT-DENSE.md` | Versions détaillées D1–D10 (`nav-header`, `page-home`, `ecom-checkout`, `auth-onboarding`, `page-dashboard`, `lp-sales`, `ecom-product`, `auth-login`+`register`, `form-wizard`, `lp-lead-gen`) — remplacent les versions courtes pour un projet en production ou à fort enjeu |
| `AGENT-PROMPTS.md` | Version monolithique historique de la même bibliothèque (densifiés D1–D6 seulement, v1.2) — doublon des fichiers ci-dessus, voir section 15, point 6 |

---

## 12. Branding / Nommage

| Fichier | Rôle |
|---|---|
| `AGENT-NOMMAGE.md` | Partie A : nommage vérifié par recherche web (jamais « disponible » seul — « aucune occupation trouvée »). Partie B : deux prompts de logo (A fidèle à la charte, B anti-générique), 300+ mots chacun. Le dépôt de marque OAPI reste hors périmètre → `AGENT-LICENCES.md` |

---

## 13. Précédence entre agents de conception et de construction

Ordre de résolution en cas de conflit :

1. **Le brief client explicite prime** sur les défauts des agents (règle 6 de `Agents_Direction_Artistique`), y compris s'il demande un des looks génériques — exécution irréprochable exigée.
2. **Hiérarchie de construction** (`AGENT-CORE` Règle 4) : Sécurité > Accessibilité > Performance > Design system > Convention du prompt. Le conflit est signalé, jamais résolu en silence.
3. **Sous `Agents_Refonte_Complete`**, le Mode B de `Agents_Direction_Artistique` (« toute nouvelle page dérive du système existant ») est **suspendu** : c'est le test de non-reconnaissance (Refonte 5bis) qui prévaut, la refonte visuelle étant précisément de sortir du système existant. Sans refonte, Mode B s'applique normalement. ✅ Clause écrite le 20/09/2026 dans `Agents_Refonte_Complete` (Section 3ter) et `Agents_Direction_Artistique` (Section 2ter).
4. **Palette et typo** : toujours piocher dans les deux bibliothèques d'abord, en listant 2-3 candidats écartés avant de passer au sur-mesure. Exception : conservation explicite demandée (refonte).
5. **Technique signature** : une seule, verrouillée avec l'ADN visuel et validée par un retour explicite de Hora (`Direction_Artistique` règle 9). Son quota est **distinct** des ≥ 2 techniques `Agents_Traitement_Visuel` d'une refonte, sauf recoupement si la signature est n°8 ou n°9 du catalogue.
6. **Performance** : le palier « Ultra-dynamique » (GSAP + Lenis + Three.js) a un coût réel sur mobile bas de gamme et connexion variable — jamais proposé par défaut, profilage obligatoire avant déploiement (`Agents_General_Immersif` 3/3bis, `Agents_Standards_Interface_Web` §6).
7. **Marque existante** : extraire et respecter l'identité réelle — ne jamais substituer une palette de bibliothèque à une identité déjà en place, sauf refonte demandée explicitement.
8. **Fichiers à ne pas confondre** : `Agents_General_Immersif` (depuis zéro, hors vitrine) ≠ `Agents_Refonte_Complete` (existant) ≠ `Agents-conception-panel-admin-client` (usabilité d'un back-office). Mutuellement exclusifs sur un même périmètre. `Agents_Conception_Site_Immersif` et `Agents_General_Immersif` **n'interviennent pas sur le même type de projet** (décision de Hora, répartition validée le 20/09/2026) : `Agents_Conception_Site_Immersif` = sites vitrine/landing/marketing ; `Agents_General_Immersif` = les autres types (SaaS, e-commerce, portfolio, blog/média, outil fonctionnel). Clause de périmètre écrite dans les deux fichiers. **Exception décidée par Hora (20/09/2026) : `portfolio` et `catalogue produit` sont couverts par les deux fichiers** — un seul des deux par projet, choisi au cadrage (lecture à confirmer : jamais les deux sur le même projet).
9. **Anti-générique global** : gradient indigo→violet et squircle + icône abstraite (logos), Cream & Terracotta / Dark & Acid / Broadsheet / Bento+Glass+Kinetic (interfaces) — à signaler avant de les écarter, sauf demande explicite.
10. **Données** : zéro donnée inventée en production (`AGENTS.md` §IX). Contenu fictif toléré uniquement dans un document de conception, avec bannière (`Agents_General_Immersif` §6).

---

## 14. Coordination transverse — consentement, email, paiement

**Un seul état de consentement fait autorité par projet.** Concerne `AGENT-ANALYTICS-GA4`, `AGENT-CLARITY`, `AGENT-EMAIL-RESEND` (marketing).

- Le **premier agent traité devient propriétaire** du gestionnaire de consentement, conçu de façon partageable (structure générique).
- Avant d'écrire dans un fichier d'injection (layout racine, point d'entrée), vérifier son état : ne jamais écraser l'intégration de l'autre agent.
- La bannière elle-même relève de `ui-cookie` (`AGENT-UI.md`) — GA4/Clarity ne la créent pas.
- Le dashboard analytics interne créé par GA4 doit être exclu du tracking Clarity (données business à l'écran).
- Emails **transactionnels** : pas de consentement marketing. Emails **marketing** : opt-in + désabonnement dans chaque envoi. Ne jamais confondre.
- `AGENT-FEEDBACK` notifie via Resend s'il est déjà intégré, pas de second système d'envoi. Rate limiting existant réutilisé avant d'en créer un.
- Retrait de consentement : doit couper GA4 **et** Clarity simultanément (test QA des deux agents).

**Paiement.** `Agents_Integration_Fedapay` est la source unique ; `AGENT-STRATEGIE-PRICING` y lit les frais réels (§18), `AUDIT-SECURITE` y vérifie la signature des webhooks, `ecom-checkout` (`AGENT-DENSE` D3) ne fait jamais confiance au retour client du SDK.

**Documentation.** `Documentation_Architect` reste source unique de la structure `docs/` ; il délègue le contenu de `deployment_guide.md` à `Agents_Deployment_Instructions`.

---

## 15. Points ouverts — incohérences détectées (20/09/2026)

Constats vérifiés dans les fichiers du Project. Les points marqués ✅ ont été traités ; les autres attendent un arbitrage ou une correction.

| # | Constat | Fichiers | À trancher |
|---|---|---|---|
| 2 | ✅ **Traité 20/09/2026, en faveur de `Documentation_Architect`** : `AGENTS.md` corrigé (16 documents obligatoires au lieu de 17 ; renvoi charte → Section 6.7 au lieu de 6.8). `AGENTS.md` n'étant plus dans le Project, la version corrigée est reconstituée à partir de la version fournie dans la conversation — à remettre dans le Project | `AGENTS.md` | Remettre le fichier corrigé dans le Project |
| 3 | ✅ **Traité et validé par Hora le 20/09/2026** : « 14 points » corrigé en « 15 points » dans `Agents_Refonte_Complete` ; Section 3ter ajoutée (Mode B de DA suspendu sous refonte) ; clause miroir dans `Agents_Direction_Artistique` (Section 2ter + Passe 0) | `Agents_Refonte_Complete.md`, `Agents_Direction_Artistique.md` | — |
| 4 | ✅ **Traité 20/09/2026** — répartition des deux fichiers immersifs validée : clause de périmètre écrite dans `Agents_Conception_Site_Immersif` (règle 5, champ 3, Section 9) et `Agents_General_Immersif` (protocole, règle 3 et 5, champs 3 et 8, Sections 1, 3quinquies, 4, 9, 10, 11, pied de page) ; `Agents_Conception_Backend` (règle 10, champ 9, §7, checklist) et `Agents_Generation_Video_IA` (§1, 5, 7) citent maintenant les deux fronts ; règle d'ajout à la banque de patterns conservée « immédiatement » dans `Agents_Conception_Site_Immersif` ; les 5 patterns propres aux vitrines restent dans ce fichier, rien à transférer | 4 fichiers immersifs/backend/vidéo | — (cas limite `portfolio` / `catalogue produit` tranché : couverts par les deux fichiers, section 13 point 8) |
| 5 | Références citées mais **absentes du Project** : `design_reference_europa-vin-typo-geante`, `_statue-rouge-portfolio` (Directives_Recreation_Templates) ; `_sultan-karimi`, `_jason-martin` (Traitement_Visuel §4) ; `_african-journey-foret`, `_bazil-portfolio`, `_hero-mode-violet-titre-coupe`, `_hero-neon-vert-laser` (General_Immersif §11.2, Traitement_Visuel §5) ; `module-prompt-standards.md` (Direction_Artistique, Design_Reference). Seuls `langchain-megamenu` et `fitness-dashboard` sont présents | plusieurs | ⏸ Reporté à la demande de Hora (20/09/2026) : les rattacher au Project ou retirer les renvois |
| 6 | ✅ **IDs des formulaires avancés ajoutés le 20/09/2026** à la table de sélection d'`AGENT-CORE` (`form-conditional`, `-wizard`, `-survey`, `-reservation`, `-import`, `-admin`, `-signature`). **Reste ouvert (laissé de côté à ta demande)** : `AGENT-PROMPTS.md` double `AGENT-CORE` + modules et est plus ancien (densifiés D1–D6 v1.2 contre D1–D10 v1.3 dans `AGENT-DENSE`) ; sa table de sélection n'a pas les 7 IDs ; `CLAUDE.md` décrit la table comme « trigger → ID → module » alors qu'elle n'a pas de colonne module ; le déclencheur « multi-étapes » figure encore sur `form-data` et recoupe `form-wizard` | `AGENT-PROMPTS.md`, `AGENT-CORE.md`, `CLAUDE.md` | Archiver `AGENT-PROMPTS` ? Retirer « multi-étapes » de `form-data` ? |
| 7 | ✅ « Des » = Hora (même personne), plus d'incohérence à traiter. Reste : placeholder `[STRUCTURE]` non renseigné | `AGENT-LICENCES.md`, `AGENT-STRATEGIE-PRICING.md` | Renseigner le nom de la structure |
| 8 | `prompts-site-complet.md` (index du 15/07) absent du Project | — | Supprimé volontairement (remplacé par `AGENT-PROMPTS`/`AGENT-CORE`) ? |
| 9 | Résidus de collage (texte dupliqué en milieu de phrase) : `Agents_Direction_Artistique` 4.4bis n°13, n°28, n°29 ; `Agents_Traitement_Visuel` §5 (Liquid Glass, Argile, Brutalisme tactile). Ce dernier renvoie aussi à une « alerte en tête de section » absente du texte | `Agents_Direction_Artistique.md`, `Agents_Traitement_Visuel.md` | Nettoyer |
| 10 | Palette « Balcon & Tulipe » : Texte `#84BF04` est nommé « brun-vert » mais c'est un vert vif ; sur le fond `#EDE8DE` le contraste est probablement très insuffisant (à mesurer) | `Agents_Bibliotheque_Palettes.md` | Corriger le HEX avant tout usage |
| 11 | `REFERENCEMENT.md` §7 : le bloc ```` ```markdown ```` n'est pas refermé, la §8 « Interdits formels » s'affiche dans le bloc de code. Section accessibilité dupliquée (§1.3 et §2) | `REFERENCEMENT.md` | Corriger la mise en forme |
| 12 | `Agents_Integration_Fedapay` : le SDK React apparaît en §11 et en §22 (« remplacement §11 ») — doublon | `Agents_Integration_Fedapay.md` | Supprimer §11 ? |
| 13 | Le catalogue de techniques signature compte 31 entrées, pas 24 comme dans les notes de travail | `Agents_Direction_Artistique.md` | Mettre les notes à jour |
| 14 | `Agents_Conception_Backend` n'a pas de gate de livraison à preuves (checklist déclarative seulement, contrairement à `Agents_Direction_Artistique`, `Agents_General_Immersif`, `Agents_Refonte_Complete`, `Agents_Generation_Video_IA`). Il ne renvoie ni vers `AUDIT-SECURITE`, ni vers `AGENT-EMAIL-RESEND`, ni vers `AGENT-CONTRAT-LOGIQUE` (Mode CONTRAT, utilisable pour son bloc « Logique métier critique »), ni vers `AGENT-ANALYTICS-GA4` | `Agents_Conception_Backend.md` | Ajouter un gate et ces renvois ? |
| 15 | Dans `Documentation_Architect` lui-même : le template de la charte (§6.7) cite « 6.8.1 → 6.8.13 » pour des sous-sections numérotées 6.7.1 → 6.7.13. Non corrigé (le fichier est désormais la référence, correction à valider) | `Documentation_Architect.md` | Corriger en 6.7.1 → 6.7.13 ? |
