import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { FunnelAcquisition, getStoredChannel } from './FunnelAcquisition';
import type { FunnelStepAcquisition } from '../types/funnel';
import { FunnelStepTransitionType, FunnelStepType } from '../types/funnel';
import { useAuthContext } from '../../../contexts/AuthContext';
import { useLogContext } from '../../../contexts/LogContext';
import { FunnelProgressContext } from '../shared/FunnelStepDots';
import {
  ACQUISITION_CHANNEL_MAX_LENGTH,
  AcquisitionChannel,
  updateUserAcquisition,
} from '../../../graphql/users';

jest.mock('../../../contexts/AuthContext');
jest.mock('../../../contexts/LogContext');
jest.mock('../../../graphql/users', () => ({
  ...jest.requireActual('../../../graphql/users'),
  updateUserAcquisition: jest.fn(),
}));

const onTransition = jest.fn();
const onRegisterStepToSkip = jest.fn();

const renderStep = (
  parameters: Partial<FunnelStepAcquisition['parameters']> = {},
  user: Record<string, unknown> = {},
  isOnboarding = false,
) => {
  (useAuthContext as jest.Mock).mockReturnValue({
    user: { id: 'u1', ...user },
    updateUser: jest.fn(),
  });
  (useLogContext as jest.Mock).mockReturnValue({ logEvent: jest.fn() });

  const step = {
    id: 'acquisition',
    type: FunnelStepType.Acquisition,
    isActive: true,
    parameters,
    transitions: [],
    onTransition,
    onRegisterStepToSkip,
  } as unknown as FunnelStepAcquisition;

  return render(
    <QueryClientProvider client={new QueryClient()}>
      <FunnelProgressContext.Provider
        value={{
          chapters: [{ steps: 1 }],
          position: { chapter: 0, step: 0 },
          isOnboarding,
        }}
      >
        <FunnelAcquisition {...step} />
      </FunnelProgressContext.Provider>
    </QueryClientProvider>,
  );
};

const optionLabels = () =>
  screen.getAllByRole('checkbox').map((option) => option.textContent);

const pick = (label: string) =>
  fireEvent.click(screen.getByRole('checkbox', { name: label }));

describe('getStoredChannel', () => {
  it('should keep the key alone unless Other has detail', () => {
    expect(getStoredChannel(AcquisitionChannel.Reddit, 'ignored')).toBe(
      'reddit',
    );
    expect(getStoredChannel(AcquisitionChannel.SearchEngine, 'ignored')).toBe(
      'search_engine',
    );
    expect(getStoredChannel(AcquisitionChannel.Other, '')).toBe('other');
    expect(getStoredChannel(AcquisitionChannel.Other, ' dev  news ')).toBe(
      'other:dev news',
    );
  });

  it('should keep up to 100 characters of the answer', () => {
    const stored = getStoredChannel(AcquisitionChannel.Other, 'x'.repeat(150));

    expect(stored).toBe(`other:${'x'.repeat(100)}`);
  });

  it('should never go over the API limit', () => {
    Object.values(AcquisitionChannel).forEach((channel) => {
      expect(
        getStoredChannel(channel, 'x'.repeat(150)).length,
      ).toBeLessThanOrEqual(ACQUISITION_CHANNEL_MAX_LENGTH);
    });
  });
});

describe('FunnelAcquisition', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should keep the catch-alls last whatever order they come in', () => {
    renderStep({
      shuffle: false,
      options: [
        AcquisitionChannel.Other,
        AcquisitionChannel.DontRemember,
        AcquisitionChannel.Reddit,
        AcquisitionChannel.SearchEngine,
      ],
    });

    expect(optionLabels()).toEqual([
      'Reddit',
      'Search engine',
      "I don't remember",
      'Other',
    ]);
  });

  it('should keep the catch-alls last when the list is shuffled', () => {
    renderStep({ shuffle: true });

    expect(optionLabels().slice(-2)).toEqual(["I don't remember", 'Other']);
  });

  it('should only offer I do not remember when the config lists it', () => {
    renderStep({
      shuffle: false,
      options: [AcquisitionChannel.Reddit, AcquisitionChannel.Other],
    });

    expect(optionLabels()).toEqual(['Reddit', 'Other']);
  });

  it('should save I do not remember as its own channel', async () => {
    (updateUserAcquisition as jest.Mock).mockResolvedValue(undefined);
    renderStep({ shuffle: false });

    fireEvent.click(screen.getByRole('checkbox', { name: "I don't remember" }));
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));

    await waitFor(() =>
      expect(updateUserAcquisition).toHaveBeenCalledWith(
        AcquisitionChannel.DontRemember,
      ),
    );
  });

  it('should turn Other into a text box and save the answer on the profile', async () => {
    (updateUserAcquisition as jest.Mock).mockResolvedValue(undefined);
    renderStep({ shuffle: false });

    fireEvent.click(screen.getByRole('checkbox', { name: 'Other' }));

    expect(
      screen.queryByRole('checkbox', { name: 'Other' }),
    ).not.toBeInTheDocument();
    const field = screen.getByRole('textbox', {
      name: 'Where did you hear about us?',
    });
    expect(field).toHaveFocus();
    expect(field).toHaveAttribute('maxLength', '100');

    fireEvent.change(field, { target: { value: '  A meetup   in Berlin ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));

    await waitFor(() =>
      expect(onTransition).toHaveBeenCalledWith({
        type: FunnelStepTransitionType.Complete,
        details: { acquisitionChannel: AcquisitionChannel.Other },
      }),
    );
    expect(updateUserAcquisition).toHaveBeenCalledWith(
      'other:A meetup in Berlin',
    );
  });

  it('should save plain other when the text box is left empty', async () => {
    (updateUserAcquisition as jest.Mock).mockResolvedValue(undefined);
    renderStep({ shuffle: false });

    fireEvent.click(screen.getByRole('checkbox', { name: 'Other' }));
    fireEvent.change(screen.getByRole('textbox'), { target: { value: '   ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));

    await waitFor(() =>
      expect(updateUserAcquisition).toHaveBeenCalledWith(
        AcquisitionChannel.Other,
      ),
    );
  });

  it('should bring Other back when another channel is picked', () => {
    renderStep({ shuffle: false });

    fireEvent.click(screen.getByRole('checkbox', { name: 'Other' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Reddit' }));

    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'Other' })).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'Reddit' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
  });

  it("should not let the list's Skip complete the step a second time", async () => {
    let resolveSave: () => void = () => undefined;
    (updateUserAcquisition as jest.Mock).mockReturnValue(
      new Promise<void>((resolve) => {
        resolveSave = resolve;
      }),
    );
    renderStep({ shuffle: false, skip: 'Skip' });

    pick('Reddit');
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    fireEvent.click(screen.getByRole('button', { name: 'Skip' }));
    resolveSave();

    await waitFor(() => expect(onTransition).toHaveBeenCalled());
    expect(onTransition).toHaveBeenCalledTimes(1);
  });

  it('should leave text typed into Other behind when another channel is picked', async () => {
    (updateUserAcquisition as jest.Mock).mockResolvedValue(undefined);
    renderStep({ shuffle: false });

    pick('Other');
    fireEvent.change(screen.getByRole('textbox'), {
      target: { value: "my friend's blog" },
    });
    pick('Search engine');
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));

    await waitFor(() =>
      expect(updateUserAcquisition).toHaveBeenCalledWith(
        AcquisitionChannel.SearchEngine,
      ),
    );
  });

  it.each([
    ['in the onboarding funnel', true],
    ['in the paid funnel', false],
  ])('should finish at the list %s', async (_, isOnboarding) => {
    (updateUserAcquisition as jest.Mock).mockResolvedValue(undefined);
    renderStep({ shuffle: false }, {}, isOnboarding);

    pick('Search engine');
    fireEvent.click(
      screen.getByRole('button', {
        name: isOnboarding ? 'Continue' : 'Next',
      }),
    );

    await waitFor(() => expect(onTransition).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(updateUserAcquisition).toHaveBeenCalledTimes(1);
  });

  it('should move on with the answer even when saving it fails', async () => {
    (updateUserAcquisition as jest.Mock).mockRejectedValue(new Error('down'));
    renderStep({ shuffle: false });

    fireEvent.click(screen.getByRole('checkbox', { name: 'Reddit' }));
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));

    await waitFor(() =>
      expect(onTransition).toHaveBeenCalledWith({
        type: FunnelStepTransitionType.Complete,
        details: { acquisitionChannel: AcquisitionChannel.Reddit },
      }),
    );
  });

  it('should skip itself when the channel is already on file', () => {
    renderStep({}, { acquisitionChannel: AcquisitionChannel.Friend });

    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    expect(onRegisterStepToSkip).toHaveBeenCalledWith(
      FunnelStepType.Acquisition,
      true,
    );
  });

  it('should show the saved answer when the user comes back to it', () => {
    const { rerender } = renderStep({ shuffle: false });
    const step = {
      id: 'acquisition',
      type: FunnelStepType.Acquisition,
      parameters: { shuffle: false },
      transitions: [],
      onTransition,
      onRegisterStepToSkip,
    } as unknown as FunnelStepAcquisition;
    const tree = (isActive: boolean) => (
      <QueryClientProvider client={new QueryClient()}>
        <FunnelProgressContext.Provider
          value={{
            chapters: [{ steps: 1 }],
            position: { chapter: 0, step: 0 },
            isOnboarding: false,
          }}
        >
          <FunnelAcquisition {...step} isActive={isActive} />
        </FunnelProgressContext.Provider>
      </QueryClientProvider>
    );
    rerender(tree(false));

    (useAuthContext as jest.Mock).mockReturnValue({
      user: { id: 'u1', acquisitionChannel: 'other:A podcast' },
      updateUser: jest.fn(),
    });
    rerender(tree(true));

    expect(screen.getByRole('textbox')).toHaveValue('A podcast');
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));

    expect(updateUserAcquisition).not.toHaveBeenCalled();
    expect(onTransition).toHaveBeenCalledWith({
      type: FunnelStepTransitionType.Complete,
      details: { acquisitionChannel: AcquisitionChannel.Other },
    });
  });
});
