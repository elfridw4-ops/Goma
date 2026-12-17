# Rapport de vérification — corpus Code du numérique

**Date :** 15 décembre 2026  
**Périmètre :** modifications ciblées du corpus local et des règles d'exploitation juridique.  
**Nature :** contrôle structurel automatisé et vérification documentaire ciblée ; pas un audit juridique exhaustif.

## 1. Contrôles exécutés

| Contrôle | Résultat |
|---|---|
| Lecture et validation de chaque ligne JSONL | Réussie |
| Existence des fichiers Markdown référencés | Réussie : 647 chemins uniques |
| Concordance du corps Markdown avec `articles.jsonl` | Réussie pour les 647 fiches |
| Présence d'une fiche distincte pour les articles 317, 318 et 319 | Réussie |
| Séparation du texte de l'article 318 hors de l'article 317 | Réussie |
| Statut et référence à la loi 2020-35 pour les articles 121, 125 et 464 | Réussie |
| Substitution des anciennes dénominations ministérielles dans les corps d'articles | Aucune occurrence résiduelle trouvée dans le corpus courant |
| Ordre des articles 317, 318 et 319 dans le Livre III | Réussi |
| Compilation syntaxique de `search_loi.py`, `convertir_code_numerique.py` et `verifier_corpus.py` | Réussie |
| Recherche locale `--article 318`, `--article 121`, `--article 615` | Réussie ; avertissements de statut et doublon visibles |

Commande de validation reproductible :

```powershell
py code_du_numeriqueerifier_corpus.py
py code_du_numerique\search_loi.py --article 318
py code_du_numerique\search_loi.py --article 615
```

## 2. Résultat de couverture structurelle

- **647 fiches** après séparation de l'article 318.
- **646 numéros distincts**.
- Deux entrées portent le numéro **615**.
- Aucun enregistrement portant le numéro **616** n'a été identifié dans les copies consultées.

Le doublon 615 et le numéro 616 absent sont conservés sans renumérotation. Les copies du Code consultées reproduisent elles-mêmes les deux entrées 615 (champ d'application, puis Commission de Cryptologie) et passent à 617. Cela reste une anomalie de numérotation à confirmer sur le Journal officiel.

## 3. Corrections de fond effectuées

### Article 318

Le texte de l'article 318 avait été concaténé au fichier de l'article 317 par le convertisseur. Il a été isolé, déplacé dans `articles/article-0318.md`, ajouté au JSONL, à l'index et au Livre III. La pagination de cette fiche est laissée indéterminée parce que l'archive ne contient pas le PDF original permettant de confirmer les pages exactes.

### Loi n° 2020-35 du 6 janvier 2021

- Articles 121, 125 et 464 remplacés par les dispositions nouvelles.
- Substitution de dénomination prévue à l'article 2 répercutée sur les expressions retrouvées dans les fiches d'articles et les Livres.
- Références de modification ajoutées aux métadonnées du JSONL et aux fiches concernées.
- Transcription de travail du texte modificatif ajoutée dans `textes_modificatifs/loi-2020-35.md`.

Cette consolidation est explicitement qualifiée de **non officielle**. Les autres dispositions du Code ne sont pas certifiées à jour au-delà des vérifications décrites.

## 4. Améliorations du fonctionnement agentique

- Le convertisseur reconnaît désormais les titres d'article même lorsque le texte extrait n'est pas enveloppé dans le balisage Markdown gras.
- La recherche locale affiche un avertissement plus précis sur la consolidation partielle et pointe vers l'état juridique et les sources.
- Le script `verifier_corpus.py` contrôle les fichiers, le JSONL, les métadonnées de consolidation, la séparation de l'article 318 et les anomalies de numérotation connues.
- `docs/legal_compliance.md`, `Template_Legal.md` et `.agents/AGENTS.md` imposent désormais le cadrage territorial, la vérification des textes modificatifs et la distinction entre droit applicable, hypothèses et points à valider.

## 5. Contrôles non réalisés et limites restantes

- Le PDF source du Code n'était pas présent dans l'archive d'origine : il n'a pas été possible de recontrôler visuellement les pages ayant servi à l'extraction.
- Le Journal officiel authentique n'était pas joint ; les sources publiques consultées servent au recoupement, mais ne remplacent pas la publication authentique.
- Le convertisseur corrigé n'a pas été relancé sur le PDF original absent. Sa syntaxe a été compilée, et le corpus actuel a été contrôlé séparément.
- La couverture complète de l'ensemble des articles, des décrets, arrêtés, décisions administratives, jurisprudences et textes connexes n'a pas été auditée.
- Le portail ministériel consulté présente un compteur de 478 articles, alors que l'extraction locale comprend 647 fiches. Cet écart n'est pas résolu et ne doit pas être masqué par un nombre présenté comme officiel.
- Les pages et métadonnées de l'article 318 restent à confirmer sur le document source authentique.

**Conclusion :** les corrections structurelles ciblées et les contrôles logiciels listés ci-dessus ont réussi. Le corpus est plus cohérent et expose mieux son statut, mais il ne doit pas être présenté comme une consolidation officielle complète du droit béninois en vigueur.
