#!/usr/bin/env python3
"""
check_model_refs.py
Détecte toutes les références à des modèles IA dans le projet.
Utile avant toute modification de modèle pour savoir exactement
quels fichiers devront être mis à jour (P-BLOQUANTS.md §MODEL).
Usage : python .agents/tools/check_model_refs.py [--root /chemin/projet] [--ext .ts .js .py .md .json .env]
"""
import os
import re
import sys
from pathlib import Path
from dataclasses import dataclass, field


# Patterns de modèles IA connus (à étendre si nécessaire)
MODEL_PATTERNS = [
    # Gemini
    r"gemini[-_]?\d+[\.\-]?\d*[-_]?(?:flash|pro|ultra|nano)?",
    # GPT / OpenAI
    r"gpt[-_]?\d+[-_]?(?:turbo|mini|preview|o)?",
    r"o\d+(?:-mini|-preview)?",
    r"text-davinci-\d+",
    # Claude / Anthropic
    r"claude[-_]?\d+[\.\-]?\d*[-_]?(?:sonnet|haiku|opus)?",
    # DeepSeek
    r"deepseek[-_]?(?:chat|coder|v\d+)?",
    # Mistral
    r"mistral[-_]?(?:7b|8x7b|large|medium|small|tiny)?",
    # Groq
    r"llama[-_]?\d+[-_]?\w+",
    # Provider URLs/endpoints
    r"openai\.com/v\d+",
    r"api\.anthropic\.com",
    r"generativelanguage\.googleapis\.com",
    r"api\.groq\.com",
    r"api\.deepseek\.com",
    r"api\.mistral\.ai",
    # Env vars liées aux modèles
    r"(?:OPENAI|ANTHROPIC|GEMINI|GROQ|MISTRAL|DEEPSEEK)_(?:MODEL|API_KEY|BASE_URL)",
]

COMBINED_PATTERN = re.compile(
    '|'.join(f'({p})' for p in MODEL_PATTERNS),
    re.IGNORECASE
)

# Extensions à scanner
DEFAULT_EXTENSIONS = {'.ts', '.tsx', '.js', '.jsx', '.py', '.json', '.env', '.md', '.yaml', '.yml', '.toml'}
# Dossiers à ignorer
IGNORE_DIRS = {'.git', 'node_modules', '.next', 'dist', 'build', '__pycache__', '.venv', 'venv'}


@dataclass
class ModelRef:
    file: str
    line_no: int
    line: str
    match: str


def scan_file(path: Path) -> list[ModelRef]:
    """Scanne un fichier pour des références à des modèles IA."""
    refs = []
    try:
        content = path.read_text(encoding='utf-8', errors='ignore')
        for line_no, line in enumerate(content.splitlines(), 1):
            for match in COMBINED_PATTERN.finditer(line):
                refs.append(ModelRef(
                    file=str(path),
                    line_no=line_no,
                    line=line.strip(),
                    match=match.group(0)
                ))
    except Exception:
        pass
    return refs


def find_project_root(start: Path) -> Path:
    current = start
    for _ in range(10):
        if (current / ".agents").is_dir() or (current / "package.json").exists():
            return current
        parent = current.parent
        if parent == current:
            break
        current = parent
    return start


def check_model_refs(root: Path | None = None, extensions: set[str] | None = None) -> dict[str, list[ModelRef]]:
    """Scanne tout le projet pour des références à des modèles IA."""
    if root is None:
        root = find_project_root(Path.cwd())
    if extensions is None:
        extensions = DEFAULT_EXTENSIONS
    
    all_refs: dict[str, list[ModelRef]] = {}
    
    for dirpath, dirnames, filenames in os.walk(root):
        # Exclure les dossiers ignorés
        dirnames[:] = [d for d in dirnames if d not in IGNORE_DIRS]
        
        for filename in filenames:
            path = Path(dirpath) / filename
            if path.suffix.lower() in extensions:
                refs = scan_file(path)
                if refs:
                    rel_path = str(path.relative_to(root))
                    all_refs[rel_path] = refs
    
    return all_refs


def print_report(refs: dict[str, list[ModelRef]], root: Path) -> None:
    """Affiche le rapport des références trouvées."""
    total = sum(len(r) for r in refs.values())
    
    print(f"\n{'='*60}")
    print(f"CHECK MODEL REFS — {root}")
    print(f"{'='*60}")
    print(f"Fichiers avec références : {len(refs)}")
    print(f"Total références trouvées : {total}")
    
    if not refs:
        print("\n✅ Aucune référence à un modèle IA détectée.")
        return
    
    print(f"\n⚠️  RÉFÉRENCES DÉTECTÉES (à mettre à jour si modèle change) :\n")
    
    for file_path, file_refs in sorted(refs.items()):
        print(f"📄 {file_path}")
        for ref in file_refs:
            print(f"   L{ref.line_no:4d} | {ref.match:30s} | {ref.line[:80]}")
        print()
    
    print(f"\n{'='*60}")
    print(f"⚠️  Avant tout changement de modèle :")
    print(f"   Lire P-BLOQUANTS.md §MODEL")
    print(f"   Mettre à jour TOUS ces fichiers + la documentation")
    print(f"{'='*60}\n")


if __name__ == "__main__":
    import argparse
    parser = argparse.ArgumentParser(description="Détecte les références à des modèles IA dans le projet")
    parser.add_argument("--root", type=Path, default=None, help="Racine du projet")
    parser.add_argument("--ext", nargs="+", default=None, help="Extensions à scanner (ex: .ts .js .py)")
    args = parser.parse_args()
    
    root = args.root or find_project_root(Path.cwd())
    extensions = set(args.ext) if args.ext else DEFAULT_EXTENSIONS
    
    refs = check_model_refs(root=root, extensions=extensions)
    print_report(refs, root)
    
    sys.exit(0 if not refs else 1)
