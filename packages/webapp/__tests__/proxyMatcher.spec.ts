/**
 * @jest-environment node
 */
import { unstable_doesMiddlewareMatch } from 'next/experimental/testing/server';
import { config } from '../proxy';
import { MARKDOWN_ROUTES } from '../lib/markdownRoutes';

jest.mock('../lib/agentMarkdownAccess', () => ({
  evaluateAgentSignupWall: jest.fn(),
  getAgentSignupRequiredBody: jest.fn(),
  hasValidAgentMarkdownToken: jest.fn(),
  trackAgentSignupWallAllocation: jest.fn(),
}));

const runsOn = (
  url: string,
  {
    headers,
    cookies,
  }: {
    headers?: Record<string, string>;
    cookies?: Record<string, string>;
  } = {},
): boolean => unstable_doesMiddlewareMatch({ config, url, headers, cookies });

describe('proxy matcher', () => {
  it('runs on the post page when it asks for markdown', () => {
    expect(
      runsOn('/posts/abc123', { headers: { accept: 'text/markdown' } }),
    ).toBe(true);
    expect(
      runsOn('/posts/abc123', {
        headers: { accept: 'text/html;q=0.9, text/x-markdown' },
      }),
    ).toBe(true);
    expect(runsOn('/posts/abc123.md')).toBe(true);
    expect(runsOn('/api/md/posts/abc123')).toBe(true);
  });

  it('runs on the post page document for the laptop mirror', () => {
    expect(runsOn('/posts/abc123', { cookies: { dl_v: 'v2' } })).toBe(true);
    expect(
      runsOn('/posts/abc123', {
        cookies: { dl_v: 'v2' },
        headers: { 'x-nextjs-data': '1' },
      }),
    ).toBe(false);
  });

  it('skips the plain post page', () => {
    expect(runsOn('/posts/abc123')).toBe(false);
    expect(
      runsOn('/posts/abc123', {
        headers: { accept: 'text/html,application/xhtml+xml,*/*;q=0.8' },
      }),
    ).toBe(false);
    expect(runsOn('/posts/abc123', { cookies: { dl_v: 'v1' } })).toBe(false);
  });

  // The matcher spells these out, so a new markdown route that is missing
  // from it would skip the agent signup wall.
  it('runs on every markdown page', () => {
    Object.keys(MARKDOWN_ROUTES).forEach((path) => {
      expect(runsOn(`${path}.md`)).toBe(true);
    });
  });

  it('runs on an invite only when a coding agent opens it', () => {
    expect(
      runsOn('/agents/invite/abc', {
        headers: { accept: 'text/markdown, text/html, */*' },
      }),
    ).toBe(true);
    expect(
      runsOn('/agents/invite/abc', { headers: { 'user-agent': 'curl/8.7.1' } }),
    ).toBe(true);
    expect(
      runsOn('/agents/invite/abc', {
        headers: { accept: 'text/html', 'user-agent': 'WhatsApp/2.24' },
      }),
    ).toBe(false);
  });

  it('skips every other page', () => {
    expect(runsOn('/')).toBe(false);
    expect(runsOn('/squads/discover')).toBe(false);
    expect(runsOn('/sources/graalvm-blog')).toBe(false);
    expect(runsOn('/tags')).toBe(false);
  });
});
