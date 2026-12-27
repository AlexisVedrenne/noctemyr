/** Official address of this site, also in public/robots.txt and in frontend/package.json ("homepage"). */
export const SITE = 'https://noctemyr.com'
/** A private table for each visitor, without an account: behind every "Try it" button. */
export const DEMO = 'https://demo.noctemyr.com'
/** The project's own instance, behind "Log in": closed to new accounts, so never offered to a newcomer. */
export const APP = 'https://app.noctemyr.com'

/**
 * The app lived at SITE until December 2026: its links (invitations, password reset) look like
 * SITE/#/register?token=… and the part after # never reaches a server. Sent on before the page is drawn.
 */
export const OLD_APP_LINKS = `if(location.hash.indexOf('#/')===0)location.replace('${APP}/'+location.hash)`
