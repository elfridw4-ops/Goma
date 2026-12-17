---
document: INDEX_PROFILS_SECTORIELS
version: 1.0
nature: registre_de_modules_contextuels
portee: UI_UX
---

# INDEX — PROFILS SECTORIELS UI/UX

## 0. STATUT DU DOCUMENT

Ce répertoire contient des **modules de connaissance métier appliqués à la conception d'interfaces**. Un profil sectoriel n'est ni un agent autonome, ni un template graphique, ni une spécification fonctionnelle complète.

Il complète les agents de conception déjà présents dans `UI_UX/` :
- `Agents_Conception_Site_Immersif.md` pour les vitrines, landing pages et sites marketing ;
- `Agents_General_Immersif.md` pour les SaaS, e-commerce, portfolios, blogs et outils ;
- `Agents_Refonte_Complete.md` pour les refontes ;
- `Agents_Direction_Artistique.md` pour la direction artistique ;
- `Agents_Standards_Interface_Web.md` pour les exigences de comportement, accessibilité et qualité ;
- `AGENTS_ANIMATION_3D.md` et `AGENT_MOTION_ENGINEERING.md` pour les implémentations 3D et motion ;
- `AGENT_VISUAL_DESIGN_QA.md` pour le contrôle visuel indépendant.

Le profil apporte le contexte du secteur : vocabulaire, acteurs, attentes, parcours, preuves nécessaires, états métier à rendre visibles, risques de communication et contraintes de présentation. L'agent propriétaire reste responsable de sa mission habituelle.

## 1. REGISTRE DES PROFILS

| Profil | Fichier | Déclencheurs indicatifs | Usage principal |
|---|---|---|---|
| Fintech & services financiers numériques | `PROFILE_FINTECH.md` | fintech, paiement, portefeuille, transfert, banque numérique, crédit, investissement, infrastructure financière | Transparence financière, confiance, parcours transactionnels et états de paiement |
| DeepTech & industrie | `PROFILE_DEEPTECH_INDUSTRIE.md` | deeptech, énergie, robotique, matériel industriel, climat-tech, infrastructure, technologie scientifique | Expliquer une technologie complexe, ses preuves, ses procédés et ses applications |
| Hôtellerie & tourisme | `PROFILE_HOTEL_TOURISME.md` | hôtel, lodge, resort, hébergement, destination, excursion, agence réceptive, réservation de séjour | Découverte, comparaison d'offres, disponibilité et réservation |
| Biotechnologie & sciences de la vie | `PROFILE_BIOTECH_LIFESCIENCES.md` | biotech, biologie, diagnostic, medtech, laboratoire, recherche biomédicale, sciences de la vie | Communication scientifique rigoureuse, partenaires, investisseurs, chercheurs ou patients selon le projet |
| Événementiel & culture | `PROFILE_EVENTS_CULTURE.md` | festival, exposition, musée, spectacle, concert, patrimoine, programmation culturelle, billetterie | Découverte d'une programmation, préparation de visite et achat de billets |

## 2. SÉLECTION D'UN PROFIL

1. Identifier l'activité réellement décrite dans le brief et le modèle économique ou opérationnel, pas uniquement le nom de marque.
2. Choisir **un profil principal** correspondant au cœur de l'expérience.
3. Charger un profil secondaire uniquement si le projet comporte réellement un second domaine avec des parcours ou contraintes distincts. Exemple : un opérateur de tourisme qui vend aussi des billets pour un festival peut justifier Hôtellerie & tourisme comme profil principal et Événementiel & culture comme profil secondaire.
4. Si aucun profil ne correspond, ne pas forcer une correspondance. Continuer avec les agents généralistes et signaler qu'aucun profil sectoriel dédié n'a été sélectionné.
5. Si le secteur est ambigu et modifie matériellement l'architecture ou le parcours, demander une seule clarification ciblée. Sinon, annoncer l'hypothèse retenue.

Ne pas charger automatiquement plusieurs profils « au cas où ». Trop de profils créent des contradictions et surchargent inutilement la conception.

## 3. MODE D'UTILISATION

Le profil est lu **avant la conception de l'architecture UX et avant la direction artistique détaillée**, afin que les besoins métier influencent le contenu et les parcours plutôt que d'être ajoutés comme décoration à la fin.

L'agent de conception doit :
- extraire les recommandations qui s'appliquent réellement au brief ;
- distinguer les éléments confirmés par le client des hypothèses du profil ;
- transformer les recommandations retenues en exigences UX ou critères d'acceptation ;
- ignorer les éléments non pertinents au modèle du projet ;
- transmettre les besoins techniques aux agents spécialisés appropriés.

Le profil ne donne pas le droit d'inventer des fonctionnalités, des données, des certifications, des tarifs, des statistiques, des témoignages, des clients, des disponibilités, des résultats scientifiques ou des garanties.

## 4. ORDRE DE PRIORITÉ DES INFORMATIONS

En cas de conflit, appliquer cet ordre :

1. Demande explicite et décisions confirmées par l'utilisateur/client.
2. Réalité observée dans le produit existant et données fournies par le client.
3. Documentation officielle et sources primaires à jour, lorsqu'une vérification externe est nécessaire.
4. Contrats, contraintes métier et exigences réglementaires applicables, vérifiés pour les pays concernés.
5. Recommandations du profil sectoriel.
6. Conventions générales de conception, utilisées seulement lorsque rien de plus précis n'existe.

Un profil ne constitue jamais une source juridique, réglementaire, médicale, financière ou scientifique suffisante. Les exigences qui varient selon le pays, le produit ou la date doivent être confirmées auprès de sources primaires compétentes avant d'être présentées comme obligatoires.

## 5. CE QUE LE PROFIL NE DOIT PAS IMPOSER

- Aucun style visuel prédéfini, palette, typographie ou effet signature.
- Aucun framework, service externe, outil de réservation, moteur de paiement ou fournisseur imposé.
- Aucun volume de contenu ou nombre de pages arbitraire.
- Aucun recours automatique à la 3D, au motion ou à des illustrations générées.
- Aucune fonctionnalité métier non validée.
- Aucune conformité légale présumée.

La direction artistique reste sous la responsabilité de `Agents_Direction_Artistique.md`. Le choix des technologies reste sous la responsabilité du cadrage et des agents techniques concernés.

## 6. CONTRAT DE TRANSMISSION

Quand un profil est utilisé, l'agent de conception ajoute au brief de conception un encadré de synthèse de cette forme :

```markdown
## CONTEXTE SECTORIEL
- Profil principal : [nom du profil]
- Profil secondaire : [aucun / nom et justification]
- Modèle d'activité : [B2B / B2C / B2B2C / institutionnel / hybride / à confirmer]
- Publics prioritaires : [acteurs confirmés]
- Action principale attendue : [action]
- Preuves à afficher : [sources/données disponibles]
- Informations manquantes : [liste]
- Risques de communication ou de parcours : [liste]
- Recommandations du profil retenues : [liste courte]
- Recommandations écartées et pourquoi : [si nécessaire]
```

Ne pas transmettre le profil brut à tous les agents si seule une synthèse ciblée leur est utile.

## 7. MISE À JOUR DES PROFILS

Ajouter un secteur seulement lorsqu'il présente un ensemble distinct de besoins UX, de parcours, de preuves et de risques qui ne peut pas être correctement représenté par un profil existant.

Avant d'ajouter un profil :
1. Vérifier qu'il ne duplique pas un profil existant.
2. Définir les sous-secteurs inclus et exclus.
3. Identifier les publics, parcours et états métier particuliers.
4. Séparer les bonnes pratiques de conception des obligations légales à vérifier.
5. Ajouter le fichier au registre et au routage de `NOYAU.md`.
6. Vérifier les liens, les noms de fichiers et les déclencheurs.

Un nouveau profil doit enrichir le système sans devenir un agent supplémentaire.
