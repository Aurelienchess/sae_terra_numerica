# SAE-S5-BUT3-ESCAPEGAME
### Élaboration d'une version web d'un escape game numérique en partenariat avec Terra Numerica
## Membres du projet :
Ben Hassine Sofiane ; Coutton Aurélien ; Gouiame Basma ; Labarthe Thibault ; 
Leong Foc Sing Andhy Raharison ; Thiaw Khadidja 
## Objectif du jeu numérique développé :

L'objectif principal est de proposer une expérience ludique, mettant l'accent sur la découverte de diverses techniques de cryptographie pour la résolution d'énigmes. 

## Installation et lancement du jeu :
- Cloner le dépôt suivant : [https://iut-git.unice.fr/gb302856/sae-s5-but3-escapegame.git](https://iut-git.unice.fr/gb302856/sae-s5-but3-escapegame.git)


- Dans le chemin suivant : 
     - C:\Users\etudiant\Documents\sae-s5-but3-escapegame> 
     - lancer la commande : **docker-compose up --build**
  
  - Une fois la commande docker exécutée, : 
- Accéder au jeu grâce au lien suivant :
[http://localhost:8080/](http://localhost:8080/)

## Technologies employées :

Le projet est basé sur une architecture Client/Serveur afin de séparer les interfaces utilisateurs et la logique métier.

- Frontend : React en environnement Vite, conception du style en CSS et support multilingue avec i18n.

- Backend : Node.js avec le framework Express.

- Base de données : SQLite assurant le stockage et la persistance des données joueurs.

- Temps Réel : Socket.io pour la synchronisation fluide du mode multijoueur.

- Déploiement : Docker et Nginx pour l'orchestration et le service web.

## Fonctionnalités du projet :
### Gameplay et ergonomie

- Intégration du téléphone pour les indices, de l'analyseur de fréquences de lettres et d'un système de "Drag & Drop" pour la manipulation des cartes.

- Gestion des interactions avec les cartes offrant donc la possibilité de zoomer, minimiser ou masquer les énigmes. Un historique des cartes supprimées permet également de conserver un suivi précis de la progression tout au long de la partie.

### Énigmes

- Un système d'énigmes présent et diversifié, à travers la résolution de mécanismes basés sur **le chiffrement César**, **le code Morse**, **la machine Enigma**, **le Braille** et **Chiffrement de Vigenère**.

### Modes de jeu et accessibilité

- Deux modes, offrant la possibilité de jouer seul ou en équipe. Le mode multijoueur permet de synchroniser les actions en temps réel pour un nombre de joueurs compris entre 2 et 7.
Pour se connecter en multijoueur, uns des joueurs doit héberger la partie en créant une room, le ou les autres joueurs doivent se connecter à son IP, sur le port 8080, puis entrer le code de la room transmis au premier joueur.

- Classement dynamique avec affichage du Top 50 des meilleurs scores et temps, filtrable par niveau de difficulté (fonctionnalité disponible dans les deux modes de jeu).

- Internationalisation intégrale des interfaces, disponible en français et en anglais.

### Modes de difficultés 

- Trois niveaux de difficulté : **Facile** (90 min) | **Moyen** (60 min) | **Difficile** (30 min).

- Système d'indices avec accès à des indices progressifs. Cependant, chaque aide révélée entraîne directement une pénalité de temps.

- En cas de sélection des cartes malus, une pénalité de temps est également appliquée au chronomètre.
