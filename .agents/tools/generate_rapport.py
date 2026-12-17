#!/usr/bin/env python3
"""
generate_rapport.py
Utilitaire pour ajouter un rapport dans RAPPORT_AGENTS.md.
Usage : python .agents/tools/generate_rapport.py --type standard --agent "AUDIT-SECURITE" --tache "Audit backend API"
"""
import argparse
import sys
from datetime import datetime, timezone, timedelta
from pathlib import Path


WAT = timezone(timedelta(hours=1))  # West Africa Time UTC+1


def find_rapport_file(start: Path) -> Path | None:
    """Trouve RAPPORT_AGENTS.md en remontant l'arborescence."""
    current = start
    for _ in range(10):
        candidate = current / "RAPPORT_AGENTS.md"
        if candidate.exists():
            return candidate
        parent = current.parent
        if parent == current:
            break
        current = parent
    return None


def format_timestamp() -> str:
    return datetime.now(WAT).strftime("%Y-%m-%dT%H:%M:%S+01:00")


def generate_standard(agent: str, tache: str, statut: str = "COMPLÉTÉ") -> str:
    ts = format_timestamp()
    return f"""
---
## RAPPORT — {agent.upper()} — {ts}

**Tâche :** {tache}
**Agent(s) exécuté(s) :** {agent}
**Statut :** {statut}

### Fichiers modifiés
| Fichier | Lignes modifiées | Nature |
|---|---|---|
| _À compléter_ | — | — |

### Points de vigilance
_Aucun_

### Prochaine étape recommandée
_Aucune — tâche terminée_
"""


def generate_blocage(raison: str, situation: str, protocole: str) -> str:
    ts = format_timestamp()
    return f"""
---
## BLOCAGE — {raison.upper()} — {ts}

**Règle déclenchée :** {protocole}
**Situation :** {situation}
**Options disponibles :**
  A. [À compléter]
  B. [À compléter]
**Décision requise :** validation explicite de l'utilisateur
**Action prise en attendant :** aucune modification
"""


def append_rapport(content: str, rapport_path: Path) -> None:
    """Ajoute le rapport à la fin de RAPPORT_AGENTS.md."""
    with open(rapport_path, "a", encoding="utf-8") as f:
        f.write(content)
    print(f"✅ Rapport ajouté dans {rapport_path}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Génère et appende un rapport dans RAPPORT_AGENTS.md")
    parser.add_argument("--type", choices=["standard", "blocage"], default="standard")
    parser.add_argument("--agent", default="Agent inconnu")
    parser.add_argument("--tache", default="Tâche non spécifiée")
    parser.add_argument("--statut", default="COMPLÉTÉ")
    parser.add_argument("--raison", default="DÉCISION REQUISE")
    parser.add_argument("--situation", default="Situation non spécifiée")
    parser.add_argument("--protocole", default="P-BLOQUANTS.md")
    args = parser.parse_args()
    
    rapport_path = find_rapport_file(Path.cwd())
    if not rapport_path:
        print("❌ RAPPORT_AGENTS.md introuvable. Créez-le à la racine du projet.")
        sys.exit(1)
    
    if args.type == "standard":
        content = generate_standard(args.agent, args.tache, args.statut)
    else:
        content = generate_blocage(args.raison, args.situation, args.protocole)
    
    append_rapport(content, rapport_path)
