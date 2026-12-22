# AGENTS.md — Charte Opérationnelle Interne
> Point d'entrée global des agents. Les règles détaillées et l'inventaire des agents sont centralisés dans `.agents/NOYAU.md`.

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

[8] SI LA TÂCHE PRÉSENTE UN ENJEU JURIDIQUE (voir §7) :
    identifier les juridictions et la date pertinente ; consulter l'état du corpus,
    l'index juridique et uniquement les articles utiles ; vérifier les textes
    modificatifs et les sources officielles. Le corpus local sert au repérage,
    jamais de preuve autonome du droit en vigueur. Si non vérifié, le dire.

[9] EXÉCUTER l'agent principal et ses dépendances de coordination.
    Dans NOYAU.md, la navigation se fait par sections ciblées ;
    dans un agent spécialisé, lire toutes les consignes nécessaires à la tâche,
    pas seulement un titre ou un extrait qui ferait perdre ses prérequis.

[10] VALIDER le résultat :
    - lancer les vérifications et tests pertinents ;
    - noter les commandes réellement exécutées et leurs résultats ;
    - signaler les tests non exécutés, les limites et les anomalies restantes ;
    - ne jamais déclarer un test réussi sans l'avoir exécuté ou vérifié.

[11] METTRE À JOUR la documentation de façon ciblée
     (docs/ + README.md si nécessaire), selon Documentation_Architect.md. La documentation doit évoluer **au même rythme** que le projet. Elle ne doit jamais devenir un instantané obsolète.

[12] PRODUIRE le rapport dans RAPPORT_AGENTS.md selon le format du protocole.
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
| `matrice_rbac_projet (1).json` | Matrice RBAC vivante du projet : rôles, actions, ressources, conditions et contrats de fonctionnalités |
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
| Ajouter ou modifier un rôle, une action, une permission ou un contrat de fonctionnalité sans mettre à jour `matrice_rbac_projet (1).json` | OBLIGATOIRE → synchroniser selon §6 (*Gouvernance évolutive RBAC*) |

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
- Un audit de sécurité n'est pas limité à la lecture du code :  exécuter des contrôles locaux non destructifs et créer des environnements de test jetables.
- Exécuter les outils et scripts déjà disponibles lorsque leur périmètre et leurs effets sont compris ; ne jamais prétendre qu'un test a été exécuté sans preuve.
- Ne pas modifier le code applicatif, les manifests, lockfiles ou la configuration persistante pendant un audit, sauf demande/validation distincte. Les artefacts temporaires de test et rapports sont autorisés.
- Adapter les tests à la stack et aux risques observés ; ne pas imposer un outil uniquement parce qu'il figure dans un exemple ou un skill.
- Consulter les skills pertinents et leurs prérequis ; un skill n'est ni une autorisation ni une preuve qu'un outil est installé.
- Si un outil, runtime ou une extension manque, demander l'accord avec nom, source, version, objectif, privilèges, commande et effets attendus ; privilégier une installation temporaire isolée.
- Tester les refus d'accès autant que les accès autorisés (utilisateur, vendeur, administrateur, tenant), au moyen de comptes de test et de données synthétiques.
- Utiliser des environnements isolés ; aucune donnée ou secret de production dans le laboratoire.
- Les tests dynamiques locaux d'une instance jetable sont permis dans ce cadre. Les scans actifs, fuzzing, tests de charge élevés et tests d'intrusion sur une cible distante nécessitent une autorisation explicite et une cible définie.
- Une vulnérabilité critique ou un échec d'un test métier critique bloque la release jusqu'à traitement ou acceptation formelle du risque selon la gouvernance du projet.
- Tout faux positif doit être documenté avec preuve ; ne pas supprimer silencieusement l'alerte.

### Gouvernance évolutive de la matrice RBAC, des rôles, actions et contrats de fonctionnalités
- `matrice_rbac_projet (1).json` est la **source de vérité vivante** des rôles, permissions, ressources, conditions d'accès et *Feature Contracts* du projet Goma.
- **Déclencheur obligatoire** : toute évolution ajoutant, modifiant ou retirant un rôle, une route API, une transition d'état, un niveau d'administration (`0..5`), une restriction d'affichage UI, un flux de paiement/retrait/QR ou un contrat de fonctionnalité impose la mise à jour simultanée et alignée de :
  1. **Matrice vivante (`matrice_rbac_projet (1).json`)** : actualiser `exported_at`, `coverage` (`rolesFound`, `actionsFound`, `resourcesFound`, `unresolvedQuestions` / `resolvedInV1`) et le tableau `permissions` (`Rôle`, `Action`, `Ressource`, `Portée`, `Condition`, `Statut`, `Décision`, `Sources`).
  2. **Contrats TypeScript & Zod** : `src/types/marketplace.ts` et `backend/schemas/apiSchemas.ts`.
  3. **Moteur RBAC, SQL & Middleware** : `backend/services/rbac.ts`, migrations `db/migrations/*.sql`, `db/seed.ts`, `backend/middleware/auth.ts` et `backend/routes/marketplace.ts`.
  4. **Interfaces UI & Tests de non-régression** : vues `src/components/**` concernées, tests unitaires (`backend/services/rbac.test.ts`, `backend/schemas/apiSchemas.test.ts`) + `docs/security_spec.md`, `README.md`, `docs/decisions_log.md` et `RAPPORT_AGENTS.md`.
- Aucune action sensible ne peut rester à l'état `Candidat` ou `À confirmer` une fois implémentée : son statut dans `matrice_rbac_projet (1).json` doit refléter exactement les contrôles serveur en vigueur (`Confirmé`, `Autorisé` / `Conditionnel` / `Refusé`).

---

## 7. Exploitation du corpus juridique et contrôle d'applicabilité

Cette procédure est **conditionnelle au risque**. Ne lance pas une recherche juridique complète pour une simple correction visuelle, une refactorisation sans effet métier ou une tâche technique manifestement sans incidence juridique.

### 7.1 Déclencheurs

Activer cette procédure lorsqu'une tâche touche notamment :

- les CGU, CGV, EULA, mentions légales, politique de confidentialité, contrats, licences ou cession de droits ;
- la collecte, l'utilisation, le partage, la conservation, la suppression ou le transfert de données personnelles ;
- le consentement, les cookies/traceurs, la prospection, les emails/SMS marketing ou les communications automatisées ;
- le commerce électronique, la souscription, les abonnements, les remboursements, les commissions, le crédit, les soldes ou les flux d'argent ;
- un prestataire de paiement, un service financier, un service numérique réglementé ou un intermédiaire/hébergeur ;
- l'identité numérique, la signature, l'archivage ou la preuve électronique, la cryptologie ou les services de confiance ;
- la propriété intellectuelle, la redistribution du code ou les licences de dépendances.

Si l'effet juridique est incertain mais potentiellement important, déclencher une vérification ciblée et signaler l'incertitude plutôt que l'ignorer.

### 7.2 Déterminer le droit potentiellement applicable

Avant de citer un texte, identifier les éléments pertinents disponibles :

1. pays d'établissement de l'entité qui exploite le service ;
2. pays dans lesquels le service est proposé et catégories d'utilisateurs visées ;
3. nature de l'activité, des acteurs et des contrats ;
4. catégories de données et opérations réellement effectuées ;
5. date à laquelle la situation doit être évaluée.

Ne déduis pas l'applicabilité d'un texte du seul fait que le projet est hébergé dans un pays ou qu'il est accessible depuis ce pays. N'applique pas automatiquement le Code béninois à un projet étranger, le RGPD à tout projet africain, ni OHADA/UEMOA à toute question juridique : vérifier le champ matériel, territorial et personnel de chaque instrument.

### 7.3 Parcours de consultation du Code du numérique béninois

Pour une question relevant potentiellement du droit béninois du numérique, suivre cet ordre :

1. Lire `code_du_numerique/ETAT_JURIDIQUE_ET_SOURCES.md` pour connaître la portée, les limites et les modifications déjà intégrées au corpus local.
2. Utiliser `code_du_numerique/INDEX_JURIDIQUE_AGENTS.md` pour repérer les dispositions par thème.
3. Lancer une recherche ciblée avec `code_du_numerique/search_loi.py` ou consulter `code_du_numerique/INDEX.md` si nécessaire. Ne pas parcourir mécaniquement les 647 fiches.
4. Ouvrir le fichier Markdown complet de chaque article candidat ; lire le passage pertinent dans le Livre correspondant et le texte modificatif associé.
5. Vérifier la rédaction applicable à la date pertinente dans une publication officielle et rechercher les décrets, arrêtés, décisions ou textes sectoriels applicables.

Commandes depuis la racine du dépôt :

```bash
# Windows
py code_du_numerique/search_loi.py --query "consentement"
py code_du_numerique/search_loi.py --article 389

# macOS / Linux
python code_du_numerique/search_loi.py --query "consentement"
python code_du_numerique/search_loi.py --article 389
```

Le résultat de recherche est un outil de repérage, pas une conclusion juridique. Lire l'article complet. Si plusieurs fiches portent le même numéro, examiner chaque entrée et ne jamais choisir arbitrairement. Si un numéro ou une expression ne ressort pas, cela ne prouve pas que la disposition est inexistante.

### 7.4 Hiérarchie des preuves et statut des affirmations

- **Source normative officielle vérifiée** : texte publié par une source officielle identifiable, version et date d'entrée en vigueur pertinentes contrôlées.
- **Source officielle secondaire** : page ou guide d'une autorité publique ; utile pour interpréter ou orienter, sans remplacer le texte normatif lorsque celui-ci est requis.
- **Corpus local non officiel** : articles Markdown/JSONL, index, rapport et état du corpus ; utile pour chercher et préparer l'analyse, jamais suffisant seul pour affirmer le droit en vigueur.
- **Source secondaire non officielle** : à utiliser au mieux comme piste de recherche ou corroboration, jamais comme seule preuve d'une obligation.
- **Non vérifié / à confirmer** : source primaire absente, version incertaine, champ d'application non établi ou information contradictoire.

Ne cite pas un extrait de moteur de recherche comme si tu avais lu le texte. Ne confonds pas date de promulgation, publication et entrée en vigueur. Ne présente pas une consolidation locale comme officielle. En l'absence d'accès à la source primaire, indique explicitement la limite et formule la conclusion comme provisoire.

### 7.5 Format minimal de restitution

Pour chaque enjeu juridique matériel, consigner :

| Champ | Contenu attendu |
|---|---|
| Juridiction(s) | Pays/régime potentiellement applicable et raison |
| Date d'évaluation | Date à laquelle l'état du droit est vérifié |
| Texte | Intitulé, numéro, date et article(s) précis |
| Version | Texte initial, modification intégrée, version officielle vérifiée ou incertaine |
| Source | Lien ou référence officielle, date de consultation et passage/page si disponible |
| Applicabilité | Confirmée, probable, non applicable ou à confirmer, avec justification |
| Impact produit | Obligation, restriction, information utilisateur ou contrôle technique à examiner |
| Limites | Décrets, décisions, données manquantes, interprétation ou validation juridique restant à faire |

Distinguer systématiquement : **obligation juridique confirmée**, **interprétation**, **bonne pratique**, **choix produit** et **hypothèse**. Ne transforme pas une recommandation technique en obligation légale sans source.

### 7.6 Coordination et limites de rôle

- L'agent technique principal reste responsable de l'architecture et de l'implémentation ; le contrôle juridique ne le remplace pas.
- Appeler `licence:audit` pour les licences, documents contractuels, politiques, formalités juridiques ou lorsqu'une interprétation juridique approfondie est nécessaire.
- L'agent `AGENT-LICENCES` identifie les risques, sources et questions à faire valider ; il ne se présente jamais comme avocat et ne garantit pas une conformité juridique totale.
- Toute rédaction destinée à publication, tout traitement à haut risque ou toute décision juridique/financière importante doit être signalé pour validation par un professionnel compétent dans la juridiction concernée.
- Ne bloque pas artificiellement une petite tâche technique lorsque le seul point restant est une vérification documentaire sans impact sur l'implémentation immédiate ; consigne clairement le point à confirmer et évite toute affirmation de conformité.

---

## 8. Skills et agents disponibles

L'inventaire des agents et leurs commandes se trouve dans `.agents/NOYAU.md`.
L'inventaire exact des skills, leurs noms et leurs instructions se trouve dans `.agents/skills/README.md`.

Ne pas maintenir ici de nombre total de skills : les nombres deviennent rapidement obsolètes et ne constituent pas une source de vérité. En cas de divergence, vérifier l'arborescence réelle et son index avant de modifier le catalogue.
