import { getVerificationInboxes } from './emailInbox';

const getUrls = (email: string) => {
  const [gmail, outlook] = getVerificationInboxes(email);
  return { gmail: new URL(gmail.url), outlook: outlook.url };
};

describe('getVerificationInboxes', () => {
  it.each(['ada+news@gmail.com', 'ada@example.com'])(
    'should search for our email in the Gmail account of %s',
    (email) => {
      const { gmail } = getUrls(` ${email.toUpperCase()} `);

      expect(gmail.origin).toBe('https://mail.google.com');
      expect(gmail.pathname).toBe('/mail/');
      expect(gmail.searchParams.get('authuser')).toBe(email);
      expect(decodeURIComponent(gmail.hash)).toBe(
        '#search/from:(informer@daily.dev) in:anywhere newer_than:1d',
      );
    },
  );

  it.each([
    'ada@outlook.com',
    'ada@hotmail.co.uk',
    'ada@live.nl',
    'ada@msn.com',
  ])(
    'should open personal Outlook and the default Gmail account for %s',
    (email) => {
      const { gmail, outlook } = getUrls(email);

      expect(gmail.pathname).toBe('/mail/');
      expect(gmail.search).toBe('');
      expect(outlook).toBe('https://outlook.live.com/mail/0/');
    },
  );

  it.each(['ada@example.com', 'ada@live.example.com'])(
    'should open work Outlook for the company address %s',
    (email) => {
      expect(getUrls(email).outlook).toBe('https://outlook.office.com/mail/');
    },
  );
});
