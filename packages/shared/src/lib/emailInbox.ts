export type EmailInboxProvider = 'gmail' | 'outlook';

export interface EmailInbox {
  provider: EmailInboxProvider;
  label: string;
  url: string;
}

// Set on the verification email's template in Customer.io
const VERIFICATION_EMAIL_SENDER = 'informer@daily.dev';

const gmailDomain = /^(?:gmail|googlemail)\.com$/;
const outlookDomain =
  /^(?:(?:outlook|hotmail|live)\.[a-z]{2,3}(?:\.[a-z]{2})?|(?:msn|windowslive)\.com)$/;

/** Links to the verification email, for the address it was sent to. */
export const getVerificationInboxes = (email: string): EmailInbox[] => {
  const value = email.trim().toLowerCase();
  const domain = value.slice(value.lastIndexOf('@') + 1);
  const isOutlook = outlookDomain.test(domain);
  const isPersonal = isOutlook || gmailDomain.test(domain);

  // Company domains can be on Google Workspace, so only an Outlook address
  // can't be a Gmail account. The address has to be a hint in the query: in the
  // path (/mail/u/<address>/) Gmail answers 404 when it isn't signed in
  const account = isOutlook ? '' : `?authuser=${encodeURIComponent(value)}`;
  // in:anywhere also searches spam and trash
  const search = encodeURIComponent(
    `from:(${VERIFICATION_EMAIL_SENDER}) in:anywhere newer_than:1d`,
  );

  return [
    {
      provider: 'gmail',
      label: 'Get code in Gmail',
      url: `https://mail.google.com/mail/${account}#search/${search}`,
    },
    {
      provider: 'outlook',
      label: 'Get code in Outlook',
      // Outlook has no dependable search link, so this opens the inbox
      url: isPersonal
        ? 'https://outlook.live.com/mail/0/'
        : 'https://outlook.office.com/mail/',
    },
  ];
};
