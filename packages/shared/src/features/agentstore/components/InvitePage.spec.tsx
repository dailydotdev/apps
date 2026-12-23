import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient } from '@tanstack/react-query';
import { TestBootProvider } from '../../../../__tests__/helpers/boot';
import loggedUser from '../../../../__tests__/fixture/loggedUser';
import { emailAgentstoreInvite } from '../graphql';
import { InvitePage } from './InvitePage';

jest.mock('../graphql', () => ({
  ...jest.requireActual('../graphql'),
  emailAgentstoreInvite: jest.fn(),
}));

const invite = {
  id: 'inv1',
  agent: {
    id: 'game-art',
    name: 'Game Art',
    promise: 'Make game art that all matches',
    about: 'Every picture comes out in one style.',
    image: 'https://media.daily.dev/cover.webp',
    color: null,
    current: { needs: [{ name: 'Python 3', cost: 'Free' }] },
  },
  sender: { name: 'Ido Shamun', image: '' },
};

const logEvent = jest.fn();

const renderPage = () =>
  render(
    <TestBootProvider
      client={new QueryClient()}
      auth={{ user: loggedUser, isAuthReady: true }}
      log={{ logEvent }}
    >
      <InvitePage invite={invite} />
    </TestBootProvider>,
  );

beforeEach(() => {
  jest.clearAllMocks();
  window.sessionStorage.clear();
  window.history.replaceState(null, '', '/agents/invite/inv1');
});

it('greets the friend and keeps their name out of the address and the events', async () => {
  window.history.replaceState(null, '', '/agents/invite/inv1#Dana');
  renderPage();

  expect(
    await screen.findByText('Dana, Ido picked this for you'),
  ).toBeInTheDocument();
  expect(window.location.hash).toEqual('');
  expect(screen.getByRole('link', { name: 'Open in Claude' })).toHaveAttribute(
    'href',
    expect.stringContaining(encodeURIComponent('/agents/invite/inv1#Dana')),
  );

  fireEvent.click(screen.getByText('I use another AI'));
  fireEvent.click(screen.getByText('Copy'));
  expect(logEvent).toHaveBeenCalledTimes(2);
  expect(JSON.stringify(logEvent.mock.calls)).not.toContain('Dana');
});

it('puts nothing but a name in the headline', async () => {
  window.history.replaceState(
    null,
    '',
    '/agents/invite/inv1#Pay%20at%20evil.com/x',
  );
  renderPage();

  await waitFor(() => expect(window.location.hash).toEqual(''));
  expect(screen.getByText('Ido picked this for you')).toBeInTheDocument();
});

it('sends the invite to the computer once', async () => {
  jest.mocked(emailAgentstoreInvite).mockResolvedValue({});
  renderPage();
  fireEvent.click(screen.getByText('Send it to my computer'));

  expect(
    await screen.findByText('Now open your email on your computer'),
  ).toBeInTheDocument();
  expect(emailAgentstoreInvite).toHaveBeenCalledTimes(1);
});
