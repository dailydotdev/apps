import type { ReactElement } from 'react';
import React from 'react';
import { act, render, screen } from '@testing-library/react';
import { useFeedCardReach } from './useFeedCardReach';

let notify: (isNear: boolean) => void;
let observedRoot: Element | Document | null | undefined;

beforeEach(() => {
  jest.restoreAllMocks();
  observedRoot = undefined;
  jest
    .mocked(window.IntersectionObserver)
    .mockImplementation((callback, options) => {
      observedRoot = options?.root;
      let watched: Element | undefined;
      notify = (isNear) =>
        act(() =>
          callback(
            [
              {
                target: watched,
                isIntersecting: isNear,
                intersectionRatio: isNear ? 1 : 0,
              } as unknown as IntersectionObserverEntry,
            ],
            {} as IntersectionObserver,
          ),
        );
      return {
        thresholds: [0],
        rootMargin: options?.rootMargin,
        observe: (element: Element) => {
          watched = element;
        },
        unobserve: jest.fn(),
        disconnect: jest.fn(),
      } as unknown as IntersectionObserver;
    });
});

const Card = ({ isDeferred }: { isDeferred: boolean }): ReactElement => {
  const { isReached, reachRef } = useFeedCardReach(isDeferred);

  return isReached ? (
    <article>Card</article>
  ) : (
    <div ref={reachRef} data-testid="pending" />
  );
};

describe('useFeedCardReach', () => {
  it('should mount a deferred card once it nears the rail and keep it', () => {
    render(
      <div data-testid="rail">
        <Card isDeferred />
      </div>,
    );

    expect(screen.queryByRole('article')).not.toBeInTheDocument();
    expect(observedRoot).toBe(screen.getByTestId('rail'));

    notify(true);
    expect(screen.getByRole('article')).toBeInTheDocument();
  });

  it('should mount a card that is not deferred at once', () => {
    render(<Card isDeferred={false} />);

    expect(screen.getByRole('article')).toBeInTheDocument();
  });
});
