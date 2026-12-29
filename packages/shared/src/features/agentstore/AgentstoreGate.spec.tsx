import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient } from '@tanstack/react-query';
import type { NextRouter } from 'next/router';
import { useRouter } from 'next/router';
import { TestBootProvider } from '../../../__tests__/helpers/boot';
import loggedUser from '../../../__tests__/fixture/loggedUser';
import { useConditionalFeature } from '../../hooks/useConditionalFeature';
import { AgentstoreGate } from './AgentstoreGate';

jest.mock('../../hooks/useConditionalFeature', () => ({
  useConditionalFeature: jest.fn(),
}));

const replace = jest.fn();

const renderGate = (flag: { value: boolean; isLoading: boolean }) => {
  jest.mocked(useConditionalFeature).mockReturnValue(flag);
  jest
    .mocked(useRouter)
    .mockReturnValue({ replace, query: {} } as unknown as NextRouter);

  return render(
    <TestBootProvider
      client={new QueryClient()}
      auth={{ user: loggedUser, isLoggedIn: true }}
    >
      <AgentstoreGate>
        <p>Agentstore</p>
      </AgentstoreGate>
    </TestBootProvider>,
  );
};

beforeEach(() => {
  replace.mockClear();
});

describe('AgentstoreGate', () => {
  it('sends people without the flag away and shows them nothing', async () => {
    renderGate({ value: false, isLoading: false });

    await waitFor(() =>
      expect(replace).toHaveBeenCalledWith('/highlights/vibes'),
    );
    expect(screen.queryByText('Agentstore')).not.toBeInTheDocument();
  });

  it('shows nothing and stays put until the flag is known', () => {
    renderGate({ value: false, isLoading: true });

    expect(replace).not.toHaveBeenCalled();
    expect(screen.queryByText('Agentstore')).not.toBeInTheDocument();
  });

  it('opens for people with the flag', () => {
    renderGate({ value: true, isLoading: false });

    expect(screen.getByText('Agentstore')).toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });
});
