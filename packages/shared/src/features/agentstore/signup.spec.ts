import { publicApiUrl } from '../../lib/config';
import { getAgentstoreRequestApp, getRequestRedirectScript } from './signup';

const agentstore = `${publicApiUrl}/mcp/agentstore`;
const claude = 'https://claude.ai/api/mcp/auth_callback';

const getSearch = (
  resources: string[],
  redirect: string,
  extra?: Record<string, string>,
): string => {
  const params = new URLSearchParams({ redirect_uri: redirect, ...extra });
  resources.forEach((resource) => params.append('resource', resource));
  return `?${params}`;
};

const runScript = (search: string) => {
  const replace = jest.fn();
  // eslint-disable-next-line no-new-func
  new Function('location', getRequestRedirectScript('/agents/signup'))({
    search,
    replace,
  });
  return replace;
};

describe('getRequestRedirectScript', () => {
  it('sends an Agentstore request on exactly as it came', () => {
    const search = getSearch([agentstore], claude, { state: 'a b+c' });

    expect(runScript(search)).toHaveBeenCalledWith(`/agents/signup${search}`);
  });

  it.each([
    ['no resource', getSearch([], claude)],
    ['another server', getSearch([`${publicApiUrl}/mcp`], claude)],
    [
      'another server too',
      getSearch([agentstore, `${publicApiUrl}/mcp`], claude),
    ],
    ['an unknown app', getSearch([agentstore], 'https://app.example/callback')],
    ['no app', '?x=1'],
  ])('leaves a request with %s alone, like the pages do', (_, search) => {
    expect(getAgentstoreRequestApp(search)).toBeUndefined();
    expect(runScript(search)).not.toHaveBeenCalled();
  });

  it('leaves a request to sign in again to the page', () => {
    const search = getSearch([agentstore], claude, {
      prompt: 'login consent',
    });

    expect(runScript(search)).not.toHaveBeenCalled();
  });
});
