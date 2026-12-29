import React from 'react';
import { render, screen } from '@testing-library/react';
import { QueryClient } from '@tanstack/react-query';
import { TestBootProvider } from '@dailydotdev/shared/__tests__/helpers/boot';
import { mockMatchMedia } from '@dailydotdev/shared/__tests__/helpers/media';
import { PlusHeader } from './PlusHeader';

jest.mock('next/router', () => ({
  useRouter: () => ({ isReady: true, back: jest.fn(), replace: jest.fn() }),
}));

it.each([
  ['phone', /^$/],
  ['tablet', /^Back$/],
])('names the back button on a %s', (device, visibleText) => {
  mockMatchMedia(() => device === 'tablet');
  render(
    <TestBootProvider client={new QueryClient()}>
      <PlusHeader />
    </TestBootProvider>,
  );

  expect(screen.getByRole('button', { name: 'Back' })).toHaveTextContent(
    visibleText,
  );
});
