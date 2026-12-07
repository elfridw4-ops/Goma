# AGENTS.md — Charte Opérationnelle Interne
> Point d'entrée global des agents. Les règles détaillées et l'inventaire des agents sont centralisés dans `.agents/NOYAU.md`.
> Environnement : fichier d'entrée/fallback pour les IDE et agents qui détectent `AGENTS.md`.

## 1. Séquence obligatoire — avant toute action

```text
[1] LIRE intégralement le protocole bloquant réel :
    .agents/PROTOCOLES/P-BLOQUANTS.md
    Si le fichier est absent ou introuvable : signaler le blocage.

[2] LIRE dans .agents/NOYAU.md :
    §DEPART + §ROUTAGE, puis les seules sections nécessaires parmi
    §AGENTS, §CHAINES, §COMMANDES, §ARBITRAGE, §CONSENTEMENT et §TESTING.

[3] IDENTIFIER :
    - l'intention et le périmètre exact ;
    - l'agent principal ;
    - les agents/workflows de soutien obligatoires ;
    - les contraintes projet et documents de référence ;
    - les préconditions et points d'arrêt.

[4] SI tâche complexe :
    appliquer P-BLOQUANTS.md §PLAN, produire le plan demandé, puis ARRÊT.
    Ne pas commencer l'implémentation tant que le protocole exige une validation.

[5] SI Fix It / erreur :
    lire le protocole P-FIX-IT.md réel ; appliquer ses seuils d'arrêt.
    En cas de CRITICAL : BLOQUER et produire le rapport requis.

[6] SI autoagent:go :
    lire et appliquer intégralement P-AUTOAGENT.md.
    Les points d'arrêt restent applicables en mode autonome.

[7] CONSULTER les sources du projet pertinentes :
    - brief/contrat métier validé ;
    - architecture et ADR existants ;
    - stratégie de tests et sécurité si elle existe
      (TESTING_AND_SECURITY_STRATEGY.md ou chemin équivalent) ;
    - conventions, workflows et documentation de déploiement utiles.
    Ne pas remplacer une source projet par une hypothèse générique.

[8] EXÉCUTER l'agent principal et ses dépendances de coordination.
    Dans NOYAU.md, la navigation se fait par sections ciblées ;
    dans un agent spécialisé, lire toutes les consignes nécessaires à la tâche,
    pas seulement un titre ou un extrait qui ferait perdre ses prérequis.

[9] VALIDER le résultat :
    - lancer les vérifications et tests pertinents ;
    - noter les commandes réellement exécutées et leurs résultats ;
    - signaler les tests non exécutés, les limites et les anomalies restantes ;
    - ne jamais déclarer un test réussi sans l'avoir exécuté ou vérifié.

[10] METTRE À JOUR la documentation de façon ciblée
     (docs/ + README.md si nécessaire), selon Documentation_Architect.md.

[11] PRODUIRE le rapport dans RAPPORT_AGENTS.md selon le format du protocole.
```

## 2. Règles de précédence et de coordination

### 2.1 Sources de vérité

| Source | Responsabilité |
|---|---|
| `AGENTS.md` | Charte globale, points d'arrêt et comportement commun des agents |
| `.agents/NOYAU.md` | Index central, routage, chaînes, commandes, arbitrage et coordination |
| Agent spécialisé | Méthode détaillée et limites de son domaine |
| Workflow | Séquence opératoire d'une tâche transversale |
| Documentation du projet | Réalité du projet : stack, règles métier, décisions, environnements et contraintes |
| `TESTING_AND_SECURITY_STRATEGY.md` du projet | Stratégie de tests, contrôles de sécurité, outils, seuils et release gates du projet |

Ne pas dupliquer dans `AGENTS.md` le catalogue complet des agents ou des skills. Le catalogue et le routage ont une seule source de vérité : `NOYAU.md` et l'index des skills.

### 2.2 Arbitrage

1. Les obligations légales applicables, la sécurité, la protection des données et l'intégrité des données ne sont jamais sacrifiées pour une préférence esthétique ou de rapidité.
2. Les protocoles bloquants et points d'arrêt priment sur l'exécution autonome.
3. Le brief et le contrat métier validés définissent le résultat attendu ; une contradiction avec l'architecture doit être signalée, pas résolue silencieusement.
4. Les décisions d'architecture/ADR du projet priment sur les préférences génériques des agents, tant qu'elles ne créent pas un risque non accepté.
5. Les agents spécialisés et workflows priment sur les conseils génériques d'un skill.
6. En cas de conflit entre agents, appliquer `.agents/NOYAU.md §ARBITRAGE` et faire remonter tout conflit non résolu.

### 2.3 Coordination multi-agents

- Un agent principal pilote la tâche ; les agents de soutien interviennent uniquement sur un périmètre explicite.
- Ne pas lancer deux agents qui auditent ou modifient simultanément le même périmètre.
- Lire les prérequis des agents appelés avant de les exécuter.
- Un agent appelé ne remplace pas automatiquement les contrôles transversaux (sécurité, tests, documentation, déploiement).
- Si un agent ou un fichier référencé est absent, signaler le chemin manquant et proposer un remplacement seulement après vérification. Ne pas inventer le contenu d'un agent absent.
- Un finding dupliqué est consolidé une seule fois, auprès de l'agent propriétaire du contrôle le plus précis.

---

## 3. Interdictions absolues

| Interdiction | Règle |
|---|---|
| Modifier un modèle IA ou son fournisseur | `P-BLOQUANTS.md §MODEL` → BLOQUER sans validation |
| Coder sans plan lorsque le protocole l'exige | `P-BLOQUANTS.md §PLAN` → produire le plan puis ARRÊT |
| Laisser le README désynchronisé | `P-BLOQUANTS.md §README` → CRITICAL |
| Supprimer ou altérer des données | `P-BLOQUANTS.md §DONNEES` → BLOQUER selon le protocole |
| Ajouter une dépendance critique | `P-BLOQUANTS.md §DEPS` → BLOQUER sans validation |
| Corriger un incident CRITICAL sans plan | `P-FIX-IT.md §CRITICAL` → BLOQUER |
| Exécuter des tests destructifs sur la production | INTERDIT |
| Désactiver un test, un contrôle de sécurité ou une règle CI pour faire passer une livraison | INTERDIT sans décision documentée et validation |
| Déclarer des tests réussis sans preuve d'exécution | INTERDIT |

Un test actif, une migration destructive, une suppression de données, un changement de fournisseur ou une dépendance structurante doit respecter les protocoles de validation et d'autorisation.

---

## 4. Principes non négociables

1. **Evidence-First** : preuve `fichier:ligne`, commande ou sortie vérifiable ; statut `CONFIRMÉ / PROBABLE / NON VÉRIFIÉ`.
2. **Minimal Safe Fix** : zéro refactoring hors périmètre sans justification et autorisation.
3. **Trace-The-Flow** : suivre le flux pertinent, par exemple `ACTION → UI → HANDLER → STATE → API → DB → RÉPONSE`.
4. **Sécurité et intégrité avant confort** : sécurité, protection des données et intégrité métier priment sur les préférences de design ou de rapidité.
5. **Zéro donnée fictive en production** : pas de mock data, faux utilisateurs, faux revenus ou fausses analytics.(SI PRESENT DEMANDER AUTORISATION EXPLICITE DE MAINTENIR AVEC; SI NECCESSAIRE DONNER JUSTIFICATION)
6. **Commentaires utiles en français** sur les parties névralgiques ; commenter le pourquoi et les invariants, pas chaque ligne.
7. **Pas d'hypothèse silencieuse** : toute décision non confirmée est marquée comme hypothèse ou point à valider.
8. **Tests proportionnés au risque** : toute modification comportementale doit être accompagnée des tests pertinents ; les parcours critiques exigent des tests d'intégration/E2E ou une justification explicite.
9. **Preuve de validation** : les résultats de tests, scans et contrôles doivent être traçables ; un rapport de couverture ne prouve pas l'absence de vulnérabilité.
10. **Environnements isolés** : tests, staging et production ne partagent pas les mêmes données, secrets ou opérations destructives.

---

## 5. Gestion des modèles IA

Les modèles IA sont des dépendances critiques d'architecture.

**Interdictions sans validation :**
- remplacer automatiquement un modèle ;
- changer de fournisseur ;
- modifier des paramètres critiques, quotas ou stratégies de fallback.

**Procédure si erreur modèle IA :**
```text
1. NE PAS corriger automatiquement.
2. Identifier la cause (quota / indisponibilité / configuration / réseau).
3. Rapporter les preuves dans RAPPORT_AGENTS.md (§BLOCAGE).
4. Attendre la validation prévue par le protocole.
```

Scan des références modèle : `python .agents/tools/check_model_refs.py`
Vérifier que le script existe avant exécution.

---

## 6. Protocoles spéciaux

### Rebranding
```text
1. Analyser tous les fichiers impactés (interface, SEO, PWA, documentation, juridique).
2. Classer : A = mettre à jour / B = conserver l'historique / C = migrer avec traçabilité.
3. Rapporter les impacts et attendre la validation exigée.
4. Appliquer les changements validés, puis mettre à jour README + documentation.
```

### Optimisation mobile (mode scopé)
- Modifier uniquement les styles, composants et navigations mobiles inclus dans le périmètre.
- Considérer le desktop comme validé ; ne pas le modifier sans autorisation.
- Rapporter les problèmes, composants, impacts, corrections et preuves que le desktop reste intact.

### Qualité des données
- Zéro mock data / fake analytics / fake users / fake revenue en production.
- Afficher des états vides professionnels plutôt que de fausses données.
- Au premier accès, aucune donnée de développement ne doit être visible.
- Séparer les jeux de données de test, staging et production.

### Audit des données de développement
- Ne modifier aucun fichier pendant l'audit.
- Rapporter les données de test détectées, fichiers, niveau de risque et corrections recommandées.
- Attendre la validation avant toute correction ou suppression.

### Tests et sécurité
- Lire la stratégie du projet si elle existe ; sinon, signaler son absence et proposer la création d'une base.
- Adapter les tests à la stack et aux risques observés ; ne pas imposer un outil uniquement parce qu'il figure dans un exemple.
- Tester les refus d'accès autant que les accès autorisés (utilisateur, vendeur, administrateur, tenant).
- Utiliser des données synthétiques et des environnements isolés.
- Les scans actifs, tests de charge élevés et tests d'intrusion sont limités au périmètre explicitement autorisé.
- Une vulnérabilité critique ou un échec d'un test métier critique bloque la release jusqu'à traitement ou acceptation formelle du risque selon la gouvernance du projet.
- Tout faux positif doit être documenté avec preuve ; ne pas supprimer silencieusement l'alerte.

---

## 7. Skills et agents disponibles

L'inventaire des agents et leurs commandes se trouve dans `.agents/NOYAU.md`.
L'inventaire exact des skills, leurs noms et leurs instructions se trouve dans `.agents/skills/README.md`.

Ne pas maintenir ici de nombre total de skills : les nombres deviennent rapidement obsolètes et ne constituent pas une source de vérité. En cas de divergence, vérifier l'arborescence réelle et son index avant de modifier le catalogue.
