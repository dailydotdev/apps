import { v4 as uuidv4 } from 'uuid';
import type { FunnelJSON, FunnelStep } from '../types/funnel';

export const FUNNEL_SESSION_KEY = 'onboarding_funnel_session';
// Matches the funnel session cookie the API used to set on every boot.
export const FUNNEL_SESSION_TTL_MS = 30 * 60 * 1000;

interface StoredFunnelSession {
  id: string;
  userKey: string;
  funnelId: string;
  funnelVersion: number;
  currentStep: FunnelStep['id'] | null;
  updatedAt: number;
}

export interface FunnelSession {
  id: string;
  // Where a resumed session picks up; null starts at the first step.
  initialStepId: FunnelStep['id'] | null;
}

const readSession = (): StoredFunnelSession | null => {
  try {
    const value = globalThis.localStorage?.getItem(FUNNEL_SESSION_KEY);

    return value ? (JSON.parse(value) as StoredFunnelSession) : null;
  } catch {
    return null;
  }
};

const writeSession = (session: StoredFunnelSession): void => {
  try {
    globalThis.localStorage?.setItem(
      FUNNEL_SESSION_KEY,
      JSON.stringify(session),
    );
  } catch {
    // Without storage every page load is a new session.
  }
};

export const clearFunnelSession = (): void => {
  try {
    globalThis.localStorage?.removeItem(FUNNEL_SESSION_KEY);
  } catch {
    // Nothing stored to clear.
  }
};

const hasStep = (funnel: FunnelJSON, stepId: FunnelStep['id']): boolean =>
  funnel.chapters.some(({ steps }) => steps.some(({ id }) => id === stepId));

/**
 * Picks up the visitor's funnel session if it is recent, belongs to the same
 * user and funnel version, and otherwise starts a new one. A signup changes
 * the user, so it starts a new session, as the server-side sessions did.
 * A step from the URL wins over the stored one: it is the step the visitor
 * last saw, after going back or once the session expired too.
 */
export const getOrCreateFunnelSession = ({
  funnel,
  userKey,
  urlStepId,
  now = Date.now(),
}: {
  funnel: FunnelJSON;
  userKey: string | undefined;
  urlStepId?: FunnelStep['id'] | null;
  now?: number;
}): FunnelSession => {
  const stored = readSession();
  const canResume =
    !!userKey &&
    !!stored &&
    stored.userKey === userKey &&
    stored.funnelId === funnel.id &&
    stored.funnelVersion === funnel.version &&
    now - stored.updatedAt < FUNNEL_SESSION_TTL_MS &&
    (!stored.currentStep || hasStep(funnel, stored.currentStep));

  const session: StoredFunnelSession = canResume
    ? { ...stored, updatedAt: now }
    : {
        id: uuidv4(),
        userKey: userKey ?? '',
        funnelId: funnel.id,
        funnelVersion: funnel.version,
        currentStep: null,
        updatedAt: now,
      };

  writeSession(session);

  const urlStep = urlStepId && hasStep(funnel, urlStepId) ? urlStepId : null;

  return { id: session.id, initialStepId: urlStep ?? session.currentStep };
};

export const saveFunnelSessionStep = (
  sessionId: string,
  stepId: FunnelStep['id'],
  now = Date.now(),
): void => {
  const stored = readSession();

  if (stored?.id !== sessionId) {
    return;
  }

  writeSession({ ...stored, currentStep: stepId, updatedAt: now });
};
