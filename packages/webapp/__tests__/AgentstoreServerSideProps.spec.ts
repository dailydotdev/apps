import { checkAgentstoreOpen } from '@dailydotdev/shared/src/features/agentstore/graphql';
import {
  createAgentstoreServerSideProps,
  getAgentstoreSeo,
} from '../components/agentstore/agentstorePage';

jest.mock('@dailydotdev/shared/src/features/agentstore/graphql', () => ({
  checkAgentstoreOpen: jest.fn(),
}));

const seo = getAgentstoreSeo({
  title: 'Game Art: Make game art that all matches',
  description: 'Every character comes out in one style.',
  image: ['agents', 'game-art'],
});
const run = (cookies: Record<string, string>, query = {}) =>
  createAgentstoreServerSideProps(() => seo)({
    req: { cookies },
    query,
  } as never);

const refuse = (code: string) =>
  jest
    .mocked(checkAgentstoreOpen)
    .mockRejectedValue({ response: { errors: [{ extensions: { code } }] } });

describe('Agentstore server side props', () => {
  it('sends signed-out visitors away with nothing about the store until it opens', async () => {
    refuse('FORBIDDEN');

    expect(await run({})).toEqual({
      redirect: { destination: '/highlights/vibes', permanent: false },
    });
  });

  it('gives signed-out visitors and crawlers the preview once the store is open', async () => {
    jest.mocked(checkAgentstoreOpen).mockResolvedValue({});

    expect(await run({})).toEqual({ props: { isCreatorLink: false, seo } });
  });

  it('answers 404 for an Agent that does not exist', async () => {
    refuse('NOT_FOUND');

    expect(await run({})).toEqual({ notFound: true });
  });

  it('lets a session through and tells a creator’s link apart', async () => {
    expect(await run({ da3: 'token' }, { by: 'sam' })).toEqual({
      props: { isCreatorLink: true },
    });
  });
});
