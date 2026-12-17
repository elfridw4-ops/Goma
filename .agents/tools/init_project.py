#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
init_project.py — Initialisateur Universel de Protocole d'Agents (Python)

Permet d'injecter en une commande l'ensemble du système d'agents, de protocoles
et de points d'entrée dans n'importe quel projet cible.

Usage :
    python .agents/tools/init_project.py --target /chemin/vers/projet
    python .agents/tools/init_project.py /chemin/vers/projet [--force] [--name "MonProjet"]
"""

import argparse
import os
import shutil
import subprocess
import sys
from datetime import datetime, timezone, timedelta
from pathlib import Path


def get_timestamp_wat() -> str:
    tz_wat = timezone(timedelta(hours=1))
    now = datetime.now(tz_wat)
    return now.strftime("%Y-%m-%dT%H:%M:%S+01:00")


def find_source_root() -> Path:
    current = Path(__file__).resolve().parent
    for _ in range(10):
        if (current / ".agents").exists() and (current / "GEMINI.md").exists():
            return current
        parent = current.parent
        if parent == current:
            break
        current = parent
    return Path(__file__).resolve().parent.parent.parent


def copy_tree_filtered(src: Path, dest: Path, exclude_names=None, force=False, dry_run=False) -> int:
    if exclude_names is None:
        exclude_names = set()
    else:
        exclude_names = set(exclude_names)

    if not dest.exists() and not dry_run:
        dest.mkdir(parents=True, exist_ok=True)

    count = 0
    for item in src.iterdir():
        if item.name in exclude_names:
            continue
        dest_item = dest / item.name
        if item.is_dir():
            count += copy_tree_filtered(item, dest_item, exclude_names, force, dry_run)
        elif item.is_file():
            if dest_item.exists() and not force:
                continue
            if not dry_run:
                shutil.copy2(item, dest_item)
            count += 1
    return count


def run_init():
    parser = argparse.ArgumentParser(description="Initialisateur Universel de Protocole d'Agents")
    parser.add_argument("pos_target", nargs="?", default="", help="Chemin du dossier projet cible")
    parser.add_argument("--target", "-t", default="", help="Chemin du dossier projet cible")
    parser.add_argument("--name", "-n", default="", help="Nom du projet")
    parser.add_argument("--force", "-f", action="store_true", help="Écraser les fichiers existants")
    parser.add_argument("--dry-run", "-d", action="store_true", help="Simuler l'installation")
    parser.add_argument("--no-doctor", action="store_true", help="Ne pas exécuter le diagnostic après l'installation")
    parser.add_argument("--include-archives", action="store_true", help="Inclure .agents/ARCHIVES/")

    args = parser.parse_args()
    target_str = args.target or args.pos_target
    source_root = find_source_root()

    print("=" * 70)
    print("🚀 INITIALISATEUR DE PROTOCOLE D'AGENTS (Python)")
    print(f"Source du protocole : {source_root}")
    print("=" * 70)

    if not target_str:
        print("\n❌ Erreur : Dossier cible non spécifié.")
        print("Usage : python init_project.py <chemin_cible> [--force]")
        sys.exit(1)

    target_root = Path(target_str).resolve()
    project_name = args.name or target_root.name

    print(f"\nCible      : {target_root}")
    print(f"Nom projet : {project_name}")
    print(f"Mode       : {'🔍 SIMULATION (dry-run)' if args.dry_run else '⚡ INSTALLATION RÉELLE'}")
    print(f"Force      : {'Oui (écrasement actif)' if args.force else 'Non (fichiers existants préservés)'}")

    if target_root == source_root:
        print("\n❌ Erreur : Le dossier cible ne peut pas être le dossier source du protocole lui-même.")
        sys.exit(1)

    # 1. Dossier cible
    if not target_root.exists():
        if not args.dry_run:
            target_root.mkdir(parents=True, exist_ok=True)
        print(f"\n[1/5] Dossier cible créé : {target_root}")
    else:
        print(f"\n[1/5] Dossier cible vérifié : {target_root}")

    # 2. Points d'entrée
    print("\n[2/5] Déploiement des points d'entrée universels...")
    entry_files = ["GEMINI.md", "CLAUDE.md", "AGENTS.md", "AISTUDIO.md"]
    for ef in entry_files:
        src = source_root / ef
        dest = target_root / ef
        if not src.exists():
            continue
        if dest.exists() and not args.force:
            print(f"  ℹ️  {ef:<20} [déjà présent - ignoré]")
        else:
            if not args.dry_run:
                shutil.copy2(src, dest)
            print(f"  ✅ {ef:<20} [installé]")

    # 3. Dossier .agents/
    print("\n[3/5] Déploiement du système de gouvernance (.agents/)...")
    agents_src = source_root / ".agents"
    agents_dest = target_root / ".agents"
    exclude_list = {"node_modules", ".git"}
    if not args.include_archives:
        exclude_list.add("ARCHIVES")

    agents_copied = copy_tree_filtered(agents_src, agents_dest, exclude_list, force=args.force, dry_run=args.dry_run)
    print(f"  ✅ Dossier .agents/ synchronisé (~{agents_copied} fichiers transférés)")

    # 4. Dossier plans/
    print("\n[4/5] Initialisation du répertoire /plans/...")
    plans_dest = target_root / "plans"
    if not plans_dest.exists() and not args.dry_run:
        plans_dest.mkdir(parents=True, exist_ok=True)

    for pt in ["README.md", "TEMPLATE_PLAN.md"]:
        src = source_root / "plans" / pt
        dest = plans_dest / pt
        if src.exists():
            if dest.exists() and not args.force:
                print(f"  ℹ️  plans/{pt:<16} [déjà présent - ignoré]")
            else:
                if not args.dry_run:
                    shutil.copy2(src, dest)
                print(f"  ✅ plans/{pt:<16} [installé]")

    # 5. RAPPORT_AGENTS.md vierge
    print("\n[5/5] Génération du journal de bord RAPPORT_AGENTS.md...")
    rapport_dest = target_root / "RAPPORT_AGENTS.md"
    if rapport_dest.exists() and not args.force:
        print("  ℹ️  RAPPORT_AGENTS.md déjà présent - conservé.")
    else:
        timestamp = get_timestamp_wat()
        initial_report = f"""# RAPPORT_AGENTS.md — Journal des Rapports
> Fichier append-only. Ne jamais écraser. Toujours ajouter à la fin.
> Format défini dans : .agents/PROTOCOLES/P-RAPPORTS.md
> Fuseau horaire : WAT (UTC+1) — format YYYY-MM-DDTHH:MM:SS+01:00

---

## RAPPORT — INITIALISATION — {timestamp}

**Tâche :** Déploiement et initialisation du protocole universel d'agents
**Projet :** {project_name}
**Agent(s) :** init_project
**Statut :** INITIALISÉ AVEC SUCCÈS

### Composants installés
| Élément | Description |
|---|---|
| `GEMINI.md` | Point d'entrée auto-chargé pour Antigravity / Gemini CLI |
| `CLAUDE.md` | Point d'entrée auto-chargé pour Claude Code |
| `AGENTS.md` | Fallback universel pour Cursor, Windsurf, VS Code |
| `AISTUDIO.md` | Point d'entrée + System Instruction pour Google AI Studio |
| `.agents/NOYAU.md` | Répertoire et routeur d'orchestration (71 agents & workflows + 102 skills actifs — 727 archivés localement dans `.agents/skills/_archive/`) |
| `.agents/PROTOCOLES/` | Protocoles bloquants, Fix-It, Auto-Agent, Rapports |
| `.agents/skills/` | 102 skills actifs (sécurité applicative web/API/mobile ~93, autres non-cyber 9) — les autres sont archivés localement dans `.agents/skills/_archive/` |
| `.agents/tools/` | Outils de validation, contrôle de modèles IA et diagnostic (doctor) |
| `/plans/` | Dossier réservé aux plans préalables obligatoires (§PLAN) |
| `RAPPORT_AGENTS.md` | Journal centralisé des actions et clôtures |

### Recommandations immédiates
1. Configurer les variables d'environnement nécessaires dans le projet
2. Lancer le diagnostic de santé : `node .agents/tools/doctor.js` (ou `python .agents/tools/doctor.py`)
3. Consulter `.agents/NOYAU.md` pour explorer les commandes et agents disponibles
4. Lire `AISTUDIO.md` si vous utilisez Google AI Studio (copier §SYSTEM INSTRUCTION)
5. Consulter `.agents/skills/README.md` pour l'index des 102 skills actifs (les autres sont archivés localement dans `.agents/skills/_archive/`)
"""
        if not args.dry_run:
            rapport_dest.write_text(initial_report, encoding="utf-8")
        print("  ✅ RAPPORT_AGENTS.md créé et initialisé avec succès.")

    # Diagnostic post-install
    if not args.dry_run and not args.no_doctor:
        print("\n" + "=" * 70)
        print("🩺 EXÉCUTION DU DIAGNOSTIC POST-INSTALLATION (doctor)...")
        print("=" * 70 + "\n")
        doctor_js = target_root / ".agents" / "tools" / "doctor.js"
        doctor_py = target_root / ".agents" / "tools" / "doctor.py"
        try:
            if doctor_js.exists() and shutil.which("node"):
                subprocess.run(["node", str(doctor_js)], cwd=str(target_root), check=False)
            elif doctor_py.exists():
                subprocess.run([sys.executable, str(doctor_py)], cwd=str(target_root), check=False)
        except Exception as e:
            print(f"⚠️ Impossible d'exécuter automatiquement doctor : {e}")

    print("\n" + "=" * 70)
    print(f"🎉 INITIALISATION DU PROTOCOLE TERMINÉE AVEC SUCCÈS POUR : {project_name}")
    print(f"📁 Emplacement : {target_root}")
    print("=" * 70 + "\n")


if __name__ == "__main__":
    run_init()
