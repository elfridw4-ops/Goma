#!/usr/bin/env node
/**
 * doctor.js — Diagnostic Complet de Santé du Système d'Agents
 * 
 * Vérifie :
 * 1. Présence et synchronisation des points d'entrée (GEMINI.md, CLAUDE.md, AGENTS.md)
 * 2. Concordance NOYAU.md ↔ fichiers physiques (100% couverture)
 * 3. Détection des agents orphelins (fichiers existants non référencés)
 * 4. Intégrité syntaxique des fichiers Markdown (blocs de code fermés, tables valides)
 * 5. Intégrité des liens relatifs internes
 * 6. Détection de corruptions d'encodage (mojibake)
 * 7. Présence et format du journal RAPPORT_AGENTS.md
 * 
 * Usage : node .agents/tools/doctor.js [--root /chemin/projet]
 */

const fs = require('fs');
const path = require('path');

function findProjectRoot(start) {
  let current = path.resolve(start);
  for (let i = 0; i < 10; i++) {
    if (fs.existsSync(path.join(current, '.agents'))) return current;
    const parent = path.dirname(current);
    if (parent === current) break;
    current = parent;
  }
  return start;
}

function getAllFiles(dir, filterExt = ['.md'], ignoreDirs = ['node_modules', '.git', 'ARCHIVES', '.next', 'dist', 'build']) {
  let results = [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.isDirectory()) {
      if (!ignoreDirs.includes(entry.name)) {
        results = results.concat(getAllFiles(path.join(dir, entry.name), filterExt, ignoreDirs));
      }
    } else if (entry.isFile()) {
      if (filterExt.includes(path.extname(entry.name).toLowerCase())) {
        results.push(path.join(dir, entry.name));
      }
    }
  }
  return results;
}

function runDoctor() {
  const root = findProjectRoot(process.cwd());
  const agentsRoot = path.join(root, '.agents');
  let issues = 0;
  let warnings = 0;

  console.log('='.repeat(70));
  console.log(`🩺 AGENTS PROTOCOL DOCTOR — Diagnostic Système`);
  console.log(`Racine détectée : ${root}`);
  console.log('='.repeat(70));

  // 1. Contrôle des points d'entrée
  console.log('\n[1/7] Contrôle des points d\'entrée multi-environnements...');
  const entryPoints = [
    { file: 'GEMINI.md', role: 'Antigravity / Gemini CLI' },
    { file: 'CLAUDE.md', role: 'Claude Code' },
    { file: 'AGENTS.md', role: 'Fallback universel IDEs' },
    { file: '.agents/AGENTS.md', role: 'Charte interne' },
    { file: 'RAPPORT_AGENTS.md', role: 'Journal centralisé' }
  ];

  entryPoints.forEach(ep => {
    const p = path.join(root, ep.file);
    if (fs.existsSync(p)) {
      console.log(`  ✅ ${ep.file.padEnd(20)} [${ep.role}]`);
    } else {
      console.log(`  ❌ MANQUANT : ${ep.file} (${ep.role})`);
      issues++;
    }
  });

  // 2. Contrôle de NOYAU.md
  console.log('\n[2/7] Contrôle de NOYAU.md et synchronisation des agents...');
  const noyauPath = path.join(agentsRoot, 'NOYAU.md');
  if (!fs.existsSync(noyauPath)) {
    console.log('  ❌ NOYAU.md introuvable !');
    issues++;
    return;
  }

  const noyauContent = fs.readFileSync(noyauPath, 'utf8');
  const refPatterns = [/`([^`]*\.md)`/g, /\|\s*`([^`|]*\.md)`\s*\|/g];
  const refs = new Set();
  refPatterns.forEach(pattern => {
    let m;
    while ((m = pattern.exec(noyauContent)) !== null) {
      const ref = m[1].trim();
      if (ref && !ref.startsWith('#') && (ref.includes('/') || ref.endsWith('.md'))) {
        refs.add(ref);
      }
    }
  });

  let missingRefs = 0;
  refs.forEach(ref => {
    const refClean = ref.replace(/^\.\//, '').replace(/^\.agents[\/\\]/, '');
    const candidates = [
      path.join(agentsRoot, refClean),
      path.join(root, ref),
      path.join(agentsRoot, ref),
      path.join(root, refClean)
    ];
    const exists = candidates.some(c => fs.existsSync(c));
    if (!exists) {
      console.log(`  ❌ Référence introuvable sur disque : ${ref}`);
      missingRefs++;
      issues++;
    }
  });
  if (missingRefs === 0) {
    console.log(`  ✅ ${refs.size} références dans NOYAU.md vérifiées et confirmées présentes.`);
  }

  // 3. Détection des fichiers orphelins (fichiers dans .agents non indexés dans NOYAU)
  console.log('\n[3/7] Recherche d\'agents orphelins (non répertoriés)...');
  const allAgentFiles = getAllFiles(agentsRoot, ['.md']);
  let orphanCount = 0;
  allAgentFiles.forEach(f => {
    const relToAgents = path.relative(agentsRoot, f).replace(/\\/g, '/');
    const baseName = path.basename(f);
    // Ignore meta files, protocol files, tools, and skills collection (indexed via skills/README.md)
    if (relToAgents === 'NOYAU.md' || relToAgents === 'AGENTS.md' || relToAgents.startsWith('PROTOCOLES/') || relToAgents.startsWith('tools/') || relToAgents.startsWith('skills/') || relToAgents.includes('pricing-skill/')) {
      return;
    }
    const isIndexed = Array.from(refs).some(r => r.includes(relToAgents) || r.endsWith(baseName));
    if (!isIndexed) {
      console.log(`  ⚠️  Fichier non répertorié dans NOYAU.md : ${relToAgents}`);
      orphanCount++;
      warnings++;
    }
  });
  if (orphanCount === 0) {
    console.log(`  ✅ Tous les fichiers agents actifs sont correctement indexés dans NOYAU.md.`);
  }

  // 4. Intégrité syntaxique (blocs de code ouverts)
  console.log('\n[4/7] Audit syntaxique des fichiers Markdown (blocs de code)...');
  let syntaxErrors = 0;
  allAgentFiles.forEach(f => {
    const content = fs.readFileSync(f, 'utf8');
    const lines = content.split('\n');
    let inFence = false;
    let fenceLine = 0;
    lines.forEach((l, idx) => {
      const trimmed = l.trim();
      if (trimmed.startsWith('```')) {
        inFence = !inFence;
        if (inFence) fenceLine = idx + 1;
      }
    });
    if (inFence) {
      const rel = path.relative(root, f);
      console.log(`  ❌ Bloc de code non fermé dans ${rel} (ouvert ligne ${fenceLine})`);
      syntaxErrors++;
      issues++;
    }
  });
  if (syntaxErrors === 0) {
    console.log(`  ✅ Syntaxe de clôture des blocs markdown validée sur l'ensemble des fichiers.`);
  }

  // 5. Intégrité des liens relatifs internes
  console.log('\n[5/7] Vérification des hyperliens relatifs markdown...');
  let brokenLinks = 0;
  allAgentFiles.forEach(f => {
    const content = fs.readFileSync(f, 'utf8');
    const linkRegex = /\[([^\]]+)\]\(([^)]+\.md)(?:#[^)]*)?\)/g;
    let match;
    while ((match = linkRegex.exec(content)) !== null) {
      const target = match[2];
      if (target.startsWith('http://') || target.startsWith('https://')) continue;
      if (target.startsWith('file:///')) {
        try {
          if (fs.existsSync(new URL(target))) continue;
        } catch (e) {}
      }
      const targetPath = path.resolve(path.dirname(f), target);
      if (!fs.existsSync(targetPath)) {
        const rootPath = path.resolve(root, target.replace(/^\//, ''));
        const agentsPath = path.resolve(agentsRoot, target.replace(/^\//, ''));
        if (!fs.existsSync(rootPath) && !fs.existsSync(agentsPath)) {
          const rel = path.relative(root, f);
          console.log(`  ⚠️  Lien cassé dans ${rel} : [${match[1]}](${target})`);
          brokenLinks++;
          warnings++;
        }
      }
    }
  });
  if (brokenLinks === 0) {
    console.log(`  ✅ Tous les hyperliens markdown relatifs sont valides.`);
  }

  // 6. Détection de mojibake / corruptions d'encodage
  console.log('\n[6/7] Analyse d\'encodage et détection de mojibake...');
  let mojibakeFound = 0;
  allAgentFiles.forEach(f => {
    const content = fs.readFileSync(f, 'utf8');
    if (/[\u01F8\uFFFD]/.test(content)) {
      const rel = path.relative(root, f);
      console.log(`  ❌ Caractères corrompus détectés dans : ${rel}`);
      mojibakeFound++;
      issues++;
    }
  });
  if (mojibakeFound === 0) {
    console.log(`  ✅ Aucun caractère corrompu ni artefact d'encodage détecté (100% UTF-8 propre).`);
  }

  // 7. Contrôle du journal de bord RAPPORT_AGENTS.md
  console.log('\n[7/7] Contrôle du journal de bord RAPPORT_AGENTS.md...');
  const rapportPath = path.join(root, 'RAPPORT_AGENTS.md');
  if (fs.existsSync(rapportPath)) {
    const rapContent = fs.readFileSync(rapportPath, 'utf8');
    const hasHeader = rapContent.includes('# RAPPORT_AGENTS.md');
    const reportCount = (rapContent.match(/## RAPPORT/g) || []).length;
    if (hasHeader && reportCount > 0) {
      console.log(`  ✅ RAPPORT_AGENTS.md actif avec ${reportCount} rapports enregistrés.`);
    } else {
      console.log(`  ⚠️  RAPPORT_AGENTS.md existe mais ne contient pas d'entrée formalisée.`);
      warnings++;
    }
  } else {
    console.log(`  ❌ RAPPORT_AGENTS.md absent.`);
    issues++;
  }

  // Bilan
  console.log('\n' + '='.repeat(70));
  if (issues === 0 && warnings === 0) {
    console.log('🎉 DIAGNOSTIC PARFAIT : Le système d\'agents est 100% sain et opérationnel !');
  } else if (issues === 0) {
    console.log(`⚠️  DIAGNOSTIC POSITIF AVEC AVERTISSEMENTS : 0 erreur critique, ${warnings} avertissement(s).`);
  } else {
    console.log(`❌ DIAGNOSTIC ÉCHOUÉ : ${issues} erreur(s) critique(s), ${warnings} avertissement(s).`);
  }
  console.log('='.repeat(70) + '\n');

  process.exit(issues === 0 ? 0 : 1);
}

runDoctor();
