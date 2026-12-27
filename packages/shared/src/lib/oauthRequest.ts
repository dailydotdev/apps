import { apiUrl } from './config';

const SIGNED_QUERY_PARAMS = ['sig', 'exp', 'ba_iat', 'ba_pl', 'ba_param'];
export const LOGIN_PROMPT = 'login';
export const MAX_AGE_PARAM = 'max_age';

export const getOAuthPrompts = (params: URLSearchParams): string[] =>
  params.get('prompt')?.split(' ').filter(Boolean) ?? [];

/** Starts the app's request again, now that the person is signed in. */
export const getAuthorizeUrl = (search: string): string => {
  const params = new URLSearchParams(search);
  SIGNED_QUERY_PARAMS.forEach((param) => params.delete(param));
  params.delete(MAX_AGE_PARAM);

  const prompt = getOAuthPrompts(params)
    .filter((value) => value !== LOGIN_PROMPT)
    .join(' ');
  if (prompt) {
    params.set('prompt', prompt);
  } else {
    params.delete('prompt');
  }

  return `${apiUrl}/auth/oauth2/authorize?${params}`;
};
