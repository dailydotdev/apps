export type EmailInboxProvider = 'gmail' | 'outlook';

export interface EmailInbox {
  provider: EmailInboxProvider;
  label: string;
  url: string;
}

// Set on the verification email's template in Customer.io
const VERIFICATION_EMAIL_SENDER = 'informer@daily.dev';

const gmailDomains = ['gmail.com', 'googlemail.com'];
const outlookDomain =
  /^(?:(?:outlook|hotmail|live)\.[a-z]{2,3}(?:\.[a-z]{2})?|msn\.com)$/;

/**
 * Where to read the verification email, or undefined when the address doesn't
 * tell us which mail provider it belongs to (company and custom domains).
 */
export const getVerificationInbox = (
  email?: string,
): EmailInbox | undefined => {
  const value = email?.trim().toLowerCase() ?? '';
  const domain = value.slice(value.lastIndexOf('@') + 1);

  if (gmailDomains.includes(domain)) {
    // in:anywhere also searches spam and trash
    const search = `from:(${VERIFICATION_EMAIL_SENDER}) in:anywhere newer_than:1d`;

    return {
      provider: 'gmail',
      label: 'Open Gmail',
      url: `https://mail.google.com/mail/u/${encodeURIComponent(
        value,
      )}/#search/${encodeURIComponent(search)}`,
    };
  }

  if (outlookDomain.test(domain)) {
    // Outlook has no dependable search link, so this opens the inbox
    return {
      provider: 'outlook',
      label: 'Open Outlook',
      url: 'https://outlook.live.com/mail/0/',
    };
  }

  return undefined;
};
