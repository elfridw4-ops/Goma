# w-testing-strategy.md — Définir / auditer la stratégie de tests et de sécurité

> Workflow transversal. Il crée ou révise la stratégie du projet ; il ne remplace ni l'agent d'audit de sécurité, ni la revue de code, ni l'exécution effective des tests.

## Déclencheurs

- `tests:strategy` : créer ou adapter `TESTING_AND_SECURITY_STRATEGY.md`.
- `tests:audit` : auditer la cohérence entre stratégie, code, tests existants et CI/CD.
- Déclencheurs naturels : stratégie de test, plan QA, tests automatisés, couverture, E2E, release gates, tests de sécurité.

## 1. Préconditions obligatoires

1. Appliquer `AGENTS.md` et `.agents/PROTOCOLES/P-BLOQUANTS.md`.
2. Lire `.agents/NOYAU.md` : §ROUTAGE, §CHAINES, §ARBITRAGE et §TESTING.
3. Vérifier le dépôt et la racine réelle ; ne pas présumer de l'existence des chemins.
4. Lire les sources projet utiles : README, architecture, ADR, package manifests et lockfile, tests existants, migrations, Dockerfiles, CI/CD, configuration de déploiement.
5. Si les protocoles imposent un plan ou un arrêt, produire le plan et s'arrêter.

## 2. Phase A — Reconnaissance factuelle

Établir une fiche fondée sur les fichiers du dépôt :
- frontend, backend, runtime et versions ;
- base de données, extensions, cache, queue et stockage ;
- authentification, rôles, permissions et frontières tenant ;
- intégrations tierces et webhooks ;
- environnements, secrets, hébergement et CI/CD ;
- outils de test déjà installés ;
- scripts réellement disponibles ;
- parcours métiers et actifs critiques connus.

Pour chaque constat, préciser le chemin et, lorsque possible, les lignes. Classer `CONFIRMÉ`, `PROBABLE` ou `NON VÉRIFIÉ`.

## 3. Phase B — Analyse des risques et des besoins

1. Cartographier les rôles, ressources et opérations sensibles.
2. Identifier les parcours nominaux, erreurs et abus.
3. Évaluer les risques de confidentialité, intégrité, disponibilité et fraude.
4. Prioriser les scénarios d'autorisation, isolation, transactions, authentification et intégrations.
5. Identifier les exigences de performance, accessibilité et compatibilité.
6. Distinguer les contrôles déjà en place des contrôles recommandés.

Ne pas inventer de flux métier ou de règles de sécurité absents des sources.

## 4. Phase C — Concevoir la stratégie

Choisir les niveaux pertinents :
- analyse statique / typecheck / lint ;
- tests unitaires et composants ;
- tests API et d'intégration ;
- tests réels de base de données/cache ;
- E2E navigateur ;
- tests de contrats ;
- tests de charge ;
- SAST, SCA, secrets, conteneurs et DAST ;
- tests manuels et accessibilité si requis.

Pour chaque outil proposé :
- expliquer le besoin couvert ;
- vérifier la compatibilité avec la stack et la CI ;
- signaler les chevauchements et coûts opérationnels ;
- distinguer outil déjà installé, outil recommandé et outil non validé ;
- ne pas installer de dépendance ni modifier la CI sans autorisation lorsque le protocole l'exige.

## 5. Phase D — Construire les matrices

Produire au minimum :
1. matrice fonctionnalités × types de tests ;
2. matrice rôles × ressources × actions autorisées/interdites ;
3. matrice risques sécurité × scénarios × preuves ;
4. matrice CI/CD × gates × conditions de blocage ;
5. matrice environnements × données × autorisations.

Les contrôles négatifs sont obligatoires pour les surfaces protégées : accès non authentifié, rôle insuffisant, autre utilisateur/tenant, ID modifié, champs privilégiés injectés.

## 6. Phase E — Livrable

Créer ou mettre à jour le document cible convenu :
- par défaut : `docs/quality/TESTING_AND_SECURITY_STRATEGY.md` ;
- si le projet a déjà une convention documentaire, utiliser le chemin officiel du projet.

Le document doit distinguer :
- faits observés ;
- décisions validées ;
- recommandations ;
- hypothèses ;
- points à décider.

Ne pas présenter le modèle générique comme une stratégie déjà adaptée.

## 7. Phase F — Vérification et rapport

Vérifier :
- qu'aucun outil n'est présenté comme installé sans preuve ;
- que les commandes correspondent aux scripts réels ;
- que les risques métier et d'autorisation sont couverts ;
- que les données et environnements de test sont isolés ;
- que les gates de release sont définis ;
- que les fichiers référencés existent.

Rapporter :
- fichiers consultés ;
- constats confirmés et incertitudes ;
- document créé ou modifié ;
- décisions qui nécessitent validation ;
- outils à installer ultérieurement ;
- contrôles non réalisés.

## 8. Limites et interdictions

- Ce workflow ne réalise pas à lui seul un pentest.
- Ne pas exécuter de scan actif, charge importante, fuzzing ou test destructif sans autorisation explicite.
- Ne pas tester sur les données de production.
- Ne pas inventer de seuils de couverture, SLA, nombre d'utilisateurs ou délais de correction.
- Ne pas désactiver un contrôle pour obtenir un pipeline vert.
- En présence d'un risque critique ou d'un point d'arrêt du protocole, bloquer et rapporter.
