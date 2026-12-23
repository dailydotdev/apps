import { getAgentstoreServerSideProps } from '../components/agentstore/agentstorePage';

const run = (cookies: Record<string, string>, query = {}) =>
  getAgentstoreServerSideProps({ req: { cookies }, query } as never);

describe('Agentstore server side props', () => {
  it('sends signed-out visitors away before anything renders', async () => {
    expect(await run({})).toEqual({
      redirect: { destination: '/highlights/vibes', permanent: false },
    });
  });

  it('lets a session through and tells a creator’s link apart', async () => {
    expect(await run({ da3: 'token' }, { by: 'sam' })).toEqual({
      props: { isCreatorLink: true },
    });
  });
});
