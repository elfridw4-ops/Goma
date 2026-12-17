#!/usr/bin/env node

/**
 * init_docs.js — Initialisateur du Système Documentaire Vivant (16 documents)
 *
 * Rôle : Génère ou complète l'arborescence docs/ avec les 16 documents
 * fondamentaux régis par Documentation_Architect.md.
 * Idempotent : ne remplace pas les fichiers existants non vides sans le drapeau --force.
 */

const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '../..');
const docsDir = path.join(root, 'docs');

const force = process.argv.includes('--force');

if (!fs.existsSync(docsDir)) {
  fs.mkdirSync(docsDir, { recursive: true });
  console.log(`📁 Répertoire créé : ${docsDir}`);
}

const templates = {
  'historique_projet.md': `# Historique du Projet & Mémoire Centralisée

> Document vivant retraçant la trajectoire, les phases majeures et l'évolution temporelle du projet.
> Régi par : .agents/HELPER_AND_DOCS/Documentation_Architect.md §6.1
> Règle : Append-Only (P1). Ne jamais écraser l'historique existant.

---

## 1. Fiche d'Identité du Projet

- **Nom du projet** : Protocole
- **Version actuelle** : 3.0.0
- **Date d'initialisation** : 2026-10-04
- **Fuseau horaire de référence** : WAT — UTC+01:00 (\`Africa/Porto-Novo\`)
- **Statut global** : En développement actif / Structuration

---

## 2. Chronologie des Versions & Jalons

### [v3.0.0] — 2026-10-20
- **Type** : Évolution majeure
- **Périmètre** : Harmonisation globale des agents, protocoles bloquants, indexation des 104 skills et activation du système documentaire vivant (\`docs/\`).
- **Auteur** : Documentation_Architect & Orchestrateur

### [v2.0.0] — 2026-10-05
- **Type** : Initialisation du système de protocoles
- **Périmètre** : Mise en place des protocoles bloquants, du noyau central et des premières chaînes d'agents.

### [v1.0.0] — 2026-10-04
- **Type** : Création du projet
- **Périmètre** : Socle initial et architecture de base.

---

## 3. Événements Majeurs & Pivots

- **2026-10-20** : Formalisation de la règle de sécurité anti-fuite du README et intégration obligatoire de la documentation vivante dans la séquence universelle des agents.
`,

  'cahier_des_charges.md': `# Cahier des Charges & Spécifications Fondatrices

> Document de référence fonctionnelle et technique cadrant la finalité, les exigences et le périmètre.
> Régi par : .agents/HELPER_AND_DOCS/Documentation_Architect.md §6.2

---

## 1. Contexte & Vision

- **Problématique** : Nécessité de standardiser, sécuriser et fiabiliser la production de code assistée par IA dans des environnements multi-agents (Cursor, Windsurf, VS Code, Google AI Studio, Gemini CLI, Claude Code).
- **Proposition de valeur** : Un cadre de gouvernance strict (Default Deny, Evidence-First, Minimal Safe Fix, README à jour) prévenant les dérives, les failles et les régressions.

---

## 2. Spécifications Fonctionnelles

- [x] **Routage par Intention** : Table centrale de routage par mot-clé et besoin fonctionnel (\`NOYAU.md §ROUTAGE\`).
- [x] **Protocoles Bloquants** : Interdictions absolues (changement de modèle IA, suppression de données, code sans plan, README désynchronisé).
- [x] **Catalogue de Skills** : 104 skills d'expertise (93 sécurité OWASP/DevSecOps + 11 produit & design).
- [ ] **Automatisation CI/CD** : Intégration des linters, scanners de secrets et validation automatique dans les pipelines de release.

---

## 3. Exigences Non-Fonctionnelles

- **Sécurité** : Application stricte du principe Default Deny. Zéro secret committé.
- **Robustesse** : 100% UTF-8 propre, validation par diagnostics automatiques (\`doctor.js\` et \`validate_agents.js\`).
- **Traçabilité** : Tout événement et décision critique sont consignés en append-only dans \`RAPPORT_AGENTS.md\`.
`,

  'decisions_log.md': `# Journal des Décisions d'Architecture (ADR)

> Source Unique de Vérité (SoT) pour tous les choix techniques, architecturaux et fonctionnels.
> Régi par : .agents/HELPER_AND_DOCS/Documentation_Architect.md §6.3

---

## Format d'une Entrée ADR
\`\`\`markdown
### ADR-[NUMÉRO] — [Titre de la décision]
- **Date** : YYYY-MM-DDTHH:MM:SS+01:00
- **Statut** : [PROPOSÉ | ACCEPTÉ | REMPLACÉ par ADR-XXX]
- **Contexte** : [Pourquoi cette décision était nécessaire]
- **Décision** : [Choix retenu]
- **Conséquences** : [Impacts positifs, compromis et contraintes]
\`\`\`

---

## ADR-001 — Séparation Stricte entre Noyau Métier et Points d'Entrée IDE
- **Date** : 2026-10-05T02:00:00+01:00
- **Statut** : ACCEPTÉ
- **Contexte** : Diversité des IDE (Windsurf, Cursor, VS Code, Gemini CLI, Claude Code, AI Studio).
- **Décision** : Maintenir un noyau unique (\`.agents/NOYAU.md\`) et des fichiers adaptateurs en racine (\`AGENTS.md\`, \`GEMINI.md\`, \`CLAUDE.md\`, \`AISTUDIO.md\`).
- **Conséquences** : Cohérence universelle sans duplication des règles métier.

---

## ADR-002 — Sécurité d'Écriture du README (Strict Minimum Public)
- **Date** : 2026-10-20T13:40:00+01:00
- **Statut** : ACCEPTÉ
- **Contexte** : Risque de fuite d'informations sensibles (secrets, IP internes, tokens, architecture interne détaillée) dans la vitrine publique README.md.
- **Décision** : Codification dans \`P-BLOQUANTS.md §README\` de la règle du Strict Minimum Public. Le README est épuré ; les détails exhaustifs d'agents résident dans \`NOYAU.md\`.
- **Conséquences** : Protection anti-fuite maximale, vitrine claire et lisible.

---

## ADR-003 — Intégration de la Documentation Vivante dans la Séquence Obligatoire
- **Date** : 2026-10-20T14:25:00+01:00
- **Statut** : ACCEPTÉ
- **Contexte** : Négligence fréquente de la mise à jour documentaire lors des interventions rapides.
- **Décision** : Insertion formelle d'une étape de mise à jour documentaire dans la séquence universelle des agents et création de \`init_docs.js\`.
- **Conséquences** : La documentation \`docs/\` vit au même rythme que le code.
`,

  'tasks_tracking.md': `# Suivi d'Avancement des Tâches & Backlog

> Suivi opérationnel des travaux en cours, des chantiers prioritaires et de la dette technique.
> Régi par : .agents/HELPER_AND_DOCS/Documentation_Architect.md §6.4

---

## En Cours (WIP)
- [x] Initialisation de l'arborescence documentaire vivante (\`docs/\`)
- [x] Formalisation de la règle bloquante \`§DOCS\` dans \`P-BLOQUANTS.md\`
- [x] Ajout de l'étape documentaire dans la séquence universelle des agents
- [x] Diagnostic de conformité \`docs/\` intégré dans \`doctor.js\`

---

## Backlog Prioritaire
- [ ] Automatisation des vérifications de documentation dans les hooks pré-commit
- [ ] Enrichissement des fiches d'architecture par composant technique

---

## Tâches Terminées (Archives Récentes)
- [x] **2026-10-20** : Harmonisation exhaustive des 60+ agents et métadonnées YAML.
- [x] **2026-10-20** : Intégration des 104 skills dans l'index actif.
- [x] **2026-10-20** : Sécurisation du README selon la règle du Strict Minimum.
`,

  'architecture.md': `# Guide d'Architecture Technique & Onboarding

> Guide de référence technique décrivant la structure globale, les flux de données et les règles de conception.
> Régi par : .agents/HELPER_AND_DOCS/Documentation_Architect.md §6.5

---

## 1. Vue d'Ensemble du Système

Le système **Protocole** orchestre le comportement des agents d'intelligence artificielle via un ensemble de protocoles bloquants, de modules spécialisés et de règles d'arbitrage.

\`\`\`
                    ┌────────────────────────────┐
                    │     Points d'Entrée        │
                    │  (AGENTS, GEMINI, CLAUDE)  │
                    └─────────────┬──────────────┘
                                  │
                                  ▼
                    ┌────────────────────────────┐
                    │     Règles Bloquantes      │
                    │      (P-BLOQUANTS.md)      │
                    └─────────────┬──────────────┘
                                  │
                                  ▼
                    ┌────────────────────────────┐
                    │      NOYAU.md (Routage)    │
                    │   §ROUTAGE / §COMMANDES    │
                    └─────────────┬──────────────┘
                                  │
          ┌───────────────────────┼──────────────────────┐
          ▼                       ▼                      ▼
    ┌───────────┐           ┌───────────┐          ┌───────────┐
    │ SECURITY  │           │   CODE    │          │   UI_UX   │
    └───────────┘           └───────────┘          └───────────┘
          │                       │                      │
          └───────────────────────┼──────────────────────┘
                                  │
                                  ▼
                    ┌────────────────────────────┐
                    │    Documentation Vivante   │
                    │      (docs/ + README)      │
                    └─────────────┬──────────────┘
                                  │
                                  ▼
                    ┌────────────────────────────┐
                    │     RAPPORT_AGENTS.md      │
                    │       (Append-Only)        │
                    └────────────────────────────┘
\`\`\`

---

## 2. Organisation Modulaire

- **Point d'entrée universel** : \`AGENTS.md\` / \`GEMINI.md\` / \`CLAUDE.md\` / \`AISTUDIO.md\`
- **Gouvernance & Bloquants** : \`.agents/PROTOCOLES/\`
- **Orchestration centrale** : \`.agents/NOYAU.md\`
- **Expertise métier & Skills** : \`.agents/skills/\` (104 skills)
- **Mémoire & Documentation vivante** : \`docs/\`
- **Traçabilité & Rapports** : \`RAPPORT_AGENTS.md\`

---

## 3. Règle d'Or Technique : Minimal Safe Fix
Toute modification doit être la plus petite modification sûre possible. Zéro refactoring opportuniste.
`,

  'charte_graphique.md': `# Charte Graphique & Système de Design

> Source Unique de Vérité (SoT) pour les tokens de design, palettes chromatiques, typographies et composants.
> Régi par : .agents/HELPER_AND_DOCS/Documentation_Architect.md §6.7

---

## 1. Principes de Design
- **Anti-Look IA** : Éviter les dégradés violets génériques, typographies par défaut et dispositions stéréotypées.
- **Richesse & Immersion** : Utilisation de palettes sur-mesure (HSL/OKLCH), micro-interactions subtiles et espacements rigoureux.
- **Accessibilité (WCAG AA)** : Contraste minimal 4.5:1 sur les textes normaux et 3:1 sur les grands textes et composants interactifs.

---

## 2. Typographies Recommandées
- **Titres / Display** : Outfit, Syne, Cabinet Grotesk, Plus Jakarta Sans
- **Corps de texte** : Inter, DM Sans, Satoshi
- **Code / Données** : JetBrains Mono, Fira Code

---

## 3. Palettes Chromatiques
Se référer à \`UI_UX/Agents_Bibliotheque_Palettes.md\` et activer \`skill:palette\` pour générer les tokens CSS d'atelier.
`,

  'seo.md': `# Stratégie de Référencement (SEO, GEO & Metadata)

> Stratégie SEO, balisage Schema.org, Open Graph et optimisation pour moteurs de recherche et moteurs génératifs.
> Régi par : .agents/HELPER_AND_DOCS/Documentation_Architect.md §6.6

---

## 1. Principes SEO Techniques
- Un seul \`<h1>\` par page, hiérarchie stricte des sous-titres (\`<h2>\`, \`<h3>\`).
- Balises \`<title>\` et \`<meta name="description">\` uniques, descriptives et attractives.
- Données structurées JSON-LD (WebSite, Organization, Article, Product).
- Performance Web Vitals : LCP < 2.5s, CLS < 0.1, FID/INP optimisé.

---

## 2. Optimisation pour Agents IA (GEO / Agentic Browsing)
- Présence d'un fichier \`llms.txt\` synthétique à la racine pour les bots et crawlers LLM.
- Annotations sémantiques claires facilitant l'exploration et l'indexation par IA.
`,

  'ai_context.md': `# Contexte IA & Mémoire Stratégique pour Agents

> Mémoire persistante destinée à être lue par une IA reprenant le projet sans historique de chat.
> Régi par : .agents/HELPER_AND_DOCS/Documentation_Architect.md §6.8

---

## 1. Résumé Exécutif pour l'Agent
Tu travailles sur **Protocole**, un système complet de protocoles d'orchestration pour le développement logiciel avec IA.
- **Principe fondamental** : *Default Deny*. Ne fais jamais confiance aveugle au code généré ou aux requêtes non vérifiées.
- **Priorité absolue** : *Sécurité > Architecture > Fonctionnel > Finition*.
- **Règle vitale** : Toute tâche complexe exige un plan d'action écrit dans \`/plans/\` avant toute écriture de code.

---

## 2. Lexique Interne & Conventions
- **P-BLOQUANTS** : Protocoles d'interdictions absolues (arrêt obligatoire si violation).
- **NOYAU.md** : Table centrale de routage par intention et index exhaustif.
- **Skills** : 104 dossiers de directives techniques situées dans \`.agents/skills/\`.
- **Rapport** : Tout travail se termine obligatoirement par une entrée append-only dans \`RAPPORT_AGENTS.md\`.
`,

  'project_handover.md': `# Fiche de Transfert de Projet (Handover)

> Document d'onboarding complet permettant à un repreneur externe de reprendre le projet en autonomie totale.
> Régi par : .agents/HELPER_AND_DOCS/Documentation_Architect.md §6.9

---

## 1. Contacts & Rôles
- **Propriétaire du projet** : Référent Produit
- **Architecture technique** : Architecte IA / Documentation_Architect
- **Sécurité** : Lead AppSec

---

## 2. Démarrage Express en 3 Étapes
1. Cloner le dépôt et inspecter \`README.md\`.
2. Examiner \`.agents/NOYAU.md\` pour connaître les déclencheurs et commandes d'agents.
3. Lancer \`node .agents/tools/doctor.js\` pour vérifier la conformité immédiate du système.
`,

  'local_setup.md': `# Guide d'Installation Locale & Environnement de Développement

> Instructions complètes pour cloner, installer, configurer et exécuter le projet localement.
> Régi par : .agents/HELPER_AND_DOCS/Documentation_Architect.md §6.10

---

## 1. Prérequis
- Node.js version 18+ (Node v20 ou v22 recommandée)
- Git version 2.30+
- Un IDE supporté (Cursor, Windsurf, VS Code avec extension IA, etc.)

---

## 2. Procédure d'Installation
\`\`\`bash
# 1. Vérifier l'état et la conformité des agents
node .agents/tools/doctor.js

# 2. Vérifier la cohérence des références
node .agents/tools/validate_agents.js
\`\`\`
`,

  'environment_variables.md': `# Matrice des Variables d'Environnement

> Source Unique de Vérité (SoT) pour toutes les variables d'environnement requises.
> Régi par : .agents/HELPER_AND_DOCS/Documentation_Architect.md §6.11
> RÈGLE DE SÉCURITÉ : ZÉRO VALEUR RÉELLE COMMITTÉE. Uniquement les clés et descriptions.

---

## 1. Variables Requises
| Variable | Description | Requis | Exemple format | Destination |
|---|---|---|---|---|
| \`FEDAPAY_SECRET_KEY\` | Clé secrète API FedaPay (sandbox/prod) | Non | \`sk_live_...\` ou \`sk_sandbox_...\` | Serveur backend uniquement |
| \`FEDAPAY_WEBHOOK_SECRET\` | Secret de signature HMAC webhook FedaPay | Non | \`whsec_...\` | Serveur backend uniquement |

---

## 2. Fichier \`.env.example\` Type
\`\`\`env
# Passerelle FedaPay
FEDAPAY_SECRET_KEY=
FEDAPAY_WEBHOOK_SECRET=
\`\`\`
`,

  'deployment_guide.md': `# Guide de Déploiement & Mise en Production

> Procédure de validation et déploiement en environnement de production.
> Régi par : .agents/HELPER_AND_DOCS/Documentation_Architect.md §6.12

---

## 1. Checklist Pré-Déploiement
- [ ] Lancer la commande rapide \`deploy:check\` (\`workflows/w-pre-deployment-check.md\`).
- [ ] Lancer \`node .agents/tools/doctor.js\` et s'assurer d'un score de 100%.
- [ ] Vérifier qu'aucun secret ou fichier \`.env\` n'est présent dans le commit Git.
- [ ] Confirmer l'alignement exact du fichier \`README.md\`.

---

## 2. Procédure de Rollback
En cas d'incident en production :
1. Identifier le dernier commit stable.
2. Effectuer un rollback immédiat via l'hébergeur ou \`git revert\`.
3. Consigner l'incident dans \`docs/known_limitations.md\` et \`RAPPORT_AGENTS.md\`.
`,

  'legal_compliance.md': `# Conformité Juridique, CGU, CGV & Protection des Données

> Source Unique de Vérité pour le cadre juridique, la confidentialité et la propriété intellectuelle.
> Régi par : .agents/HELPER_AND_DOCS/Documentation_Architect.md §6.13

---

## 1. Cadre Juridique Applicable
- **Zone géographique de référence** : Zone UEMOA / Afrique de l'Ouest (OHADA) et standards internationaux (RGPD / Convention de l'Union Africaine).
- **Protection des données personnelles** : Conformité APDP (Bénin) et principes généraux de minimisation des données collectées.

---

## 2. Politique de Confidentialité & Consentement
- Un seul gestionnaire de consentement par application (\`NOYAU.md §CONSENTEMENT\`).
- Zéro tracker ou analytics déclenché avant l'acceptation expresse de l'utilisateur.
`,

  'known_limitations.md': `# Bugs Connus, Limitations & Compromis Techniques

> Registre transparent des limitations actuelles, dette technique et compromis assumés.
> Régi par : .agents/HELPER_AND_DOCS/Documentation_Architect.md §6.14

---

## 1. Limitations Actuelles
*Aucune anomalie bloquante connue à ce jour.*

---

## 2. Dette Technique Recensée
- Automatiser les tests E2E via des runners CI headless.
`,

  'provider_audit.md': `# Audit des Services Tiers, Dépendances & Fournisseurs

> Inventaire et audit de conformité de tous les services et bibliothèques externes.
> Régi par : .agents/HELPER_AND_DOCS/Documentation_Architect.md §6.15

---

## 1. Fournisseurs de Services Externes
| Fournisseur | Rôle | Niveau de Criticité | Données Traitées |
|---|---|---|---|
| **FedaPay** | Passerelle de paiement Mobile Money & Cartes | CRITIQUE | Métadonnées de transaction, numéro Mobile Money |

---

## 2. Politique de Gestion des Dépendances
- Interdiction formelle d'ajouter une dépendance critique sans plan et validation préalable (\`P-BLOQUANTS.md §DEPS\`).
- Audit continu des vulnérabilités (\`npm audit\` ou scanners SAST).
`,

  'todo_before_production.md': `# Checklist Finale Pré-Production & Release Gate

> Checklist impérative à valider à 100% avant toute mise en ligne ou release client.
> Régi par : .agents/HELPER_AND_DOCS/Documentation_Architect.md §6.16

---

## 1. Sécurité & Données
- [ ] Tous les secrets sont dans des gestionnaires de variables sécurisés (aucun en dur).
- [ ] Règle Default Deny appliquée sur toutes les routes d'API sensibles.
- [ ] Aucune donnée fictive (fake users, faux analytics) visible en production.

---

## 2. Documentation & Vitrine
- [ ] Le \`README.md\` est 100% aligné avec le code réel (règle du strict minimum respectée).
- [ ] Le journal \`RAPPORT_AGENTS.md\` contient le compte-rendu de la release.
- [ ] Le diagnostic \`node .agents/tools/doctor.js\` retourne 100% de succès.
`
};

let createdCount = 0;
let skippedCount = 0;

for (const [filename, content] of Object.entries(templates)) {
  const filePath = path.join(docsDir, filename);
  if (fs.existsSync(filePath) && !force) {
    const existing = fs.readFileSync(filePath, 'utf8').trim();
    if (existing.length > 0) {
      skippedCount++;
      continue;
    }
  }
  fs.writeFileSync(filePath, content, 'utf8');
  createdCount++;
  console.log(`  📄 Initialisé : docs/${filename}`);
}

console.log(`\n✅ Initialisation terminée : ${createdCount} fichier(s) généré(s), ${skippedCount} fichier(s) conservé(s).`);
