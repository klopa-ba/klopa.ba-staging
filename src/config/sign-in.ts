/**
 * Decision of the owners for staging: customers see their sign-in code on the screen, because we send no emails yet.
 * So anybody who knows the email address of a test customer can open that account. Use only invented data.
 * Before real customers: connect an email service in src/server/auth.ts (sendVerificationOTP) and set this to false.
 */
export const CODE_ON_SCREEN: boolean = true;
