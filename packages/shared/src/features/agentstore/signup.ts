import { apiUrl, publicApiUrl } from '../../lib/config';

// Agentstore has its own sign-in address on the API. A chat app that asks for
// it, and for nothing else, gets Agentstore's sign-up instead of daily.dev's.

const agentstoreResource = `${publicApiUrl}/mcp/agentstore`;

export const agentstoreSignupPath = '/agents/signup';
export const agentstoreConnectPath = '/agents/signup/connect';

/** Where the chat apps send people back to after they connect. */
const appNames: Partial<Record<string, string>> = {
  'chatgpt.com': 'ChatGPT',
  'claude.ai': 'Claude',
  'claude.com': 'Claude',
};

/**
 * The name of the app behind an Agentstore sign-in, or nothing for every other
 * sign-in. An app can call itself anything, the address it sends people to
 * can't.
 */
export const getAgentstoreRequestApp = (search: string): string | undefined => {
  const params = new URLSearchParams(search);
  const resources = params.getAll('resource');

  if (
    !resources.length ||
    resources.some((resource) => resource !== agentstoreResource)
  ) {
    return undefined;
  }

  try {
    const { protocol, hostname } = new URL(params.get('redirect_uri') ?? '');
    return protocol === 'https:' ? appNames[hostname] : undefined;
  } catch {
    return undefined;
  }
};

const getPressKey = (search: string): string => {
  const params = new URLSearchParams(search);
  return `agentstore_signup:${params.get('client_id')}:${params.get('state')}`;
};

/** Pressing Google, Apple or GitHub here also says yes to connecting. */
export const rememberPress = (search: string): void => {
  try {
    window.sessionStorage.setItem(getPressKey(search), '1');
  } catch {
    // Without storage they press Connect after signing in.
  }
};

export const takePress = (search: string): boolean => {
  try {
    const key = getPressKey(search);
    const hasPressed = !!window.sessionStorage.getItem(key);
    window.sessionStorage.removeItem(key);
    return hasPressed;
  } catch {
    return false;
  }
};

interface ConsentAnswer {
  url?: string;
  redirect_uri?: string;
  error?: string;
}

/** Returns where the app wants the person next. */
export const answerAgentstoreRequest = async (
  search: string,
  accept: boolean,
): Promise<string> => {
  const res = await fetch(`${apiUrl}/auth/oauth2/consent`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ accept, oauth_query: search.slice(1) }),
  });
  const answer: ConsentAnswer = await res.json().catch(() => ({}));
  const url = answer.url ?? answer.redirect_uri;

  if (!res.ok || !url) {
    throw new Error(answer.error ?? String(res.status));
  }

  return url;
};
