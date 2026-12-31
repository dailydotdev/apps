import React from 'react';
import { render, screen } from '@testing-library/react';
import { QueryClient } from '@tanstack/react-query';
import loggedUser from '../../../../__tests__/fixture/loggedUser';
import { TestBootProvider } from '../../../../__tests__/helpers/boot';
import { mockGraphQL } from '../../../../__tests__/helpers/graphql';
import type { AgentstoreSubmission } from '../graphql';
import { AGENTSTORE_SUBMISSIONS_QUERY } from '../graphql';
import { SubmissionPage } from './SubmissionPage';

const submission: AgentstoreSubmission = {
  id: 'qa',
  name: 'QA',
  image: '/qa.webp',
  status: 'needs_changes',
  isLive: false,
  title: 'QA needs some changes before it can go live',
  note: 'Ask before sending',
  text: 'Go back to the chat where you made it.',
  history: [{ status: 'needs_changes', createdAt: '2026-01-02T00:00:00Z' }],
};

const renderPage = (changes: Partial<AgentstoreSubmission> = {}) => {
  mockGraphQL({
    request: { query: AGENTSTORE_SUBMISSIONS_QUERY },
    result: {
      data: { agentstoreSubmissions: [{ ...submission, ...changes }] },
    },
  });

  return render(
    <TestBootProvider
      client={new QueryClient()}
      auth={{ isAuthReady: true, user: loggedUser }}
    >
      <SubmissionPage id="qa" />
    </TestBootProvider>,
  );
};

it('shows what the reviewer wrote', async () => {
  renderPage();

  expect(
    await screen.findByRole('heading', { name: submission.title }),
  ).toBeInTheDocument();
  expect(screen.getByText('Ask before sending')).toBeInTheDocument();
  expect(
    screen.queryByRole('link', { name: 'Open its page' }),
  ).not.toBeInTheDocument();
});

it('leads to the page of an Agent that is live, also while its update waits', async () => {
  renderPage({ status: 'review', isLive: true, note: null });

  expect(
    await screen.findByRole('link', { name: 'Open its page' }),
  ).toHaveAttribute('href', '/agents/qa');
});

it("says when the Agent isn't in this account", async () => {
  renderPage({ id: 'other' });

  expect(
    await screen.findByText("We can't find this Agent in your account"),
  ).toBeInTheDocument();
  expect(
    screen.getByRole('link', { name: 'All the Agents you made' }),
  ).toHaveAttribute('href', '/agents/submissions');
});
