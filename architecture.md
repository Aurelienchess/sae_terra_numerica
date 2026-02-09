# Architecture du projet – Escape Game numérique

## 1. Vue d’ensemble

Ce projet est un escape game numérique reposant sur une architecture **multi-services**, combinant un **frontend web**, un **backend applicatif**, un module spécifique de **décryptage** et une **infrastructure de bases de données**.  
L’ensemble des composants est orchestré à l’aide de **Docker** et **Docker Compose**, ce qui permet un déploiement cohérent, reproductible et isolé des différents services.

L’architecture a été pensée pour séparer clairement :
- l’interface utilisateur,
- la logique applicative et multijoueur,
- les mécanismes de décryptage,
- la gestion des données.

---

## 2. Backend – Serveur applicatif et base de données SQLite

### 2.1 Rôle du backend

Le backend constitue le cœur logique du projet. Il héberge :
- le **serveur applicatif Node.js**,
- la **base de données SQLite**,
- la logique de jeu multijoueur,
- les routes API permettant la communication avec le frontend.

Il est responsable de la gestion des états du jeu, des interactions entre joueurs et de la persistance des données.

---

### 2.2 Composants principaux

#### `server.js`
Le fichier `server.js` est le point d’entrée du backend. Il assure plusieurs responsabilités essentielles :

- Création et configuration du **serveur HTTP** (Express)
- Initialisation et connexion à la **base de données SQLite**
- Création et initialisation des **tables de la base de données**
- Gestion de la **logique multijoueur**, en lien avec le système de sockets utilisé côté frontend (`frontend/src/socket.js`)
- Définition et gestion des **routes API** utilisées par l’interface web
- Synchronisation des états de jeu entre les différents joueurs connectés

Ce fichier centralise donc la logique métier et la communication temps réel.

---

### 2.3 Base de données SQLite

La base de données SQLite est hébergée directement dans le backend.  
Elle permet :
- la persistance des données de jeu,
- la gestion des états,
- le stockage d’informations nécessaires au déroulement des parties.

SQLite a été choisi pour sa simplicité, sa légèreté et son intégration directe avec Node.js, ce qui est adapté à un projet de cette envergure.

---

### 2.4 Conteneurisation

Le backend est lancé via un **Dockerfile dédié**, permettant :
- l’installation des dépendances Node.js,
- la configuration de l’environnement d’exécution,
- le lancement automatique du serveur.

Cela garantit une exécution identique quel que soit l’environnement (local, serveur, machine de test).

---

## 3. Frontend – Interface web et logique client

### 3.1 Rôle du frontend

Le frontend héberge l’**interface web de l’escape game**.  
Il permet aux joueurs :
- d’accéder au jeu via un navigateur,
- d’interagir avec les différentes étapes,
- de communiquer avec le backend en temps réel.

Il est développé avec **React** et **Vite**, afin de proposer une interface moderne, dynamique et performante.

---

### 3.2 Structure du frontend

#### Dossier `src/`
Le dossier `src` contient l’ensemble du **code source du frontend**, notamment :
- les composants React,
- les pages principales du jeu,
- les styles,
- la gestion des sockets pour le multijoueur.

Il s’agit du cœur du développement frontend.

---

### 3.3 Chaîne d’appel des composants

Le fonctionnement de l’interface suit une hiérarchie claire :

1. `index.html`  
   → point d’entrée de l’application web  
2. `index.html` appelle `src/main.jsx`  
3. `main.jsx` initialise React et appelle `App.jsx`  
4. `App.jsx` gère la navigation globale :
   - page d’accueil,
   - page de jeu,
   - page de victoire

Cette organisation permet une navigation fluide et une séparation claire des responsabilités.

---

### 3.4 Fichiers de configuration

Le frontend inclut plusieurs fichiers de configuration essentiels :
- `Dockerfile` : conteneurisation du frontend
- `package.json` : gestion des dépendances
- `vite.config.js` : configuration de l’outil de build Vite
- `index.html` : point d’entrée de l’interface utilisateur

Tous les éléments (composants, styles, assets) sont **triés dans des dossiers dédiés**, ce qui facilite la maintenance et la lisibilité du projet.

---

## 4. Décryptage – Module « ordinateur du professeur »

### 4.1 Rôle du module décryptage

Le dossier `decryptage` héberge une application distincte, correspondant à la partie **« ordinateur du professeur »** de l’escape game.  
Il s’agit d’un module indépendant, développé avec **Django**, dédié à la résolution d’énigmes spécifiques.

---

### 4.2 Fonctionnalités principales

Ce module permet notamment :
- la gestion d’énigmes de type **analyse fréquentielle**,
- la simulation et le décodage de systèmes de chiffrement (ex. Enigma),
- l’affichage d’interfaces HTML spécifiques aux énigmes.

Il dispose de :
- ses propres templates HTML,
- ses fichiers statiques (CSS, images, vidéos),
- sa base de données locale.

---

### 4.3 Indépendance et intégration

Le module de décryptage est volontairement **isolé du backend principal**, ce qui :
- renforce la clarté de l’architecture,
- permet une évolution indépendante,
- facilite la maintenance et les tests.

Il est également conteneurisé via Docker.

---

## 5. Initialisation de la base de données MySQL

### 5.1 Dossier `mysql-init`

Le dossier `mysql-init` contient les scripts nécessaires au **lancement et à l’initialisation de la base de données MySQL** utilisée par certains services du projet.

Ces scripts permettent :
- la création automatique des bases,
- l’initialisation des schémas,
- la préparation de l’environnement de données au démarrage.

---

### 5.2 Intégration avec Docker Compose

Les scripts contenus dans `mysql-init` sont exécutés automatiquement lors du lancement de l’infrastructure via **Docker Compose**, garantissant une base de données prête à l’emploi dès le démarrage des services.

---

## 6. Interactions entre les différentes composantes

L’architecture modulaire du projet repose non seulement sur la séparation des composants, mais également sur leur **communication fluide et coordonnée**. Voici comment les différentes parties interagissent :

### 6.1 Frontend ↔ Backend

- Le **frontend** communique avec le **backend** via :
  - des **requêtes HTTP** (API REST) pour récupérer ou mettre à jour des données de jeu,
  - des **WebSockets** pour la synchronisation en temps réel des états de jeu entre plusieurs joueurs.
- Exemple : lorsqu’un joueur résout une énigme, le frontend envoie l’information au backend qui :
  - valide la solution,
  - met à jour l’état du jeu dans SQLite,
  - notifie tous les autres joueurs connectés via WebSockets.

### 6.2 Backend ↔ Base de données

- Le **backend** est le seul point d’accès direct à la base de données SQLite.
- Il gère :
  - la création et la mise à jour des **états de jeu**,
  - le stockage des **scores et progrès des joueurs**,
  - la récupération d’informations pour le frontend.
- Cette centralisation garantit la **cohérence des données** et la **sécurité** des informations.

### 6.3 Backend ↔ Module de décryptage

- Le module de décryptage, bien que **isolé**, peut interagir avec le backend si nécessaire :
  - par des **API REST internes**, pour récupérer des données de jeu ou transmettre des solutions d’énigmes,
  - via des **fichiers partagés** ou **conteneurs Docker connectés** pour échanger des résultats.
- Cette approche permet de maintenir le module indépendant tout en assurant une **intégration fonctionnelle**.

### 6.4 Frontend ↔ Module de décryptage

- Les joueurs peuvent accéder aux énigmes spécifiques via le frontend.
- Le frontend peut rediriger vers les **interfaces HTML du module de décryptage** ou récupérer des résultats via API.
- Ainsi, le joueur perçoit une expérience **fluide et intégrée**, même si les composants sont techniquement séparés.

### 6.5 Docker et orchestration générale

- Tous les services (frontend, backend, module de décryptage, bases de données) sont **conteneurisés** et orchestrés via **Docker Compose**.
- Les interactions inter-services (API, WebSockets, bases de données partagées) sont **facilitées par le réseau interne Docker**, garantissant :
  - la **communication sécurisée entre conteneurs**,
  - le **déploiement identique** sur différents environnements,
  - la **scalabilité** future des services.

---

Cette organisation permet de visualiser clairement **comment chaque composant collabore** pour offrir une expérience de jeu cohérente et réactive, tout en conservant l’indépendance et la modularité de chaque service.

---

## 7. Conclusion

L’architecture du projet repose sur une séparation claire des responsabilités entre :
- le backend (logique, multijoueur, API),
- le frontend (interface utilisateur),
- le module de décryptage (énigmes spécialisées),
- les bases de données.

Cette organisation modulaire, associée à l’utilisation de Docker, garantit un projet **structuré, maintenable et évolutif**, tout en respectant les bonnes pratiques de développement d’applications web modernes.
