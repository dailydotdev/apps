import type { NextRequest } from 'next/server';
import { after, NextResponse } from 'next/server';
import {
  LAYOUT_VARIANT_COOKIE,
  LAYOUT_VARIANT_ROUTE_PREFIX,
} from '@dailydotdev/shared/src/lib/layoutVariant';
import { acceptsMarkdown } from './lib/contentNegotiation';
import {
  AGENT_INVITE_MARKDOWN_PATH,
  AGENT_INVITE_PREFIX,
  MARKDOWN_ROUTES,
  POST_MARKDOWN_PATH,
} from './lib/markdownRoutes';
import { RESERVED_POST_SLUGS, isPostPermalinkPath } from './lib/postRoutes';
import {
  getAgentSignupRequiredBody,
  hasValidAgentMarkdownToken,
  evaluateAgentSignupWall,
  trackAgentSignupWallAllocation,
} from './lib/agentMarkdownAccess';

const POSTS_PREFIX = '/posts/';
const MARKDOWN_PAGE_PATHS = Object.keys(MARKDOWN_ROUTES).map(
  (path) => `${path}.md`,
);
const TRACKING_ID_ALPHABET =
  '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
const TRACKING_ID_LENGTH = 21;

const generateTrackingId = (): string => {
  const bytes = crypto.getRandomValues(new Uint8Array(TRACKING_ID_LENGTH));
  return Array.from(
    bytes,
    (byte) => TRACKING_ID_ALPHABET[byte % TRACKING_ID_ALPHABET.length],
  ).join('');
};

// Only the requests the proxy acts on: the post page when it asks for markdown
// (the Accept header or the `.md` suffix) or for the laptop mirror (the layout
// cookie), and the markdown routes. Every other post request skips the proxy
// invocation. Next reads the matcher statically, so the `.md` pages are spelled
// out: keep them in sync with MARKDOWN_ROUTES.
export const config = {
  matcher: [
    {
      source: '/posts/:path*',
      has: [{ type: 'header', key: 'accept', value: '.*text/(x-)?markdown.*' }],
    },
    {
      source: '/posts/:path*',
      has: [{ type: 'cookie', key: 'dl_v', value: 'v2' }],
      missing: [{ type: 'header', key: 'x-nextjs-data' }],
    },
    {
      source: '/agents/invite/:id',
      has: [{ type: 'header', key: 'accept', value: '.*text/(x-)?markdown.*' }],
    },
    {
      source: '/agents/invite/:id',
      has: [
        {
          type: 'header',
          key: 'user-agent',
          value: '.*(curl|[Cc]odex|ChatGPT-User).*',
        },
      ],
    },
    '/posts/:id.md',
    '/api/md/:path*',
    '/sources.md',
    '/tags.md',
    '/squads/discover.md',
  ],
};

const getMarkdownResponse = (req: NextRequest): NextResponse => {
  const { pathname } = req.nextUrl;

  if (!pathname.startsWith(POSTS_PREFIX)) {
    return NextResponse.next();
  }

  const id = pathname.slice(POSTS_PREFIX.length);

  // `.md` URLs are handled by the beforeFiles rewrite, which runs after
  // proxy. Rewriting here too would pass the id along with its suffix.
  if (
    !id ||
    id.endsWith('.md') ||
    RESERVED_POST_SLUGS.includes(id) ||
    !acceptsMarkdown(req.headers.get('accept'))
  ) {
    return NextResponse.next();
  }

  const url = req.nextUrl.clone();
  url.pathname = `${POST_MARKDOWN_PATH}/${id}`;

  return NextResponse.rewrite(url);
};

const handleMarkdownRequest = async (
  req: NextRequest,
): Promise<NextResponse> => {
  const deviceId = req.cookies.get('da2')?.value ?? generateTrackingId();
  const wall = await evaluateAgentSignupWall(deviceId);
  const { allocation } = wall;
  if (allocation) {
    after(async () => {
      await trackAgentSignupWallAllocation(deviceId, allocation);
    });
  }
  if (!wall.enabled) {
    return getMarkdownResponse(req);
  }

  const hasToken = await hasValidAgentMarkdownToken(
    req.headers.get('authorization'),
  );
  if (hasToken) {
    return getMarkdownResponse(req);
  }

  return new NextResponse(getAgentSignupRequiredBody(), {
    status: 401,
    headers: {
      'cache-control': 'private, no-store',
      'content-type': 'text/markdown; charset=utf-8',
    },
  });
};

// A friend's coding agent opens the invite they were sent, and gets what to do
// instead of a page with buttons. It has no account yet, so no signup wall.
// Codex reads pages with curl, which doesn't ask for markdown.
const AI_READER_REGEX = /curl|codex|chatgpt-user/i;

export const getAgentInviteResponse = (
  req: NextRequest,
): NextResponse | undefined => {
  const { pathname } = req.nextUrl;
  const id = pathname.startsWith(AGENT_INVITE_PREFIX)
    ? pathname.slice(AGENT_INVITE_PREFIX.length)
    : '';

  if (
    !id ||
    id === 'email' ||
    id.endsWith('.md') ||
    !(
      acceptsMarkdown(req.headers.get('accept')) ||
      AI_READER_REGEX.test(req.headers.get('user-agent') ?? '')
    )
  ) {
    return undefined;
  }

  const url = req.nextUrl.clone();
  url.pathname = `${AGENT_INVITE_MARKDOWN_PATH}/${id}`;

  return NextResponse.rewrite(url);
};

const isMarkdownRequest = (req: NextRequest): boolean => {
  const { pathname } = req.nextUrl;

  if (
    pathname.startsWith('/api/md/') ||
    MARKDOWN_PAGE_PATHS.includes(pathname)
  ) {
    return true;
  }

  if (!pathname.startsWith(POSTS_PREFIX)) {
    return false;
  }

  const id = pathname.slice(POSTS_PREFIX.length);

  return (
    !!id &&
    !id.includes('/') &&
    (id.endsWith('.md') || acceptsMarkdown(req.headers.get('accept')))
  );
};

// Pages are cached per path, so the shell has to be part of the path: the
// mirror renders the laptop chrome (rail + floating card) in the initial HTML
// for sessions the cookie records as laptop sessions, signed in or not, and
// the rewrite keeps the visible URL.
// Only the post page is mirrored — every mirrored route doubles its cache
// entries and its renders.
export const getLayoutVariantResponse = (
  req: NextRequest,
): NextResponse | undefined => {
  const { pathname } = req.nextUrl;

  // Next normalises `/_next/data/<buildId>/posts/x.json` down to the page
  // path, so a soft navigation reaches here looking exactly like a document
  // request. Rewriting it answers with the mirror's route, which moves the
  // client onto a route it never asked for; the shell is already resolved by
  // then, so only the initial document needs the mirror.
  if (
    req.headers.has('x-nextjs-data') ||
    req.cookies.get(LAYOUT_VARIANT_COOKIE)?.value !== 'v2' ||
    !isPostPermalinkPath(pathname)
  ) {
    return undefined;
  }

  const url = req.nextUrl.clone();
  url.pathname = `${LAYOUT_VARIANT_ROUTE_PREFIX}${pathname}`;

  // Names the shell the response was built with, so the mirror can be told
  // apart from the plain page in logs and when debugging a cached page.
  return NextResponse.rewrite(url, {
    headers: { 'x-layout-variant': 'v2' },
  });
};

export async function proxy(req: NextRequest): Promise<NextResponse> {
  const invite = getAgentInviteResponse(req);
  if (invite) {
    return invite;
  }

  if (isMarkdownRequest(req)) {
    return handleMarkdownRequest(req);
  }

  return getLayoutVariantResponse(req) ?? NextResponse.next();
}
