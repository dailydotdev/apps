import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient } from '@tanstack/react-query';
import { TestBootProvider } from '../../../../__tests__/helpers/boot';
import { InvitePage } from './InvitePage';

const logEvent = jest.fn();

const renderPage = (hash = '') => {
  window.history.replaceState(null, '', `/agents/invite/inv1${hash}`);

  return render(
    <TestBootProvider
      client={new QueryClient()}
      auth={{ isAuthReady: true }}
      log={{ logEvent }}
    >
      <InvitePage id="inv1" sender={{ name: 'Sam Rivers' }} />
    </TestBootProvider>,
  );
};

beforeEach(() => {
  jest.clearAllMocks();
  window.sessionStorage.clear();
});

it('greets the friend and keeps their name to this page', async () => {
  renderPage('#Dana');

  expect(
    await screen.findByText('Dana, Sam invited you to Agentstore'),
  ).toBeInTheDocument();
  expect(window.location.hash).toEqual('');

  const start = screen.getByRole('link', { name: 'Start in ChatGPT' });
  expect(start).toHaveAttribute('href', expect.stringContaining('inv1'));
  expect(start).toHaveAttribute('href', expect.not.stringContaining('Dana'));

  fireEvent.click(start);
  expect(logEvent).toHaveBeenCalledTimes(2);
  expect(JSON.stringify(logEvent.mock.calls)).not.toContain('Dana');
});

it('puts nothing but a name in the headline', async () => {
  renderPage('#Pay%20at%20evil.com/x');

  await waitFor(() => expect(window.location.hash).toEqual(''));
  expect(screen.getByText('Sam invited you to Agentstore')).toBeInTheDocument();
});
