# .agents/tools/ — Scripts Utilitaires (Node.js & Python)

Chaque outil est disponible en version Node.js (`.js`) et Python (`.py`), garantissant une exécution immédiate dans tout environnement.

| Script | Usage (Node.js / Python) | Description |
|---|---|---|
| `validate_agents` | `node .agents/tools/validate_agents.js`<br>`python .agents/tools/validate_agents.py` | Vérifie que tous les agents référencés dans NOYAU.md existent sur disque |
| `doctor` | `node .agents/tools/doctor.js`<br>`python .agents/tools/doctor.py` | Diagnostic complet en 7 points (points d'entrée, synchro NOYAU, orphelins, syntaxe markdown, liens, encodage UTF-8, journal de bord) |
| `init_project` | `node .agents/tools/init_project.js <dossier>`<br>`python .agents/tools/init_project.py <dossier>` | Initialise le protocole d'agents complet dans un nouveau projet avec diagnostic automatique post-install |
| `check_model_refs` | `node .agents/tools/check_model_refs.js`<br>`python .agents/tools/check_model_refs.py` | Détecte toutes les références à des modèles IA dans le projet — obligatoire avant tout changement de modèle (P-BLOQUANTS.md §MODEL) |
| `generate_rapport` | `node .agents/tools/generate_rapport.js --type standard --agent "NOM" --tache "description"`<br>`python .agents/tools/generate_rapport.py ...` | Génère et appende un rapport dans RAPPORT_AGENTS.md |

## Prérequis

- **Node.js** : v16+ (aucun package externe requis, modules natifs `fs` et `path`).
- **Python** : 3.10+ (si Python est utilisé au lieu de Node).

## Intégration CI/CD (optionnel)

```yaml
# Exemple GitHub Actions (avec Node.js)
- name: Protocol System Doctor
  run: node .agents/tools/doctor.js

- name: Validate agents
  run: node .agents/tools/validate_agents.js

- name: Check model refs
  run: node .agents/tools/check_model_refs.js
```
