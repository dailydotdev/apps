import { getAuthRequestErrorMessage } from './authErrors';

describe('getAuthRequestErrorMessage', () => {
  it.each([
    ['Too many requests. Please try again later.', 'Too many attempts'],
    ['Failed to fetch', "Can't connect"],
    [new TypeError('Load failed'), "Can't connect"],
  ])('explains %p', (error, message) => {
    expect(getAuthRequestErrorMessage(error)).toContain(message);
  });

  it.each(['User already exists', 'Invalid OTP', '', undefined])(
    'leaves %p to the caller',
    (error) => {
      expect(getAuthRequestErrorMessage(error)).toBeUndefined();
    },
  );
});
