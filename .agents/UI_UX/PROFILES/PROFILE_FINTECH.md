---
profile: FINTECH
version: 1.0
category: services_financiers_numeriques
related_agents:
  - Agents_General_Immersif.md
  - Agents_Conception_Site_Immersif.md
  - Agents_Standards_Interface_Web.md
  - AGENT_VISUAL_DESIGN_QA.md
---

# PROFIL SECTORIEL — FINTECH & SERVICES FINANCIERS NUMÉRIQUES

## 0. OBJECTIF ET PÉRIMÈTRE

Utiliser ce profil pour concevoir l'expérience de produits qui déplacent, stockent, prêtent, investissent, rapprochent ou analysent de l'argent au moyen d'une interface numérique.

Sous-secteurs possibles : paiement marchand, passerelle de paiement, portefeuille électronique, transfert d'argent, banque numérique, crédit, épargne, investissement, gestion de trésorerie, infrastructure API financière, outils de rapprochement et logiciels de finance d'entreprise.

Ce profil ne remplace pas une expertise réglementaire, bancaire, comptable ou de sécurité. Il ne doit pas être utilisé pour inventer les obligations KYC/AML, les plafonds, les frais, les délais de règlement ou les garanties d'un fournisseur.

## 1. QUALIFIER LE PRODUIT AVANT DE CONCEVOIR

Déterminer d'abord ce qui est réellement proposé :
- **Infrastructure B2B** : API, acquéreur, agrégateur, orchestration, rapprochement ou paiement en marque blanche.
- **Produit financier B2C** : portefeuille, compte, transfert, épargne, crédit ou investissement.
- **Outil financier B2B** : facturation, encaissement, gestion de trésorerie, dépenses, paie ou comptabilité.
- **Interface opérateur** : console de surveillance, gestion des transactions, litiges et rapprochements.
- **Site de marque** : présentation commerciale d'un service financier sans exécuter lui-même de transactions.

Ne pas confondre la vitrine marketing et l'application authentifiée. Elles peuvent appartenir à la même marque, mais n'ont ni la même densité d'information ni les mêmes exigences d'interaction.

## 2. PUBLICS ET DÉCISIONS

Identifier les publics réellement servis : particulier, commerçant, entreprise, développeur, équipe financière, opérateur de paiement, administrateur ou partenaire bancaire.

Pour chacun, préciser :
- le problème financier ou opérationnel à résoudre ;
- le niveau d'expertise financière et technique ;
- la fréquence d'utilisation ;
- le coût d'une erreur ;
- le degré de confiance nécessaire avant la première action ;
- les actions qui exigent une confirmation ou une preuve.

Les besoins d'un développeur qui cherche une documentation API ne sont pas ceux d'un commerçant qui veut suivre ses encaissements, ni ceux d'un particulier qui transfère de l'argent.

## 3. PRINCIPES UX NON NÉGOCIABLES

### 3.1 Transparence avant persuasion

Présenter clairement, lorsque l'information est pertinente et confirmée :
- les frais fixes et variables ;
- la devise débitée et la devise reçue ;
- le taux de change et son horodatage, si conversion ;
- les plafonds et limites ;
- les pays, réseaux ou moyens de paiement réellement pris en charge ;
- le délai estimé de traitement ou de règlement et ses conditions ;
- les conditions d'annulation, de remboursement et de contestation ;
- les justificatifs requis et les étapes de vérification.

Ne pas enfouir les frais ou les conditions importantes dans une note illisible. Ne pas afficher un montant « reçu » avant de préciser s'il est estimatif ou final.

### 3.2 État transactionnel explicite

Un montant et un bouton ne suffisent pas. Modéliser au minimum les états métier réellement applicables, par exemple :
- créé / en attente de validation ;
- en cours de traitement ;
- confirmé / réglé ;
- échoué ;
- expiré ;
- annulé ;
- remboursé ;
- contesté / en litige ;
- action utilisateur requise.

Les libellés finaux doivent provenir du contrat fonctionnel et du fournisseur de paiement. Ne pas assimiler « autorisé », « capturé », « réglé » et « disponible » s'ils désignent des événements différents dans le système.

### 3.3 Prévention des erreurs

Pour les actions sensibles : résumé avant confirmation, montant et destinataire clairement identifiés, détection des doublons lorsque disponible, retour après action, historique et possibilité de retrouver un reçu. Le niveau d'authentification ou de confirmation est déterminé avec les responsables sécurité et métier ; le profil n'invente pas le mécanisme.

## 4. ARCHITECTURE DE CONTENU ET D'ÉCRANS

Selon le produit, considérer :

**Site public**
- proposition de valeur et cas d'usage ;
- moyens de paiement, pays et devises supportés ;
- fonctionnement illustré sans promesse non vérifiée ;
- frais, délais, limites et conditions accessibles ;
- sécurité et gouvernance décrites avec des preuves exactes ;
- documentation, intégrations, support et contact.

**Application utilisateur**
- solde avec définition précise (comptable, disponible, en attente) ;
- activité et historique filtrable ;
- initiation de paiement/transfert ;
- bénéficiaires et moyens de paiement ;
- détails d'une opération et reçu ;
- limites, frais et statut ;
- assistance, litiges et paramètres du compte.

**Console opérateur / finance**
- recherche et filtres transactionnels ;
- vues de rapprochement et écarts ;
- exceptions et files de traitement ;
- suivi de règlement ;
- détail d'événement et journal d'audit ;
- rôles et autorisations selon le besoin réel.

Ne pas construire toutes ces pages automatiquement. Le modèle de produit et les rôles confirmés déterminent l'architecture finale.

## 5. DONNÉES, FORMATS ET MICROCOPY

- Toujours afficher la devise explicitement ; ne pas déduire une devise uniquement du symbole `$`.
- Respecter les formats régionaux choisis pour les montants, dates et décimales.
- Distinguer montant brut, frais, taxes éventuelles, montant net et montant reçu.
- Définir clairement les statuts et leurs transitions.
- Montrer la date/heure et le fuseau lorsque le délai ou l'ordre des opérations a un impact.
- Prévoir des états vides, chargement, erreur, opération en attente et indisponibilité fournisseur.
- Les erreurs doivent expliquer ce qui est connu, ce qui ne l'est pas et la prochaine action sûre.

Aucun chiffre de frais, taux, plafond, disponibilité, délai, volume traité ou taux de réussite ne peut être inventé pour remplir une maquette.

## 6. CONFIANCE ET PREUVES

N'afficher un logo bancaire, une certification, une autorisation, un audit, un partenariat, un badge de conformité ou une garantie que si le client fournit une preuve vérifiable et autorise sa publication.

Éviter les affirmations absolues telles que « 100 % sécurisé », « instantané partout », « sans risque » ou « garanti ». Décrire plutôt les mesures confirmées, leur portée et leurs éventuelles limites.

Les visuels de verrou, bouclier ou cadenas ne remplacent pas une explication concrète des protections. Prévoir des liens vers les politiques, conditions et canaux de support réellement existants.

## 7. DIRECTION VISUELLE — PISTES, PAS PRESCRIPTIONS

La confiance peut être soutenue par une hiérarchie claire, des chiffres lisibles, une information bien groupée, une navigation stable et une présentation cohérente des états. Une esthétique très sombre, néon ou « banque futuriste » n'est pas une obligation.

La direction artistique doit correspondre à la clientèle et au positionnement : institutionnel, accessible, marchand, développeur-first, premium ou orienté PME. Les graphiques doivent aider à comprendre une activité réelle, pas décorer la page avec des données fictives.

## 8. MOTION, 3D ET VISUALISATIONS

Privilégier les mouvements qui renforcent la compréhension : confirmation d'une action, progression d'une opération, évolution d'un solde ou navigation entre étapes. Les transitions ne doivent jamais masquer un statut ni retarder l'accès au reçu.

Les graphiques et flux animés doivent rester liés aux données disponibles. Une animation de transfert ne doit pas laisser croire qu'un paiement a été exécuté si ce n'est qu'une simulation. Toute démo fictive doit être explicitement identifiée comme démo.

Une scène 3D n'est justifiée que par un besoin explicatif ou de marque démontré. Elle ne doit pas s'interposer entre l'utilisateur et les informations financières.

## 9. ACCESSIBILITÉ, PRIVACITÉ ET SÉCURITÉ D'INTERFACE

- Ne jamais coder un statut uniquement par une couleur ; associer texte et icône compréhensible.
- Garder les nombres, montants et champs de confirmation lisibles au zoom et sur mobile.
- Prévoir une navigation clavier et des annonces accessibles pour les changements de statut importants.
- Ne jamais exposer de données sensibles dans une capture, un exemple, une URL ou une notification non protégée.
- Éviter les détails de compte ou de bénéficiaire dans les aperçus publics.
- Ne pas enregistrer ou transmettre des données financières réelles dans les outils de test sans autorisation et environnement adapté.
- Les exigences réglementaires, d'identification, de conservation et de protection des données doivent être vérifiées pour les pays et services concernés.

## 10. PIÈGES À ÉVITER

- Un faux dashboard rempli de statistiques inventées.
- Des soldes sans définition (disponible, comptable, en attente).
- Des frais cachés jusqu'au dernier écran.
- Un bouton de paiement qui ne distingue pas simulation et transaction réelle.
- Une animation qui suggère un succès alors que le serveur n'a pas confirmé l'opération.
- Des badges de conformité ou logos de partenaires non prouvés.
- Des couleurs rouge/vert utilisées comme seuls indicateurs.
- Des graphiques impossibles à lire sur téléphone.

## 11. CHECKLIST AVANT VALIDATION UX

- [ ] Type de service financier et modèle économique confirmés.
- [ ] Publics et rôles identifiés.
- [ ] Vitrine publique séparée de l'application authentifiée.
- [ ] Frais, devises, limites et délais : valeurs fournies ou marquées à confirmer.
- [ ] États et transitions transactionnels définis.
- [ ] Confirmation et gestion des erreurs prévues pour les actions sensibles.
- [ ] Reçus, historique et assistance prévus selon le besoin réel.
- [ ] Affirmations de sécurité et de conformité appuyées par des preuves.
- [ ] Données de démonstration identifiées comme fictives.
- [ ] Mobile, clavier, zoom et statuts accessibles pris en compte.

## 12. TRANSMISSION AUX AGENTS

- **Agent de conception** : architecture des parcours, hiérarchie des informations et distinction site public/app.
- **Direction artistique** : expression de confiance adaptée à la marque, sans clichés fintech imposés.
- **Standards Interface Web** : états, formulaires, validation, accessibilité, prévention des erreurs et retours système.
- **Motion Engineering** : retours d'action, progression et micro-interactions sans ambiguïté d'état.
- **3D** : uniquement si une visualisation spatiale sert réellement à expliquer le produit.
- **Visual Design QA** : lisibilité des montants, états, hiérarchie, responsive et fidélité au brief.
- **Sécurité / conformité / backend** : validation des autorisations, données, événements et règles réelles ; ne pas les simuler dans le seul design.
