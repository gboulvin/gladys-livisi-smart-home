# LIVISI Smart Home

Contrôleur LIVISI SHC (ex-RWE/innogy) : thermostats, prises, volets, capteurs

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis le store des intégrations externes.
2. Cherchez **LIVISI Smart Home** et cliquez sur **Installer**.
3. Attendez le démarrage du conteneur : l'intégration apparaît dans la liste.

## Configuration

Ouvrez l'onglet **Configuration** et renseignez :

- **Adresse du SHC** : l'adresse IP de votre contrôleur LIVISI Smart Home (donnez-lui une adresse fixe dans votre box).
- **Mot de passe du SHC** : le mot de passe local du contrôleur.

Enregistrez : l'intégration se connecte au SHC **directement sur votre réseau local** (port 8080, sans cloud LIVISI ni compte) et affiche son état. Le bouton **Tester la connexion et actualiser les appareils** vérifie la connexion et compte les appareils.

## Utilisation

Les prises, interrupteurs, thermostats (température cible, température, humidité), capteurs de fenêtre/porte, volets et émetteurs muraux apparaissent dans l'onglet **Découverte**. Ajoutez-les à vos tableaux de bord et à vos scènes. Les changements faits sur le SHC ou sur l'appareil remontent en temps réel dans Gladys via le flux d'événements du SHC ; si la connexion tombe, l'intégration se reconnecte seule.

Propriétés gérées : marche/arrêt, température cible, température, humidité, ouvert/fermé, position du volet, appuis sur les boutons muraux. Les appareils sans aucune de ces propriétés (le SHC lui-même) sont ignorés.

## Scènes et tableaux de bord

**Déclencheurs**

- _Fenêtre ou porte ouverte/fermée_ : un capteur d'ouverture change d'état.
- _Appareil perdu ou retrouvé_ : un appareil devient injoignable ou joignable.
- _Bouton mural pressé_ : un bouton d'émetteur mural est pressé (appui court ou long).

**Actions**

- _Régler la température d'un thermostat_ (sortie `applied`).
- _Régler la position d'un volet_, de 0 à 100 % (sortie `applied`).
- _Actualiser les appareils du SHC_ (sortie `devices`).

**Widget** : _État du SHC_ affiche la connexion, le nombre d'appareils, les injoignables, une température en direct et un bouton d'actualisation.

## Aide

Une question ou un problème ? Demandez sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez une issue sur le [dépôt GitHub](https://github.com/gboulvin/gladys-livisi-smart-home/issues).
