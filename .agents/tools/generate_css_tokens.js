#!/usr/bin/env node
/**
 * generate_css_tokens.js — Générateur de Design Tokens CSS & Tailwind
 *
 * Extrait et compile les palettes et typographies de l'atelier (.agents/UI_UX/)
 * en variables CSS (:root) ou configuration Tailwind prête pour la production.
 *
 * Usage :
 *   node .agents/tools/generate_css_tokens.js --preset "encre-safran"
 *   node .agents/tools/generate_css_tokens.js --preset "ardoise-cuivre" --format tailwind
 *   node .agents/tools/generate_css_tokens.js --list
 */

const fs = require('fs');
const path = require('path');

const PRESETS = {
  'ardoise-cuivre': {
    name: 'Ardoise & Cuivre',
    mood: 'Sérieux, feutré, technique chaleureux (BTP, ingénierie, atelier)',
    bg: '#1B1E24',
    surface: '#252932',
    text: '#EDEAE4',
    textMuted: '#9BA3AF',
    accent1: '#B5652D',
    accent2: '#5C6B73',
    fontDisplay: 'Outfit, sans-serif',
    fontBody: 'Plus Jakarta Sans, sans-serif',
    fontMono: 'JetBrains Mono, monospace'
  },
  'encre-safran': {
    name: 'Encre & Safran',
    mood: 'Premium discret, contraste doux, gastronomie, média haut de gamme',
    bg: '#14151A',
    surface: '#23252C',
    text: '#E8E6E0',
    textMuted: '#8E919A',
    accent1: '#D8A03B',
    accent2: '#4A5568',
    fontDisplay: 'Fraunces, serif',
    fontBody: 'Inter, sans-serif',
    fontMono: 'Space Mono, monospace'
  },
  'basalte-menthe': {
    name: 'Basalte & Menthe',
    mood: 'Calme, clinique doux, santé, bien-être, productivité apaisante',
    bg: '#17191C',
    surface: '#22252A',
    text: '#E4E7E5',
    textMuted: '#8A8F8C',
    accent1: '#4E9A82',
    accent2: '#526E63',
    fontDisplay: 'Space Grotesk, sans-serif',
    fontBody: 'DM Sans, sans-serif',
    fontMono: 'IBM Plex Mono, monospace'
  },
  'graphite-laiton': {
    name: 'Graphite & Laiton',
    mood: 'Prestige sobre, juridique, finance privée, institutionnel retenu',
    bg: '#1C1C1E',
    surface: '#2A2A2D',
    text: '#EAE7DD',
    textMuted: '#959288',
    accent1: '#A9862F',
    accent2: '#3A3A3D',
    fontDisplay: 'Newsreader, serif',
    fontBody: 'Plus Jakarta Sans, sans-serif',
    fontMono: 'JetBrains Mono, monospace'
  },
  'suie-jade': {
    name: 'Suie & Jade',
    mood: 'Sombre et précieux, joaillerie, artisanat de précision, écologie tech',
    bg: '#191B18',
    surface: '#242822',
    text: '#E9EDE6',
    textMuted: '#889184',
    accent1: '#3D8168',
    accent2: '#4A4E46',
    fontDisplay: 'Cabinet Grotesk, sans-serif',
    fontBody: 'Satoshi, sans-serif',
    fontMono: 'Fira Code, monospace'
  }
};

function parseArgs() {
  const args = process.argv.slice(2);
  const options = {
    preset: 'ardoise-cuivre',
    format: 'css', // 'css', 'tailwind', 'json'
    out: null,
    list: false
  };

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--preset' || arg === '-p') options.preset = args[++i];
    else if (arg === '--format' || arg === '-f') options.format = args[++i].toLowerCase();
    else if (arg === '--out' || arg === '-o') options.out = args[++i];
    else if (arg === '--list' || arg === '-l') options.list = true;
    else if (arg === '--help' || arg === '-h') {
      console.log(`
Générateur de Design Tokens CSS / Tailwind
Options :
  --preset, -p    Nom du preset (défaut : ardoise-cuivre)
  --format, -f    Format de sortie : css | tailwind | json (défaut : css)
  --out, -o       Fichier de destination (optionnel, affiche sur stdout par défaut)
  --list, -l      Lister tous les presets disponibles
      `);
      process.exit(0);
    }
  }
  return options;
}

function generateCSS(preset) {
  return `/* ============================================================
 * DESIGN TOKENS : ${preset.name}
 * Mood : ${preset.mood}
 * ============================================================ */

:root {
  /* Couleurs Fondamentales */
  --bg-primary: ${preset.bg};
  --bg-surface: ${preset.surface};
  --text-primary: ${preset.text};
  --text-muted: ${preset.textMuted};

  /* Accents Métier */
  --color-accent-1: ${preset.accent1};
  --color-accent-2: ${preset.accent2};

  /* Typographies */
  --font-display: '${preset.fontDisplay}';
  --font-body: '${preset.fontBody}';
  --font-mono: '${preset.fontMono}';

  /* Échelles d'espacement sémantiques */
  --space-unit: 8px;
  --space-xs: calc(var(--space-unit) * 0.5); /* 4px */
  --space-sm: var(--space-unit);             /* 8px */
  --space-md: calc(var(--space-unit) * 2);   /* 16px */
  --space-lg: calc(var(--space-unit) * 3);   /* 24px */
  --space-xl: calc(var(--space-unit) * 4);   /* 32px */
  --space-2xl: calc(var(--space-unit) * 6);  /* 48px */

  /* Rayons de bordure */
  --radius-sm: 4px;
  --radius-md: 8px;
  --radius-lg: 14px;
  --radius-full: 9999px;
}
`;
}

function generateTailwind(preset) {
  return `// Tailwind config snippet pour : ${preset.name}
module.exports = {
  theme: {
    extend: {
      colors: {
        background: '${preset.bg}',
        surface: '${preset.surface}',
        content: {
          DEFAULT: '${preset.text}',
          muted: '${preset.textMuted}',
        },
        brand: {
          primary: '${preset.accent1}',
          secondary: '${preset.accent2}',
        }
      },
      fontFamily: {
        display: ['${preset.fontDisplay.split(',')[0].trim()}', 'sans-serif'],
        body: ['${preset.fontBody.split(',')[0].trim()}', 'sans-serif'],
        mono: ['${preset.fontMono.split(',')[0].trim()}', 'monospace'],
      }
    }
  }
};
`;
}

function main() {
  const options = parseArgs();

  if (options.list) {
    console.log('='.repeat(65));
    console.log('🎨 PRESETS DE DESIGN TOKENS DISPONIBLES :');
    console.log('='.repeat(65));
    for (const [key, p] of Object.entries(PRESETS)) {
      console.log(`• ${key.padEnd(18)} : ${p.name}`);
      console.log(`  └─ Ambiance : ${p.mood}`);
      console.log(`  └─ Fond : ${p.bg} | Texte : ${p.text} | Accent : ${p.accent1}\n`);
    }
    return;
  }

  const selectedPreset = PRESETS[options.preset.toLowerCase()];
  if (!selectedPreset) {
    console.error(`❌ Preset inconnu : "${options.preset}". Utilisez --list pour voir les choix.`);
    process.exit(1);
  }

  let output = '';
  if (options.format === 'tailwind') {
    output = generateTailwind(selectedPreset);
  } else if (options.format === 'json') {
    output = JSON.stringify(selectedPreset, null, 2);
  } else {
    output = generateCSS(selectedPreset);
  }

  if (options.out) {
    fs.writeFileSync(path.resolve(options.out), output, 'utf8');
    console.log(`✅ Tokens exportés avec succès dans : ${options.out}`);
  } else {
    console.log(output);
  }
}

main();
