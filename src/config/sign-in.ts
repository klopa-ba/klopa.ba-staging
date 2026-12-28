/**
 * Decision of the owners for staging: every customer sees the sign-in code on the screen, and no email is sent for it. So the emails
 * of the day stay for receipts and answers, and invented addresses can be tried freely.
 * So anybody who knows the email address of a test customer can open that account, except when it uses Google. Use only invented data.
 * Before real customers: set this to false. Then the code goes only by email (askForCode in src/server/customer.ts), which needs our own domain.
 */
export const CODE_ON_SCREEN: boolean = true;
