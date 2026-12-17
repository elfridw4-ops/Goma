#!/usr/bin/env python3
"""
validate_agents.py
Vérifie que tous les agents référencés dans NOYAU.md existent bien sur disque.
Usage : python .agents/tools/validate_agents.py [--root /chemin/projet]
"""
import os
import re
import sys
from pathlib import Path


def find_project_root(start: Path) -> Path:
    """Remonte l'arborescence pour trouver la racine du projet (dossier contenant .agents/)."""
    current = start
    for _ in range(10):  # max 10 niveaux
        if (current / ".agents").is_dir():
            return current
        parent = current.parent
        if parent == current:
            break
        current = parent
    return start


def extract_agent_refs(content: str) -> list[str]:
    """Extrait tous les chemins de fichiers .md référencés dans le contenu."""
    # Patterns : `chemin/fichier.md` ou chemin/fichier.md entre | ou entre parenthèses
    patterns = [
        r'`([^`]*\.md)`',                    # backtick : `chemin/fichier.md`
        r'\[.*?\]\(([^)]*\.md)\)',           # lien markdown : [texte](chemin.md)
        r'\|\s*`([^`|]*\.md)`\s*\|',         # table : | `chemin.md` |
    ]
    refs = set()
    for pattern in patterns:
        for match in re.finditer(pattern, content):
            ref = match.group(1).strip()
            # Filtrer les refs qui ne sont pas des chemins de fichiers agents
            if ref and not ref.startswith('#') and '/' in ref:
                refs.add(ref)
    return list(refs)


def validate(root: Path | None = None) -> bool:
    """Valide la cohérence entre NOYAU.md et les fichiers sur disque."""
    if root is None:
        root = find_project_root(Path.cwd())
    
    noyau_path = root / ".agents" / "NOYAU.md"
    agents_root = root / ".agents"
    
    if not noyau_path.exists():
        print(f"❌ NOYAU.md introuvable : {noyau_path}")
        return False
    
    content = noyau_path.read_text(encoding="utf-8")
    refs = extract_agent_refs(content)
    
    missing = []
    found = []
    
    for ref in refs:
        # Normaliser le chemin
        ref_clean = ref.lstrip("./").lstrip(".agents/")
        
        # Tester plusieurs chemins possibles
        candidates = [
            agents_root / ref_clean,
            root / ref,
            agents_root / ref,
        ]
        
        exists = any(c.exists() for c in candidates)
        if exists:
            found.append(ref)
        else:
            missing.append(ref)
    
    print(f"\n{'='*60}")
    print(f"VALIDATION AGENTS — {noyau_path}")
    print(f"{'='*60}")
    print(f"Références trouvées dans NOYAU.md : {len(refs)}")
    print(f"Fichiers présents sur disque       : {len(found)}")
    print(f"Fichiers MANQUANTS                 : {len(missing)}")
    
    if missing:
        print(f"\n❌ AGENTS MANQUANTS ({len(missing)}) :")
        for m in sorted(missing):
            print(f"   → {m}")
        print()
        return False
    else:
        print(f"\n✅ Tous les agents référencés sont présents.\n")
        return True


if __name__ == "__main__":
    import argparse
    parser = argparse.ArgumentParser(description="Valide la cohérence NOYAU.md ↔ fichiers disque")
    parser.add_argument("--root", type=Path, default=None, help="Racine du projet (optionnel)")
    args = parser.parse_args()
    
    ok = validate(root=args.root)
    sys.exit(0 if ok else 1)
