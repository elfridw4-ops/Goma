#!/usr/bin/env node
/**
 * generate_rapport.js
 * Utilitaire pour ajouter un rapport dans RAPPORT_AGENTS.md.
 * Usage : node .agents/tools/generate_rapport.js --type standard --agent "AUDIT-SECURITE" --tache "Audit backend API"
 */
const fs = require('fs');
const path = require('path');

function findRapportFile(start) {
  let current = path.resolve(start);
  for (let i = 0; i < 10; i++) {
    const candidate = path.join(current, 'RAPPORT_AGENTS.md');
    if (fs.existsSync(candidate)) return candidate;
    const parent = path.dirname(current);
    if (parent === current) break;
    current = parent;
  }
  return null;
}

function formatTimestamp() {
  const d = new Date();
  // WAT UTC+1
  const utc = d.getTime() + (d.getTimezoneOffset() * 60000);
  const wat = new Date(utc + (3600000 * 1));
  const pad = n => String(n).padStart(2, '0');
  const YYYY = wat.getFullYear();
  const MM = pad(wat.getMonth() + 1);
  const DD = pad(wat.getDate());
  const HH = pad(wat.getHours());
  const mm = pad(wat.getMinutes());
  const ss = pad(wat.getSeconds());
  return `${YYYY}-${MM}-${DD}T${HH}:${mm}:${ss}+01:00`;
}

function parseArgs() {
  const args = process.argv.slice(2);
  const options = {
    type: 'standard',
    agent: 'Agent inconnu',
    tache: 'Tâche non spécifiée',
    statut: 'COMPLÉTÉ',
    raison: 'DÉCISION REQUISE',
    situation: 'Situation non spécifiée',
    protocole: 'P-BLOQUANTS.md'
  };
  for (let i = 0; i < args.length; i++) {
    if (args[i].startsWith('--')) {
      const key = args[i].slice(2);
      if (i + 1 < args.length && !args[i + 1].startsWith('--')) {
        options[key] = args[i + 1];
        i++;
      }
    }
  }
  return options;
}

function generateStandard(agent, tache, statut) {
  const ts = formatTimestamp();
  return `
---
## RAPPORT — ${agent.toUpperCase()} — ${ts}

**Tâche :** ${tache}
**Agent(s) exécuté(s) :** ${agent}
**Statut :** ${statut}

### Fichiers modifiés
| Fichier | Lignes modifiées | Nature |
|---|---|---|
| _À compléter_ | — | — |

### Points de vigilance
_Aucun_

### Prochaine étape recommandée
_Aucune — tâche terminée_
`;
}

function generateBlocage(raison, situation, protocole) {
  const ts = formatTimestamp();
  return `
---
## BLOCAGE — ${raison.toUpperCase()} — ${ts}

**Règle déclenchée :** ${protocole}
**Situation :** ${situation}
**Options disponibles :**
  A. [À compléter]
  B. [À compléter]
**Décision requise :** validation explicite de l'utilisateur
**Action prise en attendant :** aucune modification
`;
}

function main() {
  const opts = parseArgs();
  const rapportPath = findRapportFile(process.cwd());
  if (!rapportPath) {
    console.error('❌ RAPPORT_AGENTS.md introuvable. Créez-le à la racine du projet.');
    process.exit(1);
  }

  const content = opts.type === 'standard'
    ? generateStandard(opts.agent, opts.tache, opts.statut)
    : generateBlocage(opts.raison, opts.situation, opts.protocole);

  fs.appendFileSync(rapportPath, content, 'utf8');
  console.log(`✅ Rapport ajouté dans ${rapportPath}`);
}

main();
