#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
doctor.py — Diagnostic Complet de Santé du Système d'Agents

Vérifie :
1. Présence et synchronisation des points d'entrée (GEMINI.md, CLAUDE.md, AGENTS.md, etc.)
2. Concordance NOYAU.md ↔ fichiers physiques (100% couverture)
3. Détection des agents orphelins (fichiers existants non référencés)
4. Intégrité syntaxique des fichiers Markdown (blocs de code fermés)
5. Intégrité des hyperliens relatifs internes
6. Détection de corruptions d'encodage (mojibake)
7. Présence et format du journal RAPPORT_AGENTS.md

Usage : python .agents/tools/doctor.py
"""

import os
import re
import sys
from pathlib import Path


def find_project_root(start: Path) -> Path:
    current = start.resolve()
    for _ in range(10):
        if (current / ".agents").exists():
            return current
        parent = current.parent
        if parent == current:
            break
        current = parent
    return start.resolve()


def get_all_files(directory: Path, filter_ext=(".md",), ignore_dirs=("node_modules", ".git", "ARCHIVES", ".next", "dist", "build")):
    results = []
    try:
        for root, dirs, files in os.walk(directory):
            dirs[:] = [d for d in dirs if d not in ignore_dirs]
            for f in files:
                if any(f.lower().endswith(ext) for ext in filter_ext):
                    results.append(Path(root) / f)
    except Exception as e:
        print(f"Erreur parcours {directory}: {e}")
    return results


def run_doctor():
    root = find_project_root(Path.cwd())
    agents_root = root / ".agents"
    issues = 0
    warnings = 0

    print("=" * 70)
    print("🩺 AGENTS PROTOCOL DOCTOR — Diagnostic Système (Python)")
    print(f"Racine détectée : {root}")
    print("=" * 70)

    # 1. Contrôle des points d'entrée
    print("\n[1/7] Contrôle des points d'entrée multi-environnements...")
    entry_points = [
        ("GEMINI.md", "Antigravity / Gemini CLI"),
        ("CLAUDE.md", "Claude Code"),
        ("AGENTS.md", "Fallback universel IDEs"),
        (".agents/AGENTS.md", "Charte interne"),
        ("RAPPORT_AGENTS.md", "Journal centralisé"),
    ]

    for rel_path, role in entry_points:
        target = root / rel_path
        if target.exists():
            print(f"  ✅ {rel_path:<20} [{role}]")
        else:
            print(f"  ❌ MANQUANT : {rel_path} ({role})")
            issues += 1

    # 2. Contrôle de NOYAU.md
    print("\n[2/7] Contrôle de NOYAU.md et synchronisation des agents...")
    noyau_path = agents_root / "NOYAU.md"
    if not noyau_path.exists():
        print("  ❌ NOYAU.md introuvable !")
        issues += 1
        return

    try:
        with open(noyau_path, "r", encoding="utf-8") as f:
            noyau_content = f.read()
    except Exception as e:
        print(f"  ❌ Erreur lecture NOYAU.md : {e}")
        issues += 1
        return

    ref_patterns = [r"`([^`]*\.md)`", r"\|\s*`([^`|]*\.md)`\s*\|"]
    refs = set()
    for pattern in ref_patterns:
        for m in re.finditer(pattern, noyau_content):
            ref = m.group(1).strip()
            if ref and not ref.startswith("#") and ("/" in ref or ref.endswith(".md")):
                refs.add(ref)

    missing_refs = 0
    for ref in refs:
        ref_clean = re.sub(r"^\./", "", ref)
        ref_clean = re.sub(r"^\.agents[/\\]", "", ref_clean)
        candidates = [
            agents_root / ref_clean,
            root / ref,
            agents_root / ref,
            root / ref_clean,
        ]
        if not any(c.exists() for c in candidates):
            print(f"  ❌ Référence introuvable sur disque : {ref}")
            missing_refs += 1
            issues += 1

    if missing_refs == 0:
        print(f"  ✅ {len(refs)} références dans NOYAU.md vérifiées et confirmées présentes.")

    # 3. Détection des agents orphelins
    print("\n[3/7] Recherche d'agents orphelins (non répertoriés)...")
    all_agent_files = get_all_files(agents_root, filter_ext=(".md",))
    orphan_count = 0
    for file_path in all_agent_files:
        rel_to_agents = file_path.relative_to(agents_root).as_posix()
        base_name = file_path.name
        if rel_to_agents in ("NOYAU.md", "AGENTS.md") or rel_to_agents.startswith("PROTOCOLES/") or rel_to_agents.startswith("tools/") or rel_to_agents.startswith("skills/_archive/") or "pricing-skill/" in rel_to_agents:
            continue
        is_indexed = any(rel_to_agents in r or r.endswith(base_name) for r in refs)
        if not is_indexed:
            print(f"  ⚠️  Fichier non répertorié dans NOYAU.md : {rel_to_agents}")
            orphan_count += 1
            warnings += 1

    if orphan_count == 0:
        print("  ✅ Tous les fichiers agents actifs sont correctement indexés dans NOYAU.md.")

    # 4. Intégrité syntaxique (blocs de code fermés)
    print("\n[4/7] Audit syntaxique des fichiers Markdown (blocs de code)...")
    syntax_errors = 0
    for file_path in all_agent_files:
        try:
            with open(file_path, "r", encoding="utf-8", errors="replace") as f:
                lines = f.readlines()
        except Exception:
            continue

        in_fence = False
        fence_line = 0
        for idx, line in enumerate(lines, 1):
            if line.strip().startswith("```"):
                in_fence = not in_fence
                if in_fence:
                    fence_line = idx

        if in_fence:
            rel = file_path.relative_to(root).as_posix()
            print(f"  ❌ Bloc de code non fermé dans {rel} (ouvert ligne {fence_line})")
            syntax_errors += 1
            issues += 1

    if syntax_errors == 0:
        print("  ✅ Syntaxe de clôture des blocs markdown validée sur l'ensemble des fichiers.")

    # 5. Vérification des hyperliens relatifs markdown
    print("\n[5/7] Vérification des hyperliens relatifs markdown...")
    broken_links = 0
    link_regex = re.compile(r"\[([^\]]+)\]\(([^)]+\.md)(?:#[^)]*)?\)")
    for file_path in all_agent_files:
        try:
            with open(file_path, "r", encoding="utf-8", errors="replace") as f:
                content = f.read()
        except Exception:
            continue

        for m in link_regex.finditer(content):
            target = m.group(2)
            if target.startswith("http://") or target.startswith("https://"):
                continue
            if target.startswith("file:///"):
                continue
            target_path = (file_path.parent / target).resolve()
            if not target_path.exists():
                clean_target = target.lstrip("/")
                root_path = (root / clean_target).resolve()
                agents_path = (agents_root / clean_target).resolve()
                if not root_path.exists() and not agents_path.exists():
                    rel = file_path.relative_to(root).as_posix()
                    print(f"  ⚠️  Lien cassé dans {rel} : [{m.group(1)}]({target})")
                    broken_links += 1
                    warnings += 1

    if broken_links == 0:
        print("  ✅ Tous les hyperliens markdown relatifs sont valides.")

    # 6. Détection de mojibake
    print("\n[6/7] Analyse d'encodage et détection de mojibake...")
    mojibake_found = 0
    for file_path in all_agent_files:
        try:
            with open(file_path, "r", encoding="utf-8", errors="replace") as f:
                content = f.read()
            if "\ufffd" in content or "\u01f8" in content:
                rel = file_path.relative_to(root).as_posix()
                print(f"  ❌ Caractères corrompus détectés dans : {rel}")
                mojibake_found += 1
                issues += 1
        except Exception:
            pass

    if mojibake_found == 0:
        print("  ✅ Aucun caractère corrompu ni artefact d'encodage détecté (100% UTF-8 propre).")

    # 7. Contrôle du journal RAPPORT_AGENTS.md
    print("\n[7/7] Contrôle du journal de bord RAPPORT_AGENTS.md...")
    rapport_path = root / "RAPPORT_AGENTS.md"
    if rapport_path.exists():
        try:
            with open(rapport_path, "r", encoding="utf-8") as f:
                rap_content = f.read()
            has_header = "# RAPPORT_AGENTS.md" in rap_content
            report_count = len(re.findall(r"## RAPPORT", rap_content))
            if has_header and report_count > 0:
                print(f"  ✅ RAPPORT_AGENTS.md actif avec {report_count} rapports enregistrés.")
            else:
                print("  ⚠️  RAPPORT_AGENTS.md existe mais ne contient pas d'entrée formalisée.")
                warnings += 1
        except Exception as e:
            print(f"  ❌ Erreur lecture RAPPORT_AGENTS.md : {e}")
            issues += 1
    else:
        print("  ❌ RAPPORT_AGENTS.md absent.")
        issues += 1

    # Bilan
    print("\n" + "=" * 70)
    if issues == 0 and warnings == 0:
        print("🎉 DIAGNOSTIC PARFAIT : Le système d'agents est 100% sain et opérationnel !")
    elif issues == 0:
        print(f"⚠️  DIAGNOSTIC POSITIF AVEC AVERTISSEMENTS : 0 erreur critique, {warnings} avertissement(s).")
    else:
        print(f"❌ DIAGNOSTIC ÉCHOUÉ : {issues} erreur(s) critique(s), {warnings} avertissement(s).")
    print("=" * 70 + "\n")

    sys.exit(0 if issues == 0 else 1)


if __name__ == "__main__":
    run_doctor()
