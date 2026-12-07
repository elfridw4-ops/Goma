# TESTING_AND_SECURITY_STRATEGY.md
> **Modèle de base réutilisable — à adapter au dépôt cible avant de le considérer comme approuvé.**
> Statut initial : `DRAFT / NON VALIDÉ`.
> Ce document définit la stratégie ; il ne prouve pas que les contrôles sont déjà implémentés.

## 0. Métadonnées et gouvernance

| Champ | Valeur |
|---|---|
| Projet | `[À RENSEIGNER]` |
| Version du document | `0.1.0` |
| Statut | `DRAFT / NON VALIDÉ` |
| Responsable technique | `[À RENSEIGNER]` |
| Responsable sécurité | `[À RENSEIGNER]` |
| Date de création / révision | `[À RENSEIGNER]` |
| Dépôt / branche principale | `[À RENSEIGNER]` |
| Environnements concernés | `[LOCAL / CI / STAGING / PRODUCTION]` |
| Références d'architecture | `[LIENS VERS README, ADR, SCHÉMAS]` |

### Historique des décisions

| Date | Décision / changement | Justification | Auteur / validation |
|---|---|---|---|
| `[DATE]` | Création du modèle | Base initiale à adapter | `[À RENSEIGNER]` |

## 1. Objectif et périmètre

Cette stratégie définit :
- les niveaux de test à appliquer ;
- les outils retenus et leur justification ;
- les scénarios fonctionnels et de sécurité prioritaires ;
- les environnements et données de test autorisés ;
- les contrôles exécutés dans la CI/CD ;
- les critères de blocage et d'acceptation d'une livraison.

**Périmètre produit :** `[FONCTIONNALITÉS ET SERVICES INCLUS]`

**Hors périmètre explicite :** `[SYSTÈMES TIERS, SERVICES NON AUTORISÉS, LIMITES]`

**Hypothèses à confirmer :**
- `[HYPOTHÈSE 1]`
- `[HYPOTHÈSE 2]`

Aucune hypothèse ne doit être traitée comme une décision validée.

## 2. Profil technique réel du projet

Compléter à partir des fichiers du dépôt (`package.json`, lockfile, Dockerfile, fichiers CI, migrations, configuration d'hébergement, etc.). Ne pas déduire une technologie à partir d'une ancienne conversation si le dépôt dit autre chose.

| Couche | Technologie / version confirmée | Configuration / remarque |
|---|---|---|
| Frontend | `[À RENSEIGNER]` | `[À RENSEIGNER]` |
| Backend / runtime | `[À RENSEIGNER]` | `[À RENSEIGNER]` |
| API / validation | `[À RENSEIGNER]` | `[À RENSEIGNER]` |
| Base de données | `[À RENSEIGNER]` | `[À RENSEIGNER]` |
| Extensions DB | `[À RENSEIGNER]` | `[À RENSEIGNER]` |
| Cache / files / queue | `[À RENSEIGNER]` | `[À RENSEIGNER]` |
| Authentification | `[À RENSEIGNER]` | `[À RENSEIGNER]` |
| Paiement / SMS / email | `[À RENSEIGNER OU SANS OBJET]` | `[À RENSEIGNER]` |
| Conteneurs / hébergement | `[À RENSEIGNER]` | `[À RENSEIGNER]` |
| CI/CD | `[À RENSEIGNER]` | `[À RENSEIGNER]` |
| Observabilité | `[À RENSEIGNER]` | `[À RENSEIGNER]` |

## 3. Principes de test

1. Les tests doivent vérifier des comportements attendus et des invariants métier, pas seulement l'exécution du code.
2. Les parcours critiques doivent être couverts à plusieurs niveaux pertinents.
3. Les tests de base de données doivent utiliser un moteur et des extensions compatibles avec la production lorsque le comportement testé en dépend.
4. Les tests de sécurité doivent vérifier les accès autorisés **et** les refus d'accès.
5. Les mocks sont réservés aux frontières externes ou aux tests unitaires ; ils ne remplacent pas les tests d'intégration des composants réels.
6. Les tests doivent être déterministes, isolés, reproductibles et indépendants de données de production.
7. Les tests lents ou destructifs ne sont pas exécutés dans la suite rapide de chaque commit sans raison.
8. Aucun seuil de couverture ne doit être fixé sans examiner la structure du code et les risques.
9. Un test qui n'a pas été exécuté est marqué `NON EXÉCUTÉ`, jamais `PASS`.
10. Toute exception à un gate doit être documentée, limitée dans le temps et approuvée par la personne responsable.

## 4. Architecture des tests

Adapter les niveaux ci-dessous au projet. Supprimer les lignes sans objet et ajouter les niveaux manquants.

| Niveau | Objectif | Exemples de périmètre | Outil pressenti | Déclenchement |
|---|---|---|---|---|
| Analyse statique | Détecter erreurs, types et conventions | TypeScript, lint, format | `tsc`, ESLint, Prettier | Chaque PR |
| Tests unitaires | Vérifier une fonction isolée | Calculs, règles métier, validation | Vitest ou Jest | Chaque PR |
| Tests composants | Vérifier le comportement UI | Formulaires, états, interactions | React Testing Library | Chaque PR |
| Tests API | Vérifier contrats HTTP et erreurs | Routes, statuts, authentification | Supertest + runner choisi | Chaque PR |
| Tests d'intégration | Vérifier les composants ensemble | API + DB + cache | Testcontainers ou environnement isolé | PR / branche principale |
| Tests de contrat | Vérifier les contrats entre services | OpenAPI, webhooks, services tiers | Validation de schéma / Pact si justifié | Selon intégrations |
| Tests E2E | Simuler un parcours utilisateur | Inscription, achat, administration | Playwright | PR ciblées / staging |
| Tests de migration | Vérifier l'évolution du schéma | Migration aller, contraintes, rollback si pris en charge | DB éphémère + outil de migration | PR DB |
| Tests de performance | Mesurer latence et capacité | Recherche, API, commandes | k6 | Staging / pré-release |
| Tests d'accessibilité | Contrôler les barrières courantes | Formulaires, navigation, contrastes | axe-core / Playwright | PR UI / release |
| Tests de sécurité | Chercher des vulnérabilités | Code, dépendances, configuration, runtime | CodeQL ou Semgrep, SCA, ZAP | PR / staging |
| Tests manuels | Vérifier les scénarios contextuels | Autorisations, logique métier, abus | Burp Suite ou ZAP + checklist | Audit / pré-release |

### 4.1 Outils pressentis — décision à confirmer

La liste suivante est une proposition de départ, pas une obligation universelle.

| Besoin | Choix par défaut possible | Alternative / complément | Décision projet |
|---|---|---|---|
| Tests TypeScript avec Vite | Vitest | Jest si contrainte existante | `[À VALIDER]` |
| Tests React | React Testing Library + user-event | Tests E2E ciblés | `[À VALIDER]` |
| Mock des requêtes frontend | MSW | Faux serveur dédié | `[À VALIDER]` |
| Tests API Express | Supertest | Client HTTP de test existant | `[À VALIDER]` |
| E2E navigateur | Playwright | Cypress si déjà standardisé | `[À VALIDER]` |
| DB / cache en intégration | Testcontainers | Services de test isolés | `[À VALIDER]` |
| Performance | Grafana k6 | Outil déjà en place | `[À VALIDER]` |
| Analyse statique sécurité | CodeQL ou Semgrep | Règles ESLint sécurité en complément | `[À VALIDER]` |
| Dépendances | `npm audit` + Dependabot | OSV-Scanner | `[À VALIDER]` |
| Secrets | Gitleaks ou scanner de la plateforme Git | Contrôle CI équivalent | `[À VALIDER]` |
| Images / conteneurs | Trivy | Scanner du registre | `[À VALIDER]` |
| DAST | OWASP ZAP | Burp Suite pour tests manuels | `[À VALIDER]` |
| Accessibilité | axe-core | Audit manuel clavier/lecteur d'écran | `[À VALIDER]` |

**Règle de sélection :** éviter deux outils qui font le même travail sans bénéfice explicite. Toute nouvelle dépendance ou action ayant un impact structurant suit le protocole de validation du projet.

## 5. Cartographie des fonctionnalités et risques

Compléter ce tableau avec les vraies fonctionnalités et rôles du projet.

| Fonctionnalité / actif | Rôles concernés | Impact en cas de défaut | Niveau de risque | Tests obligatoires |
|---|---|---|---|---|
| Authentification / récupération | `[À RENSEIGNER]` | Prise de compte / indisponibilité | `[À CLASSER]` | Unitaire + API + E2E + sécurité |
| Autorisations / rôles | `[À RENSEIGNER]` | Élévation de privilèges / fuite | `[À CLASSER]` | API + intégration + tests négatifs |
| Données personnelles | `[À RENSEIGNER]` | Atteinte à la confidentialité | `[À CLASSER]` | API + DB + sécurité |
| Fonction métier critique | `[À RENSEIGNER]` | Perte financière / corruption métier | `[À CLASSER]` | Unitaire + DB + E2E |
| Intégration tierce | `[À RENSEIGNER]` | Fraude / désynchronisation | `[À CLASSER]` | Contrat + webhook + intégration |
| Administration | `[À RENSEIGNER]` | Contrôle total du système | `[À CLASSER]` | RBAC + E2E + audit |
| Recherche / géolocalisation | `[SI APPLICABLE]` | Résultats erronés / abus | `[À CLASSER]` | DB + API + performance |

### 5.1 Parcours métier critiques

Pour chaque parcours : préconditions, étapes, résultat attendu, cas d'échec, rôle, données affectées et preuve de test.

| ID | Parcours | Résultat attendu | Test(s) associés | Statut |
|---|---|---|---|---|
| FLOW-001 | `[À RENSEIGNER]` | `[À RENSEIGNER]` | `[À RENSEIGNER]` | `À FAIRE` |
| FLOW-002 | `[À RENSEIGNER]` | `[À RENSEIGNER]` | `[À RENSEIGNER]` | `À FAIRE` |

## 6. Stratégie de sécurité

### 6.1 Référentiels

Choisir les référentiels réellement adaptés et noter les versions consultées lors de la validation du document :
- OWASP ASVS pour les exigences de vérification de sécurité applicative.
- OWASP Web Security Testing Guide (WSTG) pour les méthodes de test web.
- OWASP API Security Top 10 pour les risques propres aux API.
- Référentiels complémentaires applicables au secteur, au pays et aux fournisseurs utilisés.

Le choix d'un référentiel ne constitue pas une certification ni une preuve de conformité.

### 6.2 Contrôles à couvrir

| Domaine | Vérifications minimales à adapter |
|---|---|
| Authentification | Politique de mot de passe, MFA/OTP si prévu, récupération, expiration, rotation et révocation des sessions |
| Autorisation | RBAC/ABAC, refus par défaut, contrôle serveur à chaque ressource et action |
| Isolation des utilisateurs / tenants | Un utilisateur ne lit, ne modifie ni ne supprime jamais les données d'un autre périmètre |
| Validation des entrées | Schémas côté serveur, limites de taille, types, encodage et normalisation |
| Injections | SQL/NoSQL, commandes, templates, LDAP ou autres selon les technologies réellement présentes |
| XSS | Encodage de sortie, politique de contenu, rendu de contenu utilisateur |
| CSRF | Protection adaptée au mécanisme d'authentification et aux cookies |
| CORS / HTTP | Origines autorisées, méthodes, headers, TLS, headers de sécurité |
| Sessions et cookies | `HttpOnly`, `Secure`, `SameSite`, durée, révocation et stockage |
| Abus / disponibilité | Rate limiting, quotas, limites de pagination, upload et consommation de ressources |
| Secrets | Stockage dans un gestionnaire adapté, rotation, absence dans Git et logs |
| Paiement / webhooks | Signature vérifiée côté serveur, idempotence, rejeu, états serveur faisant foi |
| OTP / codes | Usage unique, expiration, limites de tentatives, anti-énumération et invalidation |
| Fichiers | Type réel, taille, nom, stockage privé/public, antivirus si risque pertinent |
| Base de données | Moindre privilège, contraintes, transactions, sauvegardes, migrations et isolation |
| Cache / files | Isolation des clés, expiration, invalidation, absence de fuite inter-utilisateur |
| Journalisation | Événements utiles sans secret, token, code OTP ni donnée sensible inutile |
| Déploiement | Variables, permissions, réseau, Docker, TLS, sauvegardes et exposition des services |

### 6.3 Tests négatifs d'autorisation obligatoires

Pour chaque ressource protégée, tester :
- utilisateur non authentifié ;
- utilisateur authentifié sans permission ;
- utilisateur d'un autre rôle ;
- utilisateur appartenant à un autre tenant / espace, si multi-tenant ;
- accès par ID connu, ID modifié et identifiant deviné ;
- tentative de modification de champs privilégiés (`role`, `ownerId`, `tenantId`, statut, prix, etc.) ;
- accès via endpoint alternatif, export, recherche ou route administrative.

Résultat attendu : refus approprié sans fuite d'informations sensibles. Le contrôle doit être exécuté côté serveur ; masquer un bouton dans l'interface ne constitue pas une autorisation.

### 6.4 Règles pour les audits actifs

- Cible, propriétaire, environnement, plage horaire et niveau d'intensité doivent être autorisés.
- Les scans actifs et tests d'intrusion s'effectuent uniquement sur un environnement explicitement autorisé.
- Aucun scan de charge ou fuzzing agressif sur la production sans procédure et accord écrits dédiés.
- Utiliser des comptes et données de test ; protéger les systèmes tiers et utilisateurs réels.
- Conserver les preuves minimales nécessaires et masquer secrets et données personnelles.

## 7. Données et environnements de test

| Environnement | Usage | Données permises | Services |
|---|---|---|---|
| Local | Développement et tests rapides | Données synthétiques | `[À RENSEIGNER]` |
| CI | Tests reproductibles | Fixtures synthétiques jetables | `[À RENSEIGNER]` |
| Staging | E2E, DAST et performance contrôlée | Données synthétiques/anonymisées | `[À RENSEIGNER]` |
| Production | Usage réel / monitoring passif | Données réelles protégées | Tests destructifs interdits |

Règles :
- Ne jamais utiliser une base de production pour les tests.
- Aucun secret de production dans les logs CI ou les environnements locaux.
- Les fixtures doivent être déterministes et nettoyées sans effet sur d'autres tests.
- Les snapshots, exports et dumps contenant des données personnelles sont traités comme des données sensibles.
- Les tests de migration doivent être réalisés sur une base jetable ou restaurable.

## 8. Matrice CI/CD et release gates

| Étape | Contrôles minimum | Bloquant ? |
|---|---|---|
| Chaque PR | lint, typecheck, tests unitaires, tests composants/API ciblés, scan secrets, dépendances | Oui selon politique définie |
| Branche principale | suite d'intégration, build reproductible, contrôles sécurité | Oui |
| Staging | E2E, tests de migration, DAST autorisé, smoke tests | Oui pour les parcours critiques |
| Pré-production | performance, revue manuelle des risques, sauvegarde/rollback vérifiés | Oui selon risque |
| Après déploiement | smoke tests non destructifs, health checks, monitoring | Rollback/escalade selon incident |
| Planifié | scans de dépendances, images, SAST, tests de régression étendus | Selon gravité |

### 8.1 Conditions minimales de blocage

Une livraison est bloquée lorsqu'au moins une condition suivante est vraie :
- un test de parcours critique échoue ;
- une régression de sécurité critique ou élevée non acceptée est confirmée ;
- un contrôle d'autorisation ou d'isolation des données échoue ;
- une migration peut entraîner une perte ou corruption non maîtrisée ;
- le build ou le typecheck échoue ;
- les secrets ou données réelles sont exposés ;
- les tests requis n'ont pas été exécutés et aucune dérogation documentée n'existe.

Les seuils de gravité, exceptions et délais de correction doivent être définis dans la gouvernance du projet.

## 9. Performance et fiabilité

Définir des objectifs mesurables à partir des besoins, du budget et de l'infrastructure réelle. Ne pas inventer de SLA.

| Indicateur | Cible | Méthode | Seuil d'échec |
|---|---|---|---|
| Latence API p95 | `[À DÉFINIR]` | k6 / APM | `[À DÉFINIR]` |
| Latence API p99 | `[À DÉFINIR]` | k6 / APM | `[À DÉFINIR]` |
| Taux d'erreur | `[À DÉFINIR]` | k6 / logs | `[À DÉFINIR]` |
| Débit | `[À DÉFINIR]` | k6 | `[À DÉFINIR]` |
| Temps de chargement frontend | `[À DÉFINIR]` | Lighthouse / RUM | `[À DÉFINIR]` |
| Capacité simultanée | `[À DÉFINIR]` | k6 | `[À DÉFINIR]` |

Les scénarios doivent représenter des comportements plausibles et inclure des phases de montée en charge, maintien et arrêt. Les tests doivent être réalisés sur un environnement dont la capacité et la configuration sont documentées.

## 10. Couverture et qualité des tests

- Mesurer la couverture des lignes, branches et fonctions lorsque l'outil le permet.
- Prioriser les branches de décision métier, permissions, transactions et traitements d'erreur.
- Ne pas considérer un pourcentage global comme une preuve de sécurité ou de qualité.
- Fixer les seuils après le premier état des lieux et les ajuster selon le risque.
- Tout test instable (flaky) doit être suivi, corrigé ou temporairement isolé avec ticket, propriétaire et échéance ; ne pas le supprimer silencieusement.
- Les tests doivent contrôler les résultats observables, pas l'implémentation interne sans nécessité.

**Seuils retenus :** `[À DÉFINIR APRÈS ÉTAT DES LIEUX]`

## 11. Gestion des vulnérabilités et anomalies

| Sévérité | Définition projet | Délai cible | Décision / escalade |
|---|---|---|---|
| Critique | `[À DÉFINIR]` | `[À DÉFINIR]` | Bloquer release, escalade immédiate |
| Élevée | `[À DÉFINIR]` | `[À DÉFINIR]` | Bloquer ou acceptation formelle du risque |
| Moyenne | `[À DÉFINIR]` | `[À DÉFINIR]` | Corriger selon priorité |
| Faible | `[À DÉFINIR]` | `[À DÉFINIR]` | Planifier / documenter |

Chaque finding doit contenir :
- identifiant et date ;
- environnement et périmètre ;
- preuve reproductible sans exposer de secret ;
- impact et scénario d'exploitation plausible ;
- sévérité et justification ;
- correction recommandée ;
- responsable, statut et date de retest.

## 12. Commandes et exécution

Compléter avec les vraies commandes du dépôt. Les exemples ci-dessous sont des emplacements, pas des commandes garanties.

| Action | Commande réelle | Résultat attendu |
|---|---|---|
| Installation reproductible | `[À RENSEIGNER]` | Dépendances conformes au lockfile |
| Lint | `[À RENSEIGNER]` | Aucun problème bloquant |
| Typecheck | `[À RENSEIGNER]` | Aucun type error |
| Tests unitaires | `[À RENSEIGNER]` | Suite réussie |
| Tests intégration | `[À RENSEIGNER]` | Suite réussie |
| Tests E2E | `[À RENSEIGNER]` | Parcours critiques réussis |
| Couverture | `[À RENSEIGNER]` | Rapport généré |
| Audit dépendances | `[À RENSEIGNER]` | Alertes triées et traitées |
| DAST staging | `[À RENSEIGNER]` | Rapport analysé |
| Performance | `[À RENSEIGNER]` | Résultats comparés aux objectifs |

Pour chaque exécution, consigner : commit, environnement, commande, date, résultat, durée, rapport ou artifact, anomalies et tests non exécutés.

## 13. Critères d'acceptation d'une fonctionnalité

Une fonctionnalité est considérée comme validée uniquement lorsque :
- son contrat métier et ses critères d'acceptation sont définis ;
- les cas nominaux, erreurs et cas limites pertinents sont testés ;
- les contrôles d'accès et données sont vérifiés lorsque la fonctionnalité est protégée ;
- les tests pertinents passent dans l'environnement prévu ;
- la documentation et les observabilités nécessaires sont mises à jour ;
- les risques résiduels et limites sont déclarés.

## 14. Révision de la stratégie

Réviser ce document lorsqu'un changement modifie :
- la stack, le runtime, la base ou l'hébergement ;
- l'authentification, les rôles ou l'isolation des données ;
- les flux de paiement, OTP, fichiers, notifications ou intégrations ;
- les migrations, la structure de données ou les exigences de disponibilité ;
- les outils CI/CD, les seuils de performance ou les contrôles de sécurité.

**Prochaine révision :** `[DATE OU ÉVÉNEMENT]`

---

## 15. Checklist de personnalisation avant approbation

- [ ] Lire le dépôt réel et confirmer toute la stack et les versions par vérification de commandes terminal.
- [ ] Cartographier les fonctionnalités, rôles, actifs et données sensibles.
- [ ] Identifier les parcours métier critiques.
- [ ] Examiner les tests et pipelines déjà présents.
- [ ] Choisir les outils compatibles ; supprimer les doublons.
- [ ] Définir les environnements et les données synthétiques.
- [ ] Définir les scénarios de sécurité négatifs et les contrôles d'accès.
- [ ] Définir les gates CI/CD et les conditions de blocage.
- [ ] Définir des objectifs de performance mesurables.
- [ ] Définir les seuils de couverture et de gravité après état des lieux.
- [ ] Faire relire et valider la stratégie par le responsable du projet.
- [ ] Remplacer le statut `DRAFT / NON VALIDÉ` par le statut approuvé uniquement après validation.
