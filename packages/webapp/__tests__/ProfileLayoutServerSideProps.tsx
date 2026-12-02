import type { GetServerSidePropsContext } from 'next';
import type { ParsedUrlQuery } from 'querystring';
import { getProfileV2Extra } from '@dailydotdev/shared/src/lib/user';
import { ApiError } from '@dailydotdev/shared/src/graphql/common';
import { getServerSideProps } from '../components/layouts/ProfileLayout';
import { PUBLIC_PAGE_CACHE_CONTROL } from '../lib/cacheControl';

jest.mock('@dailydotdev/shared/src/lib/user', () => ({
  ...jest.requireActual('@dailydotdev/shared/src/lib/user'),
  getProfileV2Extra: jest.fn(),
}));

const mockedGetProfileV2Extra = getProfileV2Extra as jest.Mock;
const fetchMock = jest.fn();

// Mirrors the (unexported) ProfileParams in ProfileLayout. Typing the
// helper as GetServerSidePropsContext<ParsedUrlQuery> compiles under the
// default config but fails `typecheck:strict:changed`.
interface ProfileParams extends ParsedUrlQuery {
  userId: string;
}

const setHeader = jest.fn();

const context = (userId?: string) =>
  ({
    params: { userId },
    res: { setHeader },
  }) as unknown as GetServerSidePropsContext<ProfileParams>;

const respondProfile = (body: unknown, status = 200) =>
  fetchMock.mockResolvedValue({
    status,
    json: async () => body,
  });

beforeEach(() => {
  jest.clearAllMocks();
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
});

describe('profile getServerSideProps', () => {
  it('returns notFound when the handle does not resolve to a user', async () => {
    respondProfile({
      data: { user: null },
      errors: [{ extensions: { code: ApiError.NotFound } }],
    });

    await expect(
      getServerSideProps(context('definitely-not-a-user')),
    ).resolves.toEqual({ notFound: true });
  });

  it('returns notFound when no handle was supplied', async () => {
    await expect(getServerSideProps(context(undefined))).resolves.toEqual({
      notFound: true,
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('returns notFound when the profile is forbidden, without confirming it exists', async () => {
    respondProfile({
      data: { user: null },
      errors: [{ extensions: { code: ApiError.Forbidden } }],
    });

    await expect(getServerSideProps(context('blocked-user'))).resolves.toEqual({
      notFound: true,
    });
  });

  it('still serves a real profile', async () => {
    const user = { id: 'u1', username: 'kramer', noindex: false };
    respondProfile({ data: { user } });
    mockedGetProfileV2Extra.mockResolvedValue({ userStats: { numPosts: 1 } });

    await expect(getServerSideProps(context('kramer'))).resolves.toEqual({
      props: {
        user,
        userStats: { numPosts: 1 },
        noindex: false,
      },
    });
    expect(setHeader).toHaveBeenCalledWith(
      'Cache-Control',
      PUBLIC_PAGE_CACHE_CONTROL,
    );
  });

  it('rethrows HTTP failures rather than hiding them as a 404', async () => {
    respondProfile({ errors: [{ message: 'boom' }] }, 500);

    await expect(getServerSideProps(context('kramer'))).rejects.toThrow(
      'Failed to fetch profile: 500',
    );
  });

  it('rethrows network errors rather than hiding them as a 404', async () => {
    const error = new Error('network down');
    fetchMock.mockRejectedValue(error);

    await expect(getServerSideProps(context('kramer'))).rejects.toEqual(error);
  });

  it('rethrows aborts rather than hiding them as a 404', async () => {
    const abort = Object.assign(new Error('aborted'), { name: 'AbortError' });
    fetchMock.mockRejectedValue(abort);

    await expect(getServerSideProps(context('kramer'))).rejects.toEqual(abort);
  });

  it('rethrows unrecognised GraphQL errors rather than hiding them as a 404', async () => {
    respondProfile({
      data: { user: null },
      errors: [{ extensions: { code: 'BOOM' } }],
    });

    await expect(getServerSideProps(context('kramer'))).rejects.toThrow(
      'Failed to fetch profile',
    );
  });
});
