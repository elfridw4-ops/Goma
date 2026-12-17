#!/usr/bin/env node
/**
 * init_project.js — Initialisateur Universel de Protocole d'Agents
 * 
 * Permet d'injecter en une commande l'ensemble du système d'agents, de protocoles
 * et de points d'entrée dans n'importe quel projet cible.
 * 
 * Usage :
 *   node .agents/tools/init_project.js --target /chemin/vers/projet
 *   node .agents/tools/init_project.js /chemin/vers/projet [--force] [--name "MonProjet"]
 * 
 * Options :
 *   --target, -t     Chemin du dossier projet cible (obligatoire ou 1er argument)
 *   --name, -n       Nom du projet (par défaut: nom du dossier cible)
 *   --force, -f      Écrase les fichiers existants si déjà présents
 *   --dry-run, -d    Simule l'installation sans copier de fichiers
 *   --no-doctor      Ne pas exécuter le diagnostic après l'installation
 *   --include-archives Inclure également le dossier .agents/ARCHIVES/ (exclu par défaut)
 *   --help, -h       Affiche cette aide
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

function getTimestampWAT() {
  const d = new Date();
  const pad = n => String(n).padStart(2, '0');
  const offset = '+01:00';
  const utc = d.getTime() + (d.getTimezoneOffset() * 60000);
  const watDate = new Date(utc + (3600000 * 1));
  const YYYY = watDate.getFullYear();
  const MM = pad(watDate.getMonth() + 1);
  const DD = pad(watDate.getDate());
  const hh = pad(watDate.getHours());
  const mm = pad(watDate.getMinutes());
  const ss = pad(watDate.getSeconds());
  return `${YYYY}-${MM}-${DD}T${hh}:${mm}:${ss}${offset}`;
}

function findSourceRoot() {
  let current = __dirname;
  for (let i = 0; i < 10; i++) {
    if (fs.existsSync(path.join(current, '.agents')) && fs.existsSync(path.join(current, 'GEMINI.md'))) {
      return current;
    }
    const parent = path.dirname(current);
    if (parent === current) break;
    current = parent;
  }
  return path.resolve(__dirname, '../..');
}

function parseArgs() {
  const args = process.argv.slice(2);
  const config = {
    target: '',
    name: '',
    force: false,
    dryRun: false,
    noDoctor: false,
    includeArchives: false
  };

  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--help' || a === '-h') {
      console.log(`
Usage : node init_project.js [options] <chemin_cible>

Options :
  --target, -t <dir>       Dossier cible
  --name, -n <nom>         Nom du projet
  --force, -f              Écraser les fichiers existants
  --dry-run, -d            Simuler l'installation
  --no-doctor              Ignorer le diagnostic post-installation
  --include-archives       Inclure .agents/ARCHIVES/
  --help, -h               Afficher ce message
`);
      process.exit(0);
    } else if (a === '--target' || a === '-t') {
      config.target = args[++i];
    } else if (a === '--name' || a === '-n') {
      config.name = args[++i];
    } else if (a === '--force' || a === '-f') {
      config.force = true;
    } else if (a === '--dry-run' || a === '-d') {
      config.dryRun = true;
    } else if (a === '--no-doctor') {
      config.noDoctor = true;
    } else if (a === '--include-archives') {
      config.includeArchives = true;
    } else if (!a.startsWith('-') && !config.target) {
      config.target = a;
    }
  }

  return config;
}

function copyDirectory(src, dest, options = {}) {
  const { excludeNames = [], force = false, dryRun = false } = options;
  if (!fs.existsSync(dest)) {
    if (!dryRun) fs.mkdirSync(dest, { recursive: true });
  }

  const entries = fs.readdirSync(src, { withFileTypes: true });
  let count = 0;

  for (const entry of entries) {
    if (excludeNames.includes(entry.name)) continue;

    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);

    if (entry.isDirectory()) {
      count += copyDirectory(srcPath, destPath, options);
    } else if (entry.isFile()) {
      if (fs.existsSync(destPath) && !force) {
        // Skip existing file unless forced
        continue;
      }
      if (!dryRun) {
        fs.copyFileSync(srcPath, destPath);
      }
      count++;
    }
  }

  return count;
}

function runInit() {
  const config = parseArgs();
  const sourceRoot = findSourceRoot();

  console.log('='.repeat(70));
  console.log('🚀 INITIALISATEUR DE PROTOCOLE D\'AGENTS');
  console.log(`Source du protocole : ${sourceRoot}`);
  console.log('='.repeat(70));

  if (!config.target) {
    console.error('\n❌ Erreur : Dossier cible non spécifié.');
    console.error('Usage : node init_project.js <chemin_cible> [--force]');
    process.exit(1);
  }

  const targetRoot = path.resolve(process.cwd(), config.target);
  const projectName = config.name || path.basename(targetRoot);

  console.log(`\nCible      : ${targetRoot}`);
  console.log(`Nom projet : ${projectName}`);
  console.log(`Mode       : ${config.dryRun ? '🔍 SIMULATION (dry-run)' : '⚡ INSTALLATION RÉELLE'}`);
  console.log(`Force      : ${config.force ? 'Oui (écrasement actif)' : 'Non (fichiers existants préservés)'}`);

  if (targetRoot === sourceRoot) {
    console.error('\n❌ Erreur : Le dossier cible ne peut pas être le dossier source du protocole lui-même.');
    process.exit(1);
  }

  // 1. Préparation de la cible
  if (!fs.existsSync(targetRoot)) {
    if (!config.dryRun) {
      fs.mkdirSync(targetRoot, { recursive: true });
    }
    console.log(`\n[1/5] Dossier cible créé : ${targetRoot}`);
  } else {
    console.log(`\n[1/5] Dossier cible vérifié : ${targetRoot}`);
  }

  // 2. Copie des points d'entrée racine
  console.log('\n[2/5] Déploiement des points d\'entrée universels...');
  const entryFiles = ['GEMINI.md', 'CLAUDE.md', 'AGENTS.md', 'AISTUDIO.md'];
  let entriesCopied = 0;
  for (const ef of entryFiles) {
    const src = path.join(sourceRoot, ef);
    const dest = path.join(targetRoot, ef);
    if (!fs.existsSync(src)) continue;

    if (fs.existsSync(dest) && !config.force) {
      console.log(`  ℹ️  ${ef.padEnd(20)} [déjà présent - ignoré]`);
    } else {
      if (!config.dryRun) {
        fs.copyFileSync(src, dest);
      }
      console.log(`  ✅ ${ef.padEnd(20)} [installé]`);
      entriesCopied++;
    }
  }

  // 3. Copie du dossier .agents/
  console.log('\n[3/5] Déploiement du système de gouvernance (.agents/)...');
  const agentsSrc = path.join(sourceRoot, '.agents');
  const agentsDest = path.join(targetRoot, '.agents');
  const excludeList = ['node_modules', '.git'];
  if (!config.includeArchives) {
    excludeList.push('ARCHIVES');
  }

  const agentsCopied = copyDirectory(agentsSrc, agentsDest, {
    excludeNames: excludeList,
    force: config.force,
    dryRun: config.dryRun
  });
  console.log(`  ✅ Dossier .agents/ synchronisé (~${agentsCopied} fichiers transférés)`);

  // 4. Copie du dossier plans/
  console.log('\n[4/5] Initialisation du répertoire /plans/...');
  const plansDest = path.join(targetRoot, 'plans');
  if (!fs.existsSync(plansDest) && !config.dryRun) {
    fs.mkdirSync(plansDest, { recursive: true });
  }

  const planTemplates = ['README.md', 'TEMPLATE_PLAN.md'];
  for (const pt of planTemplates) {
    const src = path.join(sourceRoot, 'plans', pt);
    const dest = path.join(plansDest, pt);
    if (fs.existsSync(src)) {
      if (fs.existsSync(dest) && !config.force) {
        console.log(`  ℹ️  plans/${pt.padEnd(16)} [déjà présent - ignoré]`);
      } else {
        if (!config.dryRun) fs.copyFileSync(src, dest);
        console.log(`  ✅ plans/${pt.padEnd(16)} [installé]`);
      }
    }
  }

  // 5. Génération du RAPPORT_AGENTS.md vierge
  console.log('\n[5/5] Génération du journal de bord RAPPORT_AGENTS.md...');
  const rapportDest = path.join(targetRoot, 'RAPPORT_AGENTS.md');
  if (fs.existsSync(rapportDest) && !config.force) {
    console.log(`  ℹ️  RAPPORT_AGENTS.md déjà présent - conservé.`);
  } else {
    const timestamp = getTimestampWAT();
    const initialReport = `# RAPPORT_AGENTS.md — Journal des Rapports
> Fichier append-only. Ne jamais écraser. Toujours ajouter à la fin.
> Format défini dans : .agents/PROTOCOLES/P-RAPPORTS.md
> Fuseau horaire : WAT (UTC+1) — format YYYY-MM-DDTHH:MM:SS+01:00

---

## RAPPORT — INITIALISATION — ${timestamp}

**Tâche :** Déploiement et initialisation du protocole universel d'agents
**Projet :** ${projectName}
**Agent(s) :** init_project
**Statut :** INITIALISÉ AVEC SUCCÈS

### Composants installés
| Élément | Description |
|---|---|
| \`GEMINI.md\` | Point d'entrée auto-chargé pour Antigravity / Gemini CLI |
| \`CLAUDE.md\` | Point d'entrée auto-chargé pour Claude Code |
| \`AGENTS.md\` | Fallback universel pour Cursor, Windsurf, VS Code |
| \`AISTUDIO.md\` | Point d'entrée + System Instruction pour Google AI Studio |
| \`.agents/NOYAU.md\` | Répertoire et routeur d'orchestration (71 agents & workflows + 102 skills actifs — 727 archivés localement dans `.agents/skills/_archive/`) |
| \`.agents/PROTOCOLES/\` | Protocoles bloquants, Fix-It, Auto-Agent, Rapports |
| \`.agents/skills/\` | 102 skills actifs (sécurité applicative web/API/mobile ~93, autres non-cyber 9) — les autres sont archivés localement dans `.agents/skills/_archive/` |
| \`.agents/tools/\` | Outils de validation, contrôle de modèles IA et diagnostic (doctor) |
| \`/plans/\` | Dossier réservé aux plans préalables obligatoires (§PLAN) |
| \`RAPPORT_AGENTS.md\` | Journal centralisé des actions et clôtures |

### Recommandations immédiates
1. Configurer les variables d'environnement nécessaires dans le projet
2. Lancer le diagnostic de santé : \`node .agents/tools/doctor.js\`
3. Consulter \`.agents/NOYAU.md\` pour explorer les commandes et agents disponibles
4. Lire \`AISTUDIO.md\` si vous utilisez Google AI Studio (copier §SYSTEM INSTRUCTION)
5. Consulter \`.agents/skills/README.md\` pour l'index des 102 skills actifs (les autres archivés localement dans `.agents/skills/_archive/`)
`;
    if (!config.dryRun) {
      fs.writeFileSync(rapportDest, initialReport, 'utf8');
    }
    console.log(`  ✅ RAPPORT_AGENTS.md créé et initialisé avec succès.`);
  }

  // Diagnostic post-install
  if (!config.dryRun && !config.noDoctor) {
    console.log('\n' + '='.repeat(70));
    console.log('🩺 EXÉCUTION DU DIAGNOSTIC POST-INSTALLATION (doctor.js)...');
    console.log('='.repeat(70) + '\n');
    try {
      const doctorScript = path.join(targetRoot, '.agents/tools/doctor.js');
      if (fs.existsSync(doctorScript)) {
        execSync(`node "${doctorScript}"`, { cwd: targetRoot, stdio: 'inherit' });
      }
    } catch (e) {
      console.warn('\n⚠️ Le diagnostic a signalé des avertissements ou le projet nécessite des ajustements.');
    }
  }

  console.log('\n' + '='.repeat(70));
  console.log(`🎉 INITIALISATION DU PROTOCOLE TERMINÉE AVEC SUCCÈS POUR : ${projectName}`);
  console.log(`📁 Emplacement : ${targetRoot}`);
  console.log('='.repeat(70) + '\n');
}

runInit();
