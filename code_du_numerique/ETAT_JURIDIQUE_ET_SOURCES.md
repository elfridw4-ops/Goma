# État juridique du Code du numérique — Bénin

**Date de vérification documentaire : 15 décembre 2026**  
**Périmètre :** corpus local `code_du_numerique/`, ses index, son moteur de recherche et les instructions d'agents qui le consomment.

> Ce dossier est une base de repérage et de travail. Il ne constitue ni une consolidation officielle du droit béninois, ni un avis juridique. En cas de contradiction, le texte publié au Journal officiel et les décisions/actes authentiques applicables prévalent.

## 1. Textes de base identifiés

| Texte | Objet | Traitement dans le dépôt |
|---|---|---|
| Loi n° 2017-20 du 20 avril 2018 | Code du numérique en République du Bénin | Corpus local extrait ; fidélité globale non certifiée faute de PDF source joint à cette archive et faute de comparaison complète au Journal officiel. |
| Loi n° 2020-35 du 06 janvier 2021 | Modifie les articles 121, 125 et 464 ; remplace deux dénominations ministérielles dans toutes les dispositions du Code | Les articles 121, 125 et 464 sont consolidés à titre non officiel ; les substitutions textuelles retrouvées sont répercutées dans les fiches concernées. Voir `textes_modificatifs/loi-2020-35.md`. |

Le portail ministériel des textes juridiques présente ces deux lois et précise que les textes publiés sur le portail ont une valeur informative et que seuls les textes publiés au Journal officiel font foi : [Textes et cadre juridique — ministère chargé du numérique](https://innovation.gouv.bj/textes-juridiques). La Documenthèque du CNIN référence également les deux lois : [Documenthèque du CNIN](https://cnin.bj/documentheque).

**Limite de portée :** l'existence de ces deux textes sur un portail officiel ne prouve pas à elle seule qu'aucun autre texte modificatif, réglementaire, décisionnel ou interprétatif n'existe. Toute analyse concrète doit rechercher les textes d'application et les publications ultérieures pertinentes.

## 2. Corrections effectuées dans ce dépôt

### 2.1 Article 318 — découpage corrigé

Le texte de l'article 318 était présent dans `article-0317.md` mais avait été fusionné à la fin du corps de l'article 317. Il a été séparé en `articles/article-0318.md` et inséré dans le Livre III et l'index.

Le texte reconstitué porte sur l'audit périodique des prestataires de services de confiance qualifiés : audit au moins tous les vingt-quatre mois, aux frais du prestataire, et transmission du rapport à l'organe de contrôle dans les trois jours ouvrables suivant sa réception. Le texte peut être recoupé dans des copies accessibles du Code, notamment la [copie archivée par l'APDP](https://archive.apdp.bj/wp-content/uploads/2019/04/CODE-DU-NUMERIQUE-DU-BENIN_2018-version-APDP.pdf).

La pagination précise de l'article 318 n'a pas été établie de manière fiable : les champs de pagination sont laissés vides plutôt que supposés.

### 2.2 Articles 121, 125 et 464

Le texte local de 2018 a été remplacé par les dispositions nouvelles issues de la loi n° 2020-35. Les métadonnées de ces fiches indiquent `consolidation_non_officielle_2021` et la référence modificative. Le contenu officiel est reproduit dans `textes_modificatifs/loi-2020-35.md`.

### 2.3 Dénomination ministérielle

L'article 2 de la loi n° 2020-35 prévoit le remplacement, dans toutes les dispositions du Code, de « ministre des Communications électroniques et de la Poste » ou « ministre chargé des Communications électroniques et de la Poste » par « ministre chargé des Communications électroniques ». La substitution a été appliquée aux occurrences détectées dans les fichiers d'articles, le JSONL et les Livres.

### 2.4 Numérotation 615 / 616

Les copies consultées du texte source montrent deux dispositions portant le numéro 615 : « Champ d'application » puis « Commission de Cryptologie ». La séquence passe ensuite à l'article 617 ; aucun article 616 n'a été identifié dans les copies consultées. La double numérotation est conservée sans renumérotation automatique. Voir notamment la [copie de Code hébergée sur finances.bj](https://finances.bj/wp-content/uploads/2019/11/code_du_numerique_du_benin_2018.pdf) et la [copie indexée par ICT Policy Africa](https://ictpolicyafrica.org/en/document/xez5tb5ac5m?page=192).

Cette anomalie doit être citée comme une anomalie de numérotation du texte reproduit, pas corrigée silencieusement. Le Journal officiel doit être consulté avant toute conclusion définitive sur la numérotation authentique.

## 3. Limites connues du corpus

- L'archive d'origine fournie pour cette modification ne contenait pas le PDF source du Code ni le Journal officiel.
- Le corpus a été généré automatiquement ; des erreurs de détection de titres d'articles sont possibles. Le convertisseur a été corrigé pour reconnaître un titre d'article même sans balisage Markdown gras.
- Après correction de l'article 318, le corpus comprend 647 fiches / enregistrements, pour 646 numéros distincts, avec deux fiches portant le numéro 615 et sans fiche portant le numéro 616. Ce nombre d'enregistrements ne doit pas être présenté comme un décompte officiel des articles.
- Le portail ministériel consulté affiche « 478 articles » ; cet écart avec les 647 entrées extraites n'est pas réconcilié ici.
- La présente modification ne constitue pas un audit exhaustif de toutes les lois, ordonnances, décrets, arrêtés, décisions et jurisprudences applicables au numérique au Bénin.
- Le rapport automatique local atteste des contrôles de cohérence structurelle seulement ; il ne certifie pas la validité juridique de chaque disposition.

## 4. Textes connexes à considérer selon le projet

Ces textes ne sont pas fusionnés dans le Code local. Ils doivent être identifiés et vérifiés selon l'objet du projet, sa géographie, les traitements de données, les services et les utilisateurs concernés.

- **Convention de l'Union africaine sur la cybersécurité et la protection des données à caractère personnel (Convention de Malabo)** : le Bénin a autorisé la ratification par la loi n° 2024-05 du 1er février 2024 et a pris le décret n° 2024-772 du 1er février 2024 portant ratification. Consulter le texte authentique et vérifier l'état du dépôt/entrée en vigueur pour le Bénin avant d'en déduire une obligation précise. Une copie du décret est consultable dans [NATLEX/OIT](https://natlex.ilo.org/dyn/natlex2/natlex2/files/download/116246/BEN-116246.pdf).
- **Convention de Budapest sur la cybercriminalité** : la base du ministère de la Justice répertorie l'adhésion du Bénin et les textes nationaux correspondants, notamment la loi n° 2024-06 et le décret n° 2024-733. Consulter le dossier officiel sur [textes.justice.bj](https://textes.justice.bj/) avant de citer les dates, le statut ou les protocoles concernés.
- **Règlement général sur la protection des données (RGPD)** : ne pas le traiter comme automatiquement applicable à toute application béninoise. Analyser les critères territoriaux de l'article 3 et le contexte du traitement à partir du [texte officiel EUR-Lex](https://eur-lex.europa.eu/eli/reg/2016/679/oj).
- **OHADA, UEMOA, règles fiscales, consommation, paiement, télécommunications et propriété intellectuelle** : examiner chaque régime uniquement lorsque l'activité, le contrat, le statut des parties ou la transaction entre dans son champ.

## 5. Procédure de vérification obligatoire pour un agent

1. Identifier le pays d'établissement de l'éditeur, les pays ciblés, la catégorie de service, les personnes concernées, les flux de données, les moyens de paiement et les secteurs réglementés.
2. Rechercher le texte initial, ses modifications, ses décrets/arrêtés d'application et les décisions pertinentes auprès des sources publiques officielles (Journal officiel, Secrétariat général du Gouvernement, ministère compétent, autorité sectorielle).
3. Vérifier les dates : adoption, promulgation, publication, entrée en vigueur, modification, abrogation et éventuelle disposition transitoire. Ne pas les confondre.
4. Comparer le numéro, l'intitulé et le texte intégral de la disposition ; contrôler les renvois vers d'autres articles et les exceptions.
5. Marquer chaque résultat comme **confirmé**, **source secondaire**, **non vérifié**, **contradictoire** ou **à faire valider**. Une absence dans le corpus ne prouve jamais une absence dans le droit.
6. Dans tout livrable destiné à un client, citer la référence exacte et la source, indiquer la date de consultation et signaler les incertitudes. Ne jamais présenter une recherche dans ce corpus comme un avis juridique.

## 6. Sources publiques de départ

- [Portail des textes juridiques du ministère chargé du numérique](https://innovation.gouv.bj/textes-juridiques)
- [PDF de la loi n° 2020-35 hébergé par le ministère](https://innovation.gouv.bj/textes-juridiques/loi-2020-35-modification-code-du-numerique.pdf)
- [Documenthèque du Centre national d'investigations numériques](https://cnin.bj/documentheque)
- [Base des textes juridiques du ministère de la Justice](https://textes.justice.bj/)
- [Autorité de protection des données personnelles — APDP](https://apdp.bj/)
- [Journal officiel / Secrétariat général du Gouvernement](https://sgg.gouv.bj/)
