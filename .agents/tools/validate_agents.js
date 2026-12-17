const fs = require('fs');
const path = require('path');

function findProjectRoot(start) {
    let current = path.resolve(start);
    for (let i = 0; i < 10; i++) {
        if (fs.existsSync(path.join(current, '.agents'))) {
            return current;
        }
        const parent = path.dirname(current);
        if (parent === current) break;
        current = parent;
    }
    return start;
}

function extractAgentRefs(content) {
    const patterns = [
        /`([^`]*\.md)`/g,
        /\[.*?\]\(([^)]*\.md)\)/g,
        /\|\s*`([^`|]*\.md)`\s*\|/g
    ];
    const refs = new Set();
    for (const p of patterns) {
        let match;
        while ((match = p.exec(content)) !== null) {
            const ref = match[1].trim();
            if (ref && !ref.startsWith('#') && (ref.includes('/') || ref.endsWith('.md'))) {
                refs.add(ref);
            }
        }
    }
    return Array.from(refs);
}

function validate() {
    const root = findProjectRoot(process.cwd());
    const noyauPath = path.join(root, '.agents', 'NOYAU.md');
    const agentsRoot = path.join(root, '.agents');

    if (!fs.existsSync(noyauPath)) {
        console.error(`❌ NOYAU.md introuvable : ${noyauPath}`);
        process.exit(1);
    }

    const content = fs.readFileSync(noyauPath, 'utf8');
    const refs = extractAgentRefs(content);

    const missing = [];
    const found = [];

    for (const ref of refs) {
        const refClean = ref.replace(/^\.\//, '').replace(/^\.agents[\/\\]/, '');
        const candidates = [
            path.join(agentsRoot, refClean),
            path.join(root, ref),
            path.join(agentsRoot, ref),
            path.join(root, refClean)
        ];

        const exists = candidates.some(c => fs.existsSync(c));
        if (exists) {
            found.push(ref);
        } else {
            missing.push(ref);
        }
    }

    console.log('='.repeat(60));
    console.log(`VALIDATION AGENTS — ${noyauPath}`);
    console.log('='.repeat(60));
    console.log(`Références trouvées dans NOYAU.md : ${refs.length}`);
    console.log(`Fichiers présents sur disque       : ${found.length}`);
    console.log(`Fichiers MANQUANTS                 : ${missing.length}`);

    if (missing.length > 0) {
        console.log(`\n❌ AGENTS MANQUANTS (${missing.length}) :`);
        missing.sort().forEach(m => console.log(`   → ${m}`));
        console.log();
        process.exit(1);
    } else {
        console.log(`\n✅ Tous les agents référencés sont présents.\n`);
        process.exit(0);
    }
}

validate();
