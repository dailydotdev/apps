export const postIdParam = 'slackPostId';
export const picksIdParam = 'slackPicksId';

/** The query string, when this page load is a share coming back from Slack. */
export const getSlackShareReturnSearch = (): string | undefined => {
  if (typeof window === 'undefined') {
    return undefined;
  }

  const { search } = window.location;
  const params = new URLSearchParams(search);

  return params.has(postIdParam) || params.has(picksIdParam)
    ? search
    : undefined;
};
