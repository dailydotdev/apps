import { ClientError } from 'graphql-request';
import { defaultQueryClientConfig } from './query';
import { ApiError } from '../graphql/common';

const retry = defaultQueryClientConfig.defaultOptions?.queries?.retry as (
  failureCount: number,
  error: unknown,
) => boolean;

const apiError = (code: string) =>
  new ClientError(
    {
      status: 200,
      errors: [{ message: 'error', extensions: { code } }],
    },
    { query: '' },
  );

describe('default query retry', () => {
  it.each([ApiError.NotFound, ApiError.Forbidden])(
    'does not retry %s',
    (code) => {
      expect(retry(0, apiError(code))).toBe(false);
    },
  );

  it('retries other failures up to three times', () => {
    expect(retry(0, apiError(ApiError.Unexpected))).toBe(true);
    expect(retry(2, new Error('Failed to fetch'))).toBe(true);
    expect(retry(3, new Error('Failed to fetch'))).toBe(false);
  });
});
