import { getVerificationInbox } from './emailInbox';

describe('getVerificationInbox', () => {
  it('should open the matching Gmail account on a search for our email', () => {
    const inbox = getVerificationInbox(' Ada+news@Gmail.com ');
    const url = new URL(inbox?.url ?? '');

    expect(inbox?.provider).toBe('gmail');
    expect(url.origin).toBe('https://mail.google.com');
    expect(decodeURIComponent(url.pathname)).toBe(
      '/mail/u/ada+news@gmail.com/',
    );
    expect(decodeURIComponent(url.hash)).toBe(
      '#search/from:(informer@daily.dev) in:anywhere newer_than:1d',
    );
  });

  it.each([
    'ada@outlook.com',
    'ada@hotmail.co.uk',
    'ada@live.nl',
    'ada@msn.com',
  ])('should open Outlook for %s', (email) => {
    expect(getVerificationInbox(email)?.provider).toBe('outlook');
  });

  it.each([
    undefined,
    '',
    'ada@daily.dev',
    'ada@gmail.com.example.org',
    'ada@live.example.com',
    'ada@notgmail.com',
  ])('should not guess a provider for %s', (email) => {
    expect(getVerificationInbox(email)).toBeUndefined();
  });
});
