export const login = {
  subtitle: 'Virtual tabletop RPG',
  pseudoLabel: 'Username',
  passwordLabel: 'Password',
  rememberMe: 'Remember my username',
  forgotPassword: 'Forgot password?',
  submitBtn: 'Sign in',
  tagline: 'The night awaits you.',
  sound: 'Enter with the sound',
  soundOn: 'You will enter with the sound',
  soundOff: 'You will enter in silence',
  showPassword: 'Show password',
  hidePassword: 'Hide password',
  invalidCredentials: 'Incorrect username or password.',
  noAccount: 'No account? Sign-up is by invitation from your GM.',
  language: 'Language',
  accountDisabled: 'This account is disabled. Contact the administrator.',
};

export const auth = {
  checkingLink: 'Checking the link…',
  password: {
    rulesTitle: 'The password must contain:',
    length: 'At least 12 characters',
    upper: 'An uppercase letter',
    digit: 'A digit',
    special: 'A special character (! ? # % …)',
    notStrong: 'The password does not meet every rule.',
  },
};

export const register = {
  title: 'Create your account',
  subtitle: 'You have been invited to join Noctaris.',
  invalidToken: 'This invitation link is invalid or has expired.',
  pseudoLabel: 'Username *',
  firstNameLabel: 'First name *',
  lastNameLabel: 'Last name *',
  passwordLabel: 'Password *',
  submitBtn: 'Create my account',
  alreadyAccount: 'Already have an account?',
  loginLink: 'Sign in',
  successMsg: 'Account created! You can now sign in.',
  emailLabel: 'Email *',
  emailHint: 'Used to reset your password.',
  invalidHelp: 'Ask your GM for a new link.',
  loggedInAs: 'You are signed in as {pseudo}. Sign out to create a new account with this link.',
  logoutBtn: 'Sign out',
  backToLogin: 'Back to login',
};

export const setup = {
  title: 'First run',
  subtitle: 'Create the administrator account of this instance.',
  tokenLabel: 'First-run token *',
  tokenHint: 'Written in the server logs at startup (docker compose logs api), or set with BOOTSTRAP_TOKEN.',
  tokenHelp: 'Open the link written in the server logs: the token will already be filled in.',
  emailHint: 'Used to reset your password.',
  submitBtn: 'Create the administrator account',
  successMsg: 'Administrator account created! Sign in, then invite your players from Administration.',
  alreadyDone: 'This instance already has an administrator account.',
  backToLogin: 'Go to sign in',
};

export const resetPassword = {
  title: 'New password',
  subtitle: 'Choose a new password for your account.',
  passwordLabel: 'New password *',
  submitBtn: 'Reset password',
  backToLogin: 'Back to login',
  invalidToken: 'This reset link is invalid or has expired (it is valid for one hour).',
  requestNewLink: 'Request a new link',
  successMsg: 'Password reset. You can now sign in.',
};

export const forgotPassword = {
  title: 'Forgot password',
  subtitle: 'Enter your email to receive a reset link.',
  emailLabel: 'Email',
  emailRequired: 'Email is required.',
  emailInvalid: 'Invalid email address.',
  sendBtn: 'Send link',
  successMsg: 'If this email exists, a link has been sent.',
};

export const profile = {
  defaultPseudo: 'Adventurer',
  tabProfile: 'Profile',
  tabSecurity: 'Security',
  shareId: 'Sharing ID',
  shareIdHint: 'Give it to your GM so they can add you to a campaign.',
  copyId: 'Copy the ID',
  copied: 'Copied',
  copyFailed: 'Copy failed: select the text and copy it by hand.',
  emailLabel: 'Email',
  emailHint: 'Used to reset your password.',
  language: 'Interface language',
  pseudoLabel: 'Username',
  pseudoRequired: 'Username required',
  firstNameLabel: 'First name',
  lastNameLabel: 'Last name',
  currentPasswordLabel: 'Current password',
  newPasswordLabel: 'New password',
  changePasswordBtn: 'Change password',
  reducedMotion: 'Reduced animations',
  reducedMotionHint: 'Still scenery, instant transitions (on this device).',
  reducedMotionSystem: 'Your system already asks for it.',
};
