# Changelog — corpus juridique — 15 décembre 2026

## Modifications

- Article 318 extrait du corps fusionné de l'article 317 et créé comme fiche dédiée.
- Articles 121, 125 et 464 mis à jour selon la loi n° 2020-35 du 6 janvier 2021.
- Substitution terminologique de l'article 2 de la loi n° 2020-35 appliquée aux occurrences repérées.
- Conservation documentée du double numéro 615 et de l'absence de numéro 616 dans les copies consultées.
- Ajout de `ETAT_JURIDIQUE_ET_SOURCES.md`, `textes_modificatifs/loi-2020-35.md`, `rapport_verification.md` et `verifier_corpus.py`.
- Mise à jour du moteur de recherche local, du convertisseur, de l'index juridique, du guide de conformité et du prompt de pages légales.

## Compatibilité et comportement

- Aucun changement de dépendance n'est requis pour `search_loi.py` ou `verifier_corpus.py` (bibliothèque standard Python).
- Le convertisseur PDF conserve ses dépendances déjà requises (`pymupdf` et `pymupdf4llm`).
- Le convertisseur extrait toujours le texte initial de 2018. Après une régénération complète depuis le PDF, il faut appliquer à nouveau les dispositions de la loi n° 2020-35 et vérifier la consolidation avant publication.
- Aucune numérotation n'a été corrigée arbitrairement.

## Validation effectuée

Voir `rapport_verification.md`. La commande `py code_du_numerique/verifier_corpus.py` et la compilation syntaxique des trois scripts sont réussies dans l'environnement de préparation.
