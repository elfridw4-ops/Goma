# Code du numérique du Bénin — version Markdown

Source : Loi n° 2017-20 du 20 avril 2018 portant Code du numérique en République du Bénin. Extraction locale issue du texte 2018, complétée par une consolidation non officielle et partielle de la loi n° 2020-35 (2021). Le corpus comprend 647 fiches après séparation de l’article 318 ; il conserve deux entrées numérotées 615 et ne comporte pas d’article 616 dans les sources consultées. Ce nombre de fiches ne constitue pas un décompte officiel des articles.

## Statut et limites juridiques

Lire impérativement `ETAT_JURIDIQUE_ET_SOURCES.md` avant toute utilisation juridique. Les articles 121, 125 et 464 sont consolidés de manière non officielle avec la loi n° 2020-35 ; la substitution de dénomination ministérielle de son article 2 est appliquée aux passages repérés. Les autres dispositions restent une extraction de la loi de 2018 et ne doivent pas être présentées comme intégralement à jour. Le Journal officiel fait foi.

## Contenu
- `INDEX.md` : table des matières avec liens vers chaque article.
- `INDEX_JURIDIQUE_AGENTS.md` : points de repérage par usage, sans valeur d'avis juridique.
- `articles/article-XXXX.md` : un article par fichier, métadonnées (livre, titre, chapitre, pages) en tête.
- `livres/` : un fichier par Livre, pour lecture continue.
- `articles.jsonl` : un article par ligne, pour du traitement par script.
- `rapport_verification.md` : contrôles automatiques et points à relire à la main.
- `search_loi.py` : recherche locale par numéro d'article ou expression.

## Recherche rapide

Depuis la racine du dépôt, lance :

```powershell
py code_du_numerique\search_loi.py --article 343
py code_du_numerique\search_loi.py --query "prospection directe"
```