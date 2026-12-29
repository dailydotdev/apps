import {
  FUNNEL_SESSION_KEY,
  FUNNEL_SESSION_TTL_MS,
  clearFunnelSession,
  getOrCreateFunnelSession,
  saveFunnelSessionStep,
} from './funnelSession';
import { ONBOARDING_FUNNEL } from '../config/onboardingFunnel';

const funnel = ONBOARDING_FUNNEL;
const now = 1_800_000_000_000;

const start = (userKey: string | undefined, at = now) =>
  getOrCreateFunnelSession({ funnel, userKey, now: at });

describe('funnel session', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('starts a new session at the first step', () => {
    const session = start('anon');

    expect(session.id).toBeTruthy();
    expect(session.initialStepId).toBeNull();
  });

  it('resumes a recent session of the same user at its current step', () => {
    const first = start('anon');
    saveFunnelSessionStep(first.id, 'tags', now + 1000);

    expect(start('anon', now + 2000)).toEqual({
      id: first.id,
      initialStepId: 'tags',
    });
  });

  it('keeps the same session on a reload before any transition', () => {
    const first = start('anon');

    expect(start('anon', now + 1000)).toEqual({
      id: first.id,
      initialStepId: null,
    });
  });

  it('starts over once the session expires', () => {
    const first = start('anon');
    saveFunnelSessionStep(first.id, 'tags', now);

    const next = start('anon', now + FUNNEL_SESSION_TTL_MS);

    expect(next.id).not.toBe(first.id);
    expect(next.initialStepId).toBeNull();
  });

  it('counts each visit as activity', () => {
    const first = start('anon');
    start('anon', now + FUNNEL_SESSION_TTL_MS - 1);

    expect(start('anon', now + FUNNEL_SESSION_TTL_MS + 1).id).toBe(first.id);
  });

  it('starts a new session when the user changes, e.g. after signup', () => {
    const first = start('anon');
    saveFunnelSessionStep(first.id, 'tags', now);

    const next = start('user-1', now + 1000);

    expect(next.id).not.toBe(first.id);
    expect(next.initialStepId).toBeNull();
  });

  it('starts a new session for another funnel version', () => {
    const first = getOrCreateFunnelSession({
      funnel: { ...funnel, version: funnel.version + 1 },
      userKey: 'anon',
      now,
    });

    expect(start('anon', now + 1000).id).not.toBe(first.id);
  });

  it('starts a new session when the saved step no longer exists', () => {
    const first = start('anon');
    saveFunnelSessionStep(first.id, 'removed-step', now);

    expect(start('anon', now + 1000).id).not.toBe(first.id);
  });

  it('does not resume without a user', () => {
    const first = start(undefined);

    expect(start(undefined, now + 1000).id).not.toBe(first.id);
  });

  it('starts fresh after the funnel completes', () => {
    const first = start('anon');
    saveFunnelSessionStep(first.id, 'tags', now);
    clearFunnelSession();

    expect(localStorage.getItem(FUNNEL_SESSION_KEY)).toBeNull();
    expect(start('anon', now + 1000).id).not.toBe(first.id);
  });

  it('ignores step updates for a session that is no longer stored', () => {
    const first = start('anon');
    const second = start('user-1', now + 1000);
    saveFunnelSessionStep(first.id, 'tags', now + 2000);

    expect(start('user-1', now + 3000)).toEqual({
      id: second.id,
      initialStepId: null,
    });
  });

  it('works without storage', () => {
    jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });

    expect(start('anon').initialStepId).toBeNull();
    expect(() => saveFunnelSessionStep('id', 'tags')).not.toThrow();
    expect(() => clearFunnelSession()).not.toThrow();

    jest.restoreAllMocks();
  });

  it('resumes at the step in the URL once the session expires', () => {
    const first = start('user');
    saveFunnelSessionStep(first.id, 'tags', now);

    const next = getOrCreateFunnelSession({
      funnel,
      userKey: 'user',
      urlStepId: 'reading_reminder',
      now: now + FUNNEL_SESSION_TTL_MS,
    });

    expect(next.id).not.toBe(first.id);
    expect(next.initialStepId).toBe('reading_reminder');
  });

  it('ignores a URL step the funnel does not have', () => {
    const first = start('user');
    saveFunnelSessionStep(first.id, 'tags', now);

    expect(
      getOrCreateFunnelSession({
        funnel,
        userKey: 'user',
        urlStepId: 'missing',
        now: now + 1000,
      }).initialStepId,
    ).toBe('tags');
  });
});
