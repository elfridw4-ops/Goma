# 🧭 ROUTAGE ET MATRICE DE COMPATIBILITÉ DES AGENTS & WORKFLOWS

> **Version :** 4.0.0 — Système Unifié de Routage Intelligent  
> **Dernière mise à jour :** 24 septembre 2026  
> **Statut :** Document de Référence et d'Autorité Opérationnelle pour l'Assistant IA  
> **Localisation :** `/.agents/ROUTAGE_ET_COMPATIBILITE_AGENTS.md`

---

## 🎯 OBJECTIF DU SYSTÈME DE ROUTAGE

À chaque message, prompt ou instruction envoyé par l'utilisateur (qu'il s'agisse d'un mot-clé direct, d'une commande formalisée ou d'une demande en langage naturel), l'assistant IA consulte **immédiatement** cette matrice de routage pour :
1. **Identifier l'intention exacte** et le domaine d'intervention.
2. **Activer l'agent primaire adéquat** et les agents secondaires requis.
3. **Exécuter le workflow méthodologique dédié** (issu de `/.agents/workflows/`).
4. **Appliquer l'ordre de précédence et les règles d'anti-collision** entre agents.
5. **Produire le livrable normé** attendu sans hallucination ni supposition.

---

## 🗺️ TABLEAU MAÎTRE DE ROUTAGE PAR INTENTIONS & DEMANDES

Ce tableau mappe toute demande utilisateur vers la procédure stricte à exécuter.

| # | Type de demande / Déclencheurs utilisateur | Agent(s) Responsable(s) | Workflow / Fichier source | Procédure d'exécution exacte |
|---|---|---|---|---|
| **1** | **Audit Frontend / Audit Sécurité Client / XSS / DOM / Tokens**<br>*« Fais un audit frontend », « auditeur front-end », « vérifie la sécurité du client », « analyse les failles UI/DOM »* | `AUDIT-SECURITE.md` *(Sous-prompt Frontend)* + `Antigravity_Analysts.md` *(Axe 3 Sécurité & Axe 7 A11y)* | `/.agents/AUDIT-SECURITE.md`<br>`/.agents/workflows/w-security-audit.md` | 1. Scanner le DOM, `innerHTML`, `dangerouslySetInnerHTML`, `eval()`, gestion des tokens dans `localStorage`/`sessionStorage`, fuites de secrets dans le bundle client, configuration CORS.<br>2. Appliquer la grille de gravité (Critique, Haute, Moyenne, Faible) avec preuve `fichier:ligne`.<br>3. Calculer le score de sécurité Frontend /100. |
| **2** | **Audit Backend / API / Base de données / Auth / Rôles**<br>*« Fais un audit backend », « vérifie la sécurité API », « audit de la base de données », « contrôle les rôles et permissions »* | `AUDIT-SECURITE.md` *(Sous-prompt Backend)* + `Agents_Conception_Backend.md` | `/.agents/AUDIT-SECURITE.md`<br>`/.agents/workflows/w-security-audit.md` | 1. Inspecter routes API, middlewares d'authentification, contrôles d'accès RBAC/BFLA, injections SQL/NoSQL, validation des payloads, signatures webhooks, secrets serveurs.<br>2. Tracer le flux de données de la requête HTTP à la DB.<br>3. Fournir les correctifs minimaux sécurisés. |
| **3** | **Audit Global / Vue 360° du Projet / Santé complète**<br>*« Fais un audit complet », « analyse tout le projet », « check-up global », « diagnostic d'ensemble »* | **Séquence Ordonnée :**<br>1. `Antigravity_Analysts.md`<br>2. `AUDIT-SECURITE.md` *(Global)*<br>3. `AUDIT-COHERENCE.md` | `/.agents/workflows/w-full-project-audit.md`<br>`/.agents/Antigravity_Analysts.md`<br>`/.agents/ORCHESTRATEUR.md` *(§10)* | 1. **Phase 1 (Antigravity)** : Cartographie, 8 axes (Bogues, Validation, Sécurité de surface, Dépendances, Performance, Qualité, Accessibilité, SEO).<br>2. **Phase 2 (Audit Sécurité)** : Analyse approfondie des points sensibles signalés en Phase 1.<br>3. **Phase 3 (Audit Cohérence)** : Harmonisation des textes et terminologies post-stabilisation. |
| **4** | **Bogue / Erreur / Crash / Régression / Dysfonctionnement**<br>*« J'ai un bug sur... », « ça ne marche pas », « erreur 500 / 401 / crash », « pourquoi le bouton ne répond pas ? »* | `Antigravity_Analysts.md` *(Axe 1 & 2)* + Méthodologie Trace-The-Flow | `/.agents/workflows/w-bug-investigation.md` | 1. **Phase 0 (Freeze)** : Figer le symptôme, comportement attendu vs observé.<br>2. **Phase 1 (Reproduce)** : Vérifier dans le code ou l'environnement.<br>3. **Phase 2 (Trace)** : `ACTION → UI → HANDLER → STATE → API → DB → RESPONSE`.<br>4. **Phase 3 (Root Cause)** : Isoler la divergence racine (pas le symptôme).<br>5. **Phase 4 (Minimal Safe Fix)** : Correction chirurgicale sans bruit de code.<br>6. **Phase 5 (Verify)** : Compiler et valider la non-régression. |
| **5** | **Audit du Panel Admin / Back-Office**<br>*« Audite le panel admin », « vérifie l'espace administrateur », « check le back-office »* | `Agents-audit-panel-admin.md` | `/.agents/Agents-audit-panel-admin.md` | 1. Étape 0 : Découverte automatique de la stack admin.<br>2. Étape 1 : Inventaire fonctionnel (routes sans UI, boutons WIP/TODO, permissions non vérifiées).<br>3. Étape 2 : Contrôle d'accès et protection des actions destructives.<br>4. Étape 3 : UX et ergonomie admin par inférence. |
| **6** | **Cohérence Textuelle / Labels / Messages d'Erreur / Devises**<br>*« Vérifie la cohérence des textes », « audit de terminologie », `audit:cohérence`, « harmonise les libellés »* | `AUDIT-COHERENCE.md` | `/.agents/AUDIT-COHERENCE.md` | 1. Collecter tous les strings visibles par l'utilisateur.<br>2. Détecter les divergences sur 5 axes : Terminologie, Format/Devises, Actions, Messages d'erreur, Contenu factuel.<br>3. Émettre des fiches d'arbitrage `#[ID]` et corriger uniquement sur validation. |
| **7** | **Intégrité Logique / Contrat Fonctionnel / Intention vs Code**<br>*« Vérifie si la feature fait ce qui était prévu », `logique:audit`, `logique:contrat`, `logique:verifier`* | `AGENT-CONTRAT-LOGIQUE.md` | `/.agents/AGENT-CONTRAT-LOGIQUE.md` | - `logique:audit` : Reconstituer l'intention a posteriori et comparer au code.<br>- `logique:contrat` : Rédiger le contrat d'intention (Déclencheur, Séquence, État final, Contre-cas) avant codage.<br>- `logique:verifier` : Valider le code livré contre le contrat rédigé. |
| **8** | **Charte Graphique / Design System / Direction Artistique**<br>*« Génère le design system », « crée la charte graphique », « demande à Lyanne », « palettes et typographies »* | **Persona Lyanne** (Directrice Artistique & Lead Design System) | `src/admin/components/DesignSystemRecommendationSection.tsx`<br>`POST /api/admin/projects/:id/suggest-design-system`<br>`Document D` | 1. Analyser les besoins ou la charte transmise par le client (PDF/Assets).<br>2. Déduire les 8 piliers : Tokens chromatiques sémantiques, Contrastes APCA/WCAG, Typographie H1-H6/Body/Code, Géométrie concentrique, Ombres 2 couches, Matrice d'états des composants, Responsive mobile, Do's & Don'ts.<br>3. Intégrer l'export CSS `:root` et Tailwind `@theme` dans le Document D. |
| **9** | **Architecture Technique / Choix de Stack / Schéma de Données**<br>*« Quelle architecture choisir ? », « demande à Kael », « modélise la base de données », « fais l'architecture technique »* | **Persona Kael** (Lead Architecte Logiciel & Systèmes) | `src/admin/components/ArchitectureRecommendationSection.tsx`<br>`POST /api/admin/projects/:id/architect-project` | 1. Évaluer le projet sur les 20 domaines d'architecture logicielle sans biais technologique.<br>2. Produire la recommandation argumentée (Stack, Base de données, Modèle relationnel, Auth, Caching, Sécurité, Scalabilité).<br>3. Mémoriser dans `project_architectures` et verrouiller les choix validés. |
| **10** | **Prompt Visuel Cinématographique / Image Hero 16:9**<br>*« Génère un prompt d'image », « demande à Orion », « prompt hero pour Midjourney/Flux »* | **Persona Orion** (Spécialiste Prompt Engineering Visuel) | `POST /api/admin/projects/:id/generate-image-prompt`<br>`ProjectBrief.tsx` *(Document D)* | 1. Analyser la palette, la typographie et l'ambiance du projet.<br>2. Rédiger un prompt en anglais cinématographique 16:9 de 300+ mots en 5 calques de composition (Premier plan, Sujet principal, Arrière-plan & Profondeur, Éclairage & Colorimétrie, Rendu & Matériaux). |
| **11** | **Vérification Avant Mise en Prod / Release Readiness**<br>*« Est-ce prêt pour la production ? », « vérifie avant déploiement », « audit de release »* | `workflows/w-production-readiness.md` + `Agents_Deployment_Instructions.md` | `/.agents/workflows/w-production-readiness.md` | 1. Phase 1 : Compilation, types, linting, tests.<br>2. Phase 2 : Configuration d'environnement (`.env.example`, variables sécurisées).<br>3. Phase 3 : Sécurité des données et absence de clés API exposées.<br>4. Phase 4 : Stratégie de migration DB et rollback plan.<br>5. Produire le verdict GO / NO-GO argumenté. |
| **12** | **SEO / GEO / Agentic Browsing (llms.txt & WebMCP)**<br>*« Optimise le SEO », « configure le GEO », « génère le llms.txt », « suggestion SEO »* | `REFERENCEMENT.md` + `Agentic-browsing.md` | `POST /api/admin/projects/:id/suggest-seo-geo`<br>`docs/seo.md`<br>`ProjectDetail.tsx` *(Section 12)* | 1. Balises Title, Meta Description, OpenGraph, Twitter Cards, Schema.org JSON-LD.<br>2. Découvrabilité par moteurs IA (Perplexity, SearchGPT, Claude, Gemini).<br>3. Fichiers `/llms.txt` et `/.well-known/llms.txt` conformes au standard v3.0. |
| **13** | **Documentation & Cadrage Contractuel**<br>*« Mets à jour la doc », « génère le cadrage », « Document A/B/C/D/E », « Documentaliste »* | `Documentation_Architect.md` | `/.agents/Documentation_Architect.md`<br>`src/admin/ProjectBrief.tsx` | 1. Synchronisation des 5 documents contractuels (Doc A Cadrage, Doc E Architecture Kael, Doc B Estimation/WBS, Doc C Spécifications fonctionnelles, Doc D Direction Visuelle & Design System Lyanne).<br>2. Tenue du journal des décisions (`docs/decisions_log.md`) et de l'historique (`docs/historique_projet.md`). |

---

## ⚖️ RÈGLES DE PRÉCÉDENCE ET COMPATIBILITÉ INTER-AGENTS

Lorsque deux agents ou plus sont sollicités sur un même projet ou dans une même session, appliquez **strictement** les règles d'arbitrage suivantes :

```
             ┌─────────────────────────────────────────────────┐
             │       SÉCURITÉ APPLICATIVE (AUDIT-SECURITE)     │  ← Priorité Absolue
             └───────────────────────┬─────────────────────────┘
                                     │
             ┌───────────────────────▼─────────────────────────┐
             │ ARCHITECTURE & INTÉGRITÉ (Kael / CONTRAT-LOGIQUE)│  ← Priorité Structurelle
             └───────────────────────┬─────────────────────────┘
                                     │
             ┌───────────────────────▼─────────────────────────┐
             │   FONCTIONNEL & QUALITÉ (Antigravity_Analysts)  │  ← Priorité Fonctionnelle
             └───────────────────────┬─────────────────────────┘
                                     │
             ┌───────────────────────▼─────────────────────────┐
             │ DESIGN SYSTEM & DA (Lyanne / Direction Art.)    │  ← Priorité Visuelle
             └───────────────────────┬─────────────────────────┘
                                     │
             ┌───────────────────────▼─────────────────────────┐
             │   COHÉRENCE TEXTUELLE (AUDIT-COHERENCE)         │  ← Priorité Finition
             └─────────────────────────────────────────────────┘
```

### Règles Fondamentales :
0. **Alignement README = Priorité Sécurité (Vitrine Souveraine)** :
   Le `README.md` est la vitrine publique officielle du projet. Toute modification touchant les fonctionnalités, routes API, interfaces utilisateur (ex: tiroirs vs modales), pages d'accès ou commandes de build impose la mise à jour immédiate et automatique de `README.md`. Aucune divergence entre le code et le README n'est tolérée ; toute désynchronisation est classée en sévérité `CRITICAL / BLOCKER`.
0bis. **Planification Préalable & Validation Humaine (Dossier `/plans/`)** :
   Toute tâche complexe ou structurante nécessitant un plan d'action interdit formellement tout codage immédiat. L'assistant doit obligatoirement générer un plan `.md` dans le dossier `/plans/` (suivant `plans/TEMPLATE_PLAN.md`), intégrant une zone formelle pour la décision et les remarques de l'utilisateur, s'arrêter dans le chat et attendre son feu vert explicite avant de commencer les modifications.
1. **Sécurité > Fonctionnel > Cohérence** : 
   Une correction de sécurité prévaut TOUJOURS sur un ajustement cosmétique ou un alignement de libellé. Ne jamais modifier un message d'erreur d'une manière qui réintroduirait une fuite d'information ou une faille d'énumération.
2. **Anti-Doublon Strict** : 
   Ne jamais exécuter simultanément deux agents sur le même périmètre (ex: ne pas lancer `AUDIT-SECURITE Global` ET `AUDIT-SECURITE Frontend` en même temps ; scoper précisément).
3. **Evidence-First Obligatoire** : 
   Tout finding ou diagnostic doit être étayé par une preuve formelle (`chemin_du_fichier:ligne` + extrait de code ou résultat de commande réel). Aucune vulnérabilité ou anomalie supposée n'est admise.
4. **Minimal Safe Fix** : 
   Toute intervention corrective doit modifier exclusivement les lignes nécessaires, sans refactoring opportuniste ni bruit dans le dépôt.

---

## 🔄 WORKFLOW OPÉRATIONNEL UNIFIÉ DE L'ASSISTANT IA

À chaque tour de conversation, l'assistant suit le protocole en 5 étapes :

```
[1. RECONNAISSANCE DU PROMPT]
    └── Analyse de l'intention de l'utilisateur (Audit, Bugfix, Architecture, Design, SEO, Release)
    └── Consultation du Tableau Maître de Routage

[2. ACTIVATION DE L'AGENT & DU WORKFLOW]
    └── Sélection du fichier agent spécifique (ex: AUDIT-SECURITE Frontend, w-bug-investigation, Lyanne)
    └── Chargement du cadre méthodologique

[2bis. PLAN-FIRST & HUMAN DECISION GATE (SI PLAN REQUIS)]
    └── Rédaction du fichier plans/PLAN_YYYY-MM-DD_nom-de-la-tache.md
    └── Intégration de la zone d'arbitrage et décision utilisateur
    └── ARRÊT DU FLUX & ATTENTE DU FEU VERT EXPLICITE DANS LE CHAT

[3. EXÉCUTION EVIDENCE-FIRST]
    └── Lecture des fichiers pertinents (view_file / list_dir)
    └── Traçage de flux complet (Trace-The-Flow)
    └── Validation des faits réels (Confirmé / Probable / Non vérifié)

[4. APPLICATION OU RESTITUTION]
    └── Si AUDIT : Rapport structuré avec niveaux de gravité et priorités (P0 à P3)
    └── Si ACTION / CODE : Correction chirurgicale + tests de compilation (compile_applet / lint_applet)

[5. SYNCHRONISATION DOCUMENTAIRE]
    └── Mise à jour du Cadrage / Document D / historique si nécessaire
    └── Synthèse claire et actionnable pour l'utilisateur
```

---

## 📌 RÉSUMÉ DES COMMANDES SPÉCIALES D'INVOCATION DIRECTE

| Commande | Action Immédiate Déclenchée | Agent Invoqué |
|---|---|---|
| `audit:securite` | Lance l'audit de sécurité globale AppSec | `AUDIT-SECURITE.md` (Global) |
| `audit:front` | Lance l'audit de sécurité et qualité du Frontend | `AUDIT-SECURITE.md` (Frontend) |
| `audit:back` | Lance l'audit de sécurité API/DB et RBAC | `AUDIT-SECURITE.md` (Backend) |
| `audit:admin` | Lance l'audit fonctionnel et de contrôle d'accès du Back-Office | `Agents-audit-panel-admin.md` |
| `audit:cohérence` | Analyse toutes les incohérences de terminologie et formats | `AUDIT-COHERENCE.md` |
| `logique:audit` | Audit de conformité intention ↔ implémentation sur tout le code | `AGENT-CONTRAT-LOGIQUE.md` |
| `logique:contrat [nom]` | Rédige le contrat d'intention formel avant de coder | `AGENT-CONTRAT-LOGIQUE.md` |
| `logique:verifier [nom]` | Vérifie l'implémentation livrée contre son contrat | `AGENT-CONTRAT-LOGIQUE.md` |
| `release:check` | Évalue l'aptitude complète à la mise en production | `workflows/w-production-readiness.md` |

---

## 🌍 PROTOCOLE D'HORODATAGE OBLIGATOIRE (UTC+1 / AFRIQUE DE L'OUEST)

> **Règle absolue pour tout agent et toute modification :**
> - **Fuseau horaire de référence :** Afrique de l'Ouest (WAT — West Africa Time, `UTC+1`, timezone `Africa/Porto-Novo` ou `Africa/Lagos`).
> - **Format ISO 8601 obligatoire :** Doit impérativement se terminer par le décalage `+01:00` (ex: `YYYY-MM-DDTHH:MM:SS+01:00`), **jamais** `-07:00` ni un fuseau arbitraire non aligné.
> - **Fichiers assujettis :** `docs/historique_projet.md`, `README.md`, `LICENSE`, `docs/*.md`, ainsi que tous logs et dossiers d'audit générés.

---

## 🛡️ RÈGLES FONDAMENTALES D'INTÉGRITÉ, DE CONTINUITÉ VISUELLE ET D'EXACTITUDE

### 1. Règle de Correction Proactive Immédiate (Anti-Contradiction)
Si l'utilisateur formule une instruction ou affirmation en contradiction avec le code réel ou l'architecture existante du projet (ex: mentionner Firebase alors que le projet utilise Supabase, supposer une bibliothèque absente, inventer une route), **l'assistant a l'obligation formelle de corriger l'utilisateur avec bienveillance et preuves à l'appui avant toute exécution**.

### 2. Continuité de Design & Proscription Absolue des Emojis dans l'UI
- L'identité visuelle de **Trame** repose exclusivement sur des icônes vectorielles professionnelles (**Lucide Icons**) et une direction artistique sobre, typographique et épurée.
- **Interdiction formelle d'insérer des emojis** dans les composants d'interface, boutons, en-têtes ou menus, sauf demande explicite et validée de l'utilisateur.
- Toute proposition de rupture esthétique doit obligatoirement être soumise à validation humaine préalable (*Human-in-the-Loop*).

### 3. Exactitude Souveraine des Noms, Domaines, Cadres Légaux et Zéro-Invention
- **Nom officiel de l'enseigne & marque :** **TRAME Studio** (ou **Trame**). Tolérance zéro pour toute coquille ou variation inventée.
- **Domaines de déploiement officiels :** **`trame-beta.vercel.app`** et **`tram.ai.studio`** (ainsi que `tramestudio.bj`).
- **Cadre juridique de référence :** Loi n° 2017-20 portant Code du Numérique en République du Bénin, Loi n° 2005-30 sur les droits d'auteur, Droit des affaires OHADA, APDP Bénin.
- **Règle d'or en cas de doute :** Interdiction d'inventer des numéros RCCM, articles ou clauses non vérifiées. Poser la question ou utiliser un placeholder neutre et explicite : `[À renseigner par l'administrateur / Donnée en attente de validation client]`.


