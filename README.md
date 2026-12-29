# Versant

Les bulletins d'estimation du risque d'avalanche (BERA) de Météo-France, massif par massif, en plus lisible. Les textes officiels ne sont jamais réécrits.

## Installation

1. **Clé Météo-France** : compte sur https://portail-api.meteofrance.fr, abonnement à l'API Bulletin Avalanche, puis clé de type « API Key ». La durée se donne en secondes ; la faire expirer hors saison.
2. **Dépôt GitHub public** : tout ce dossier, y compris `.github`, sur la branche `main`.
3. **Secret** : Settings > Secrets and variables > Actions > New repository secret. Nom : `METEOFRANCE_API_KEY`. Valeur : la clé.
4. **Pages** : Settings > Pages > Source : GitHub Actions.
5. **Premier lancement** : onglet Actions > BERA > Run workflow.

L'adresse de l'appli s'affiche à la fin : `https://barikatec.github.io/versant/`

## À vérifier au premier lancement

Compare trois massifs avec le PDF officiel, avant de partager l'adresse :

- risque par altitude, rose des pentes et date de validité
- **situations avalancheuses** : codes 2 à 6 confirmés par les textes des bulletins du 28 décembre 2026. Reste le code 1 (neige fraîche), à vérifier après une chute de neige.
- **heures** : la documentation ne précise pas le fuseau. Le programme les lit en heure de Paris.

## Horaires

Le BERA paraît vers 16 h, souvent plus tard : les Pyrénées de l'Est sont déjà arrivées à 19 h 45. Le programme passe toutes les 10 minutes et ne redemande que les massifs manquants. Il cherche aussi les corrections quatre fois par jour. GitHub peut lancer ces passages en retard.

GitHub coupe le planning après 60 jours sans activité : à réactiver chaque automne dans l'onglet Actions.

## Home Assistant (facultatif)

Pour des passages à l'heure. Crée un jeton GitHub « fine-grained » limité à ce dépôt, avec la seule permission **Actions : Read and write**.

`secrets.yaml` :

```yaml
github_bera: "Bearer TON_JETON"
```

`configuration.yaml` :

```yaml
rest_command:
  bera:
    url: https://api.github.com/repos/barikatec/versant/actions/workflows/bera.yml/dispatches
    method: post
    headers:
      authorization: !secret github_bera
      accept: application/vnd.github+json
    content_type: application/json
    payload: '{"ref":"main"}'
```

Automatisation :

```yaml
- alias: Récupérer les BERA
  triggers:
    - trigger: time_pattern
      minutes: "/10"
  conditions:
    - condition: time
      after: "15:50:00"
      before: "21:00:00"
    - condition: template
      value_template: "{{ now().month in [11, 12, 1, 2, 3, 4, 5, 6] }}"
  actions:
    - action: rest_command.bera
```

## Dossiers

- `scripts/` : récupération des bulletins et des prévisions de neige ; `carte.mjs` prépare la carte

- `archive/` : XML d'origine, pour l'historique
- `site/` : l'appli et ses données
- `test/` : essais avec un bulletin d'exemple (`npm test`)

## Sources

- Bulletins et contours des massifs : Météo-France, Licence Ouverte 2.0
- Neige à venir : modèles AROME et ARPEGE de Météo-France, via [Open-Meteo](https://open-meteo.com/) (CC BY 4.0, gratuit pour un usage non commercial)
