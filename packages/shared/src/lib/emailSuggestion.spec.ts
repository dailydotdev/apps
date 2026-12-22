import { getEmailSuggestion } from './emailSuggestion';

describe('getEmailSuggestion', () => {
  it.each([
    ['ada@gmail.con', 'ada@gmail.com'],
    ['ada@gmial.com', 'ada@gmail.com'],
    ['ada@gmail.co', 'ada@gmail.com'],
    ['ada@hotmial.com', 'ada@hotmail.com'],
    ['ada@yahoo.con', 'ada@yahoo.com'],
    ['ada@outlok.com', 'ada@outlook.com'],
    ['ada@icloud.cmo', 'ada@icloud.com'],
    ['Ada.Lovelace@GMAIL.CON', 'Ada.Lovelace@gmail.com'],
    ['ada@company.con', 'ada@company.com'],
  ])('suggests a fix for %s', (email, suggestion) => {
    expect(getEmailSuggestion(email)).toBe(suggestion);
  });

  it.each([
    'ada@gmail.com',
    'ada@mail.com',
    'ada@ymail.com',
    'ada@email.com',
    'ada@daily.dev',
    'ada@company.co',
    'ada@yahoo.ca',
    'ada@hotmail.co.uk',
    'ada@',
    '@gmail.con',
    'ada',
    '',
  ])('leaves %s alone', (email) => {
    expect(getEmailSuggestion(email)).toBeUndefined();
  });
});
