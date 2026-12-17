#!/usr/bin/env node
/**
 * check_model_refs.js
 * Détecte toutes les références à des modèles IA dans le projet.
 * Utile avant toute modification de modèle pour savoir exactement
 * quels fichiers devront être mis à jour (P-BLOQUANTS.md §MODEL).
 * Usage : node .agents/tools/check_model_refs.js [--root /chemin/projet]
 */
const fs = require('fs');
const path = require('path');

const MODEL_PATTERNS = [
  /gemini[-_]?\d+[\.\-]?\d*[-_]?(?:flash|pro|ultra|nano)?/i,
  /gpt[-_]?\d+[-_]?(?:turbo|mini|preview|o)?/i,
  /\bo\d+(?:-mini|-preview)?\b/i,
  /text-davinci-\d+/i,
  /claude[-_]?\d+[\.\-]?\d*[-_]?(?:sonnet|haiku|opus)?/i,
  /deepseek[-_]?(?:chat|coder|v\d+)?/i,
  /mistral[-_]?(?:7b|8x7b|large|medium|small|tiny)?/i,
  /llama[-_]?\d+[-_]?\w+/i,
  /openai\.com\/v\d+/i,
  /api\.anthropic\.com/i,
  /generativelanguage\.googleapis\.com/i,
  /api\.groq\.com/i,
  /api\.deepseek\.com/i,
  /api\.mistral\.ai/i,
  /(?:OPENAI|ANTHROPIC|GEMINI|GROQ|MISTRAL|DEEPSEEK)_(?:MODEL|API_KEY|BASE_URL)/i,
];

const DEFAULT_EXTENSIONS = new Set([
  '.ts', '.tsx', '.js', '.jsx', '.py', '.json', '.env', '.md', '.yaml', '.yml', '.toml'
]);

const IGNORE_DIRS = new Set([
  '.git', 'node_modules', '.next', 'dist', 'build', '__pycache__', '.venv', 'venv', 'ARCHIVES'
]);

function findProjectRoot(start) {
  let current = path.resolve(start);
  for (let i = 0; i < 10; i++) {
    if (fs.existsSync(path.join(current, '.agents')) || fs.existsSync(path.join(current, 'package.json'))) {
      return current;
    }
    const parent = path.dirname(current);
    if (parent === current) break;
    current = parent;
  }
  return start;
}

function scanFile(filePath) {
  const refs = [];
  try {
    const content = fs.readFileSync(filePath, 'utf8');
    const lines = content.split('\n');
    lines.forEach((line, index) => {
      MODEL_PATTERNS.forEach(pattern => {
        const match = line.match(pattern);
        if (match) {
          refs.push({
            file: filePath,
            lineNo: index + 1,
            line: line.trim(),
            match: match[0]
          });
        }
      });
    });
  } catch (e) {
    // Ignore read errors
  }
  return refs;
}

function walkDir(dir, extensions, root, results) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.isDirectory()) {
      if (!IGNORE_DIRS.has(entry.name)) {
        walkDir(path.join(dir, entry.name), extensions, root, results);
      }
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase();
      if (extensions.has(ext)) {
        const fullPath = path.join(dir, entry.name);
        const fileRefs = scanFile(fullPath);
        if (fileRefs.length > 0) {
          const relPath = path.relative(root, fullPath);
          results[relPath] = fileRefs;
        }
      }
    }
  }
}

function main() {
  const root = findProjectRoot(process.cwd());
  const results = {};
  walkDir(root, DEFAULT_EXTENSIONS, root, results);

  const totalRefs = Object.values(results).reduce((acc, cur) => acc + cur.length, 0);
  const fileCount = Object.keys(results).length;

  console.log('='.repeat(60));
  console.log(`CHECK MODEL REFS — ${root}`);
  console.log('='.repeat(60));
  console.log(`Fichiers avec références : ${fileCount}`);
  console.log(`Total références trouvées : ${totalRefs}`);

  if (fileCount === 0) {
    console.log('\n✅ Aucune référence à un modèle IA détectée.\n');
    process.exit(0);
  }

  console.log('\n⚠️  RÉFÉRENCES DÉTECTÉES (à vérifier avant tout changement de modèle) :\n');
  Object.keys(results).sort().forEach(relPath => {
    console.log(`📄 ${relPath}`);
    results[relPath].forEach(ref => {
      console.log(`   L${String(ref.lineNo).padStart(4)} | ${ref.match.padEnd(25)} | ${ref.line.slice(0, 80)}`);
    });
    console.log();
  });

  console.log('='.repeat(60));
  console.log('⚠️  Avant tout changement de modèle :');
  console.log('   Lire P-BLOQUANTS.md §MODEL');
  console.log('   Mettre à jour TOUS ces fichiers + la documentation');
  console.log('='.repeat(60) + '\n');
}

main();
