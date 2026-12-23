/**
 * Shared route mappings for markdown versions of pages.
 *
 * These routes are used in next.config.ts rewrites to map .md URLs
 * (e.g., /sources.md → /api/md/sources), giving agents that cannot set an
 * Accept header an explicit markdown URL. Header-based negotiation for post
 * pages lives in proxy.ts.
 */

export const MARKDOWN_ROUTES: Record<string, string> = {
  '/sources': '/api/md/sources',
  '/tags': '/api/md/tags',
  '/squads/discover': '/api/md/squads',
} as const;

export const POST_MARKDOWN_PATH = '/api/md/posts';

export const AGENT_INVITE_PREFIX = '/agents/invite/';
export const AGENT_INVITE_MARKDOWN_PATH = '/api/md/agent-invite';

/**
 * Get the .md URL rewrite source patterns for next.config.ts
 */
export const getMarkdownRewrites = (): Array<{
  source: string;
  destination: string;
}> => [
  ...Object.entries(MARKDOWN_ROUTES).map(([path, destination]) => ({
    source: `${path}.md`,
    destination,
  })),
  {
    source: '/posts/:id.md',
    destination: `${POST_MARKDOWN_PATH}/:id`,
  },
  // Not in MARKDOWN_ROUTES on purpose: the proxy puts the agent signup wall on
  // those, and these are the pages an agent reads to get an account.
  {
    source: '/agents/onboarding.md',
    destination: '/api/md/agents-onboarding',
  },
  {
    source: '/agents/company.md',
    destination: '/api/md/agents-company',
  },
  {
    source: '/agents/invite/:id.md',
    destination: `${AGENT_INVITE_MARKDOWN_PATH}/:id`,
  },
];
