// Traductions françaises — langue par défaut
// Ajoutez les clés ici au fur et à mesure de la migration des composants.
// Structure recommandée : objet imbriqué par page/composant.

export default {
  common: {
    required: 'Champ requis.',
    cancel: 'Annuler',
    errorOccurred: 'Une erreur est survenue.',
    viewAll: 'Voir tout',
    noDescription: 'Aucune description.',
    tooltipEdit: 'Modifier',
    tooltipDelete: 'Supprimer',
  },
  login: {
    subtitle: 'Table virtuelle de jeu de rôle',
    pseudoLabel: 'Identifiant',
    passwordLabel: 'Mot de passe',
    rememberMe: 'Se souvenir de moi',
    forgotPassword: 'Mot de passe oublié ?',
    submitBtn: 'Se connecter',
  },
  forgotPassword: {
    title: 'Mot de passe oublié',
    subtitle: 'Entrez votre email pour recevoir un lien de réinitialisation.',
    emailLabel: 'Email',
    emailRequired: 'Email requis.',
    sendBtn: 'Envoyer le lien',
    successMsg: 'Si cet email existe, un lien vous a été envoyé.',
  },
  campaign: {
    card: {
      players: 'joueur | joueurs',
      tooltipJoin: 'Rejoindre',
      statusActive: 'En cours',
      statusPaused: 'En pause',
      statusEnded: 'Terminée',
      statusPrep: 'Préparation',
      deleteTitle: 'Supprimer la campagne',
      deleteMsg: 'Supprimer "{name}" ? Cette action est irréversible.',
      deleteBtn: 'Supprimer',
      deletingMsg: 'Suppression de {name}...',
    },
  },
  world: {
    card: {
      typeBadgeOwned: 'Propriétaire',
      typeBadgeShared: 'Partagé',
      deleteTitle: 'Attention',
      deleteMsg: 'Supprimer le monde "{name}" ? Cette action est irréversible.',
      deleteBtn: 'Confirmer & supprimer',
      deletingMsg: 'Suppression de {name} en cours...',
    },
  },
  home: {
    eyebrow: 'Table virtuelle de jeu de rôle',
    greeting: 'Bonjour, {name} !',
    defaultName: 'Aventurier',
    subtitle: 'Où souhaitez-vous voyager aujourd\'hui ?',
    navCampaigns: 'Campagnes',
    navWorlds: 'Univers',
    navCharacters: 'Personnages',
    statCampaigns: 'campagne | campagnes',
    statWorlds: 'univers | univers',
    statCharacters: 'personnage | personnages',
    recentCampaigns: 'Campagnes récentes',
    recentWorlds: 'Univers récents',
    emptyCampaigns: 'Aucune campagne pour le moment.',
    createCampaign: 'Créer une campagne',
  },
};
