import type { ReactElement } from 'react';
import React from 'react';
import { act, fireEvent, render } from '@testing-library/react';
import { QueryClient } from '@tanstack/react-query';
import type { Metric } from 'web-vitals';
import { TestBootProvider } from '../../__tests__/helpers/boot';
import { LogContextProvider } from '../contexts/LogContext';
import { BootApp } from '../lib/boot';
import { useWebVitals } from './useWebVitals';

// jsdom measures nothing, so this only keeps how the library reports LCP when
// nobody clicks: once the page is hidden, from a listener on the window.
jest.mock('web-vitals', () => ({
  onCLS: jest.fn(),
  onFCP: jest.fn(),
  onFID: jest.fn(),
  onINP: jest.fn(),
  onLCP: (report: (metric: Partial<Metric>) => void) =>
    window.addEventListener(
      'visibilitychange',
      () => report({ name: 'LCP', value: 1200 }),
      true,
    ),
  onTTFB: jest.fn(),
}));

const App = (): ReactElement => {
  useWebVitals();

  return <></>;
};

it('sends a metric that is reported when the page is hidden', async () => {
  jest.spyOn(Math, 'random').mockReturnValue(0);
  const send = jest.fn();

  render(
    <TestBootProvider client={new QueryClient()}>
      <LogContextProvider
        app={BootApp.Test}
        getPage={() => '/'}
        deviceId="1"
        backgroundMethod={send}
      >
        <App />
      </LogContextProvider>
    </TestBootProvider>,
  );
  // Lets a library that loads late start listening too
  await act(() => new Promise((resolve) => setTimeout(resolve)));
  jest.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
  fireEvent(document, new Event('visibilitychange'));

  expect(send).toHaveBeenCalledTimes(1);
  expect(JSON.parse(send.mock.calls[0][0].args.body).events).toEqual([
    expect.objectContaining({ event_name: 'LCP' }),
  ]);
});
