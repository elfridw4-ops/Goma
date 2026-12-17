# Installation du correctif juridique

Date : 15 décembre 2026

## Périmètre

Ce correctif met à jour uniquement les fichiers juridiques ciblés :
- le dossier `code_du_numerique/` (corpus, index, moteur de recherche, convertisseur et contrôleur) ;
- les consignes juridiques de `.agents/AGENTS.md` et `.agents/HELPER_AND_DOCS/Template_Legal.md` ;
- `docs/legal_compliance.md`.

Il ne remplace pas l'archive complète du projet.

## Installation

1. Fais une copie de sauvegarde du dépôt et, au minimum, des dossiers `.agents/`, `code_du_numerique/` et `docs/`.
2. Décompresse le contenu du ZIP à la racine du dépôt, en conservant les chemins et en acceptant le remplacement des fichiers existants.
3. Depuis la racine du dépôt, exécute :

```bash
python code_du_numerique/verifier_corpus.py
python code_du_numerique/search_loi.py --article 318
python code_du_numerique/search_loi.py --article 615
```

Sous Windows, `py` peut remplacer `python` si c'est la commande configurée sur ta machine.

## Résultat attendu du contrôle

Le contrôleur doit confirmer :
- 647 fiches d'articles et 646 numéros distincts ;
- le doublon de numéro 615, conservé tel qu'il apparaît dans les copies consultées ;
- l'absence du numéro 616 dans ces copies ;
- la présence séparée des articles 317, 318 et 319 ;
- la concordance entre les fichiers Markdown et `articles.jsonl` ;
- la présence de métadonnées signalant la consolidation non officielle des articles 121, 125 et 464.

Le doublon 615 et la lacune 616 sont des alertes documentaires : le script ne renumérote rien.

## Limites juridiques à conserver

- Le corpus d'origine fourni ne contenait pas le PDF officiel source ni le Journal officiel authentique.
- L'article 318 a été séparé du texte qui avait été fusionné à la fin de l'article 317. Son contenu a été récupéré depuis cette extraction ; sa pagination source reste à confirmer.
- Les articles 121, 125 et 464, ainsi que la dénomination ministérielle concernée, ont fait l'objet d'une consolidation de travail à partir de la loi n° 2020-35 du 6 janvier 2021. Ce travail n'est pas une consolidation officielle certifiée.
- Le compteur de 478 articles affiché sur le portail ministériel n'a pas été réconcilié avec les 647 fiches locales. Ne présente pas le nombre local comme le nombre officiel d'articles de la loi.
- Le convertisseur extrait le texte initial et ne sait pas appliquer automatiquement les lois modificatives. Après toute nouvelle génération depuis le PDF de base, il faut réappliquer les textes modificatifs, contrôler les versions en vigueur et relancer le vérificateur.

## Sources et traçabilité

Consulte `ETAT_JURIDIQUE_ET_SOURCES.md`, `CHANGELOG_JURIDIQUE_2026-12-15.md` et `rapport_verification.md` avant d'utiliser le corpus pour une décision juridique ou une production destinée à un client.

Le corpus est une aide documentaire. Pour une conclusion juridique, retrouver le texte authentique au Journal officiel et vérifier les textes modificatifs, la date d'entrée en vigueur et le champ d'application.
