import React from 'react';
import { render, screen } from '@testing-library/react';
import { FunnelEditTags } from './FunnelEditTags';
import type { FunnelStepEditTags } from '../types/funnel';
import { FunnelStepType } from '../types/funnel';
import { FunnelProgressContext } from '../shared/FunnelStepDots';
import { REQUIRED_TAGS_THRESHOLD } from '../../../components/onboarding/common';
import useFeedSettings from '../../../hooks/useFeedSettings';

jest.mock('../../../components/onboarding', () => ({
  EditTag: () => <div />,
}));
jest.mock('../../../hooks/useFeedSettings');
jest.mock('../../../contexts/AuthContext', () => ({
  useAuthContext: () => ({ user: { id: 'u1' } }),
}));

const renderStep = (tagsCount: number) => {
  (useFeedSettings as jest.Mock).mockReturnValue({
    feedSettings: {
      includeTags: Array.from({ length: tagsCount }, (_, i) => `tag-${i}`),
    },
  });

  const step = {
    id: 'tags',
    type: FunnelStepType.EditTags,
    isActive: true,
    parameters: {
      headline: '',
      cta: '',
      minimumRequirement: REQUIRED_TAGS_THRESHOLD,
    },
    transitions: [],
    onTransition: jest.fn(),
  } as unknown as FunnelStepEditTags;

  return render(
    <FunnelProgressContext.Provider
      value={{
        chapters: [{ steps: 1 }],
        position: { chapter: 0, step: 0 },
        isOnboarding: true,
      }}
    >
      <FunnelEditTags {...step} />
    </FunnelProgressContext.Provider>,
  );
};

describe('FunnelEditTags', () => {
  it('says how many more tags the disabled CTA is waiting for', () => {
    renderStep(REQUIRED_TAGS_THRESHOLD - 2);

    expect(
      screen.getByRole('button', { name: 'Pick 2 more tags' }),
    ).toBeDisabled();
  });

  it('continues once the minimum is picked', () => {
    renderStep(REQUIRED_TAGS_THRESHOLD);

    expect(screen.getByRole('button', { name: 'Continue' })).toBeEnabled();
  });
});
