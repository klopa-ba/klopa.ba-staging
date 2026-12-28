/**
 * Decision of the owners for staging: customers see their sign-in code on the screen, because emails go only to the shared
 * test inbox (email.ts). Whoever signs in with the address of that inbox gets the code there, and never on the screen.
 * So anybody who knows the email address of a test customer can open that account. Use only invented data.
 * Before real customers: use our own domain, send every code by email (askForCode in src/server/customer.ts) and set this to false.
 */
export const CODE_ON_SCREEN: boolean = true;
