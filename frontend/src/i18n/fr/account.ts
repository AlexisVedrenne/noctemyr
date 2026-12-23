export const login = {
  subtitle: 'Table virtuelle de jeu de rôle',
  pseudoLabel: 'Identifiant',
  passwordLabel: 'Mot de passe',
  rememberMe: 'Mémoriser mon identifiant',
  forgotPassword: 'Mot de passe oublié ?',
  submitBtn: 'Se connecter',
  tagline: 'La nuit vous attend.',
  sound: 'Entrer avec le son',
  soundOn: 'Vous entrerez avec le son',
  soundOff: 'Vous entrerez en silence',
  showPassword: 'Afficher le mot de passe',
  hidePassword: 'Masquer le mot de passe',
  invalidCredentials: 'Identifiant ou mot de passe incorrect.',
  noAccount: "Pas de compte ? L'inscription se fait sur invitation de votre MJ.",
  language: 'Langue',
  accountDisabled: "Ce compte est désactivé. Contactez l'administrateur.",
};

export const auth = {
  checkingLink: 'Vérification du lien…',
  password: {
    rulesTitle: 'Le mot de passe doit contenir :',
    length: 'Au moins 12 caractères',
    upper: 'Une majuscule',
    digit: 'Un chiffre',
    special: 'Un caractère spécial (! ? # % …)',
    notStrong: 'Le mot de passe ne respecte pas toutes les règles.',
  },
};

export const register = {
  title: 'Créer votre compte',
  subtitle: 'Vous avez été invité à rejoindre Noctaris.',
  invalidToken: 'Ce lien d\'invitation est invalide ou a expiré.',
  pseudoLabel: 'Pseudo *',
  firstNameLabel: 'Prénom *',
  lastNameLabel: 'Nom *',
  passwordLabel: 'Mot de passe *',
  submitBtn: 'Créer mon compte',
  alreadyAccount: 'Déjà un compte ?',
  loginLink: 'Se connecter',
  successMsg: 'Compte créé ! Vous pouvez vous connecter.',
  emailLabel: 'Email *',
  emailHint: 'Sert à réinitialiser votre mot de passe.',
  invalidHelp: 'Demandez un nouveau lien à votre MJ.',
  loggedInAs: 'Vous êtes connecté en tant que {pseudo}. Déconnectez-vous pour créer un nouveau compte avec ce lien.',
  logoutBtn: 'Se déconnecter',
  backToLogin: 'Retour à la connexion',
};

export const setup = {
  title: 'Premier lancement',
  subtitle: 'Créez le compte administrateur de cette instance.',
  tokenLabel: 'Jeton de premier lancement *',
  tokenHint: 'Écrit dans les journaux du serveur au démarrage (docker compose logs api), ou fixé par BOOTSTRAP_TOKEN.',
  tokenHelp: 'Ouvrez le lien écrit dans les journaux du serveur : le jeton sera déjà rempli.',
  emailHint: 'Sert à réinitialiser votre mot de passe.',
  submitBtn: 'Créer le compte administrateur',
  successMsg: 'Compte administrateur créé ! Connectez-vous, puis invitez vos joueurs depuis l\'Administration.',
  alreadyDone: 'Cette instance a déjà un compte administrateur.',
  backToLogin: 'Aller à la connexion',
};

export const resetPassword = {
  title: 'Nouveau mot de passe',
  subtitle: 'Choisissez un nouveau mot de passe pour votre compte.',
  passwordLabel: 'Nouveau mot de passe *',
  submitBtn: 'Réinitialiser le mot de passe',
  backToLogin: 'Retour à la connexion',
  invalidToken: 'Ce lien de réinitialisation est invalide ou a expiré (il est valable une heure).',
  requestNewLink: 'Demander un nouveau lien',
  successMsg: 'Mot de passe réinitialisé. Vous pouvez vous connecter.',
};

export const forgotPassword = {
  title: 'Mot de passe oublié',
  subtitle: 'Entrez votre email pour recevoir un lien de réinitialisation.',
  emailLabel: 'Email',
  emailRequired: 'Email requis.',
  emailInvalid: 'Adresse email invalide.',
  sendBtn: 'Envoyer le lien',
  successMsg: 'Si cet email existe, un lien vous a été envoyé.',
};

export const profile = {
  defaultPseudo: 'Aventurier',
  tabProfile: 'Profil',
  tabSecurity: 'Sécurité',
  shareId: 'Identifiant de partage',
  shareIdHint: 'À donner à votre MJ pour qu\'il vous ajoute à une campagne.',
  copyId: "Copier l'identifiant",
  copied: 'Copié',
  copyFailed: 'Copie impossible : sélectionnez le texte et copiez-le à la main.',
  emailLabel: 'Email',
  emailHint: 'Sert à réinitialiser votre mot de passe.',
  language: 'Langue de l\'interface',
  pseudoLabel: 'Pseudo',
  pseudoRequired: 'Pseudo requis',
  firstNameLabel: 'Prénom',
  lastNameLabel: 'Nom',
  currentPasswordLabel: 'Mot de passe actuel',
  newPasswordLabel: 'Nouveau mot de passe',
  changePasswordBtn: 'Modifier le mot de passe',
  reducedMotion: 'Animations réduites',
  reducedMotionHint: 'Décors immobiles, transitions instantanées (sur cet appareil).',
  reducedMotionSystem: 'Votre système le demande déjà.',
};
