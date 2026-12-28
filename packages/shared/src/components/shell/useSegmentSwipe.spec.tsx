import type { ReactElement } from 'react';
import React from 'react';
import { createEvent, fireEvent, render, screen } from '@testing-library/react';
import { useRouter } from 'next/router';
import { useIsPhone } from '../../hooks/useViewSize';
import { useIsStandaloneApp } from '../../hooks/utils/useIsStandaloneApp';
import { useSegmentSwipe } from './useSegmentSwipe';

jest.mock('next/router', () => ({ useRouter: jest.fn() }));
jest.mock('../../hooks/useViewSize', () => ({ useIsPhone: jest.fn() }));
jest.mock('../../hooks/utils/useIsStandaloneApp', () => ({
  useIsStandaloneApp: jest.fn(),
}));

const replace = jest.fn();
const onFollowing = jest.fn();

const Page = ({ active = 'b' }: { active?: string }): ReactElement => {
  useSegmentSwipe([
    { key: 'a', label: 'A', href: '/a', active: active === 'a', replace: true },
    { key: 'b', label: 'B', href: '/b', active: active === 'b', replace: true },
    {
      key: 'c',
      label: 'C',
      href: '/c',
      active: active === 'c',
      replace: true,
      onClick: onFollowing,
    },
  ]);
  return (
    <>
      <p>page</p>
      <div data-swipe-tabs data-swipe-first="true" data-swipe-last="false">
        <p>inner tabs</p>
      </div>
    </>
  );
};

const swipe = (
  element: HTMLElement,
  [from, to]: [[number, number], [number, number]],
) => {
  const stamped = (
    type: 'touchStart' | 'touchMove' | 'touchEnd',
    point: [number, number] | null,
    at: number,
  ) => {
    const event = createEvent[type](element, {
      touches: point ? [{ clientX: point[0], clientY: point[1] }] : [],
    });
    Object.defineProperty(event, 'timeStamp', { value: at });
    fireEvent(element, event);
  };
  const middle: [number, number] = [
    (from[0] + to[0]) / 2,
    (from[1] + to[1]) / 2,
  ];
  stamped('touchStart', from, 1000);
  stamped('touchMove', middle, 1300);
  stamped('touchMove', to, 1600);
  stamped('touchEnd', null, 1600);
};

describe('useSegmentSwipe', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    window.innerWidth = 390;
    jest
      .mocked(useRouter)
      .mockReturnValue({ replace } as unknown as ReturnType<typeof useRouter>);
    jest.mocked(useIsPhone).mockReturnValue(true);
    jest.mocked(useIsStandaloneApp).mockReturnValue(true);
  });

  it('moves to the neighbor the finger pulls in, as a tap on it would', () => {
    render(<Page />);

    swipe(screen.getByText('page'), [
      [300, 200],
      [180, 210],
    ]);
    expect(replace).toHaveBeenLastCalledWith('/c');
    expect(onFollowing).toHaveBeenCalledTimes(1);

    swipe(screen.getByText('page'), [
      [100, 200],
      [220, 210],
    ]);
    expect(replace).toHaveBeenLastCalledWith('/a');
  });

  it('stops at the last segment', () => {
    render(<Page active="c" />);

    swipe(screen.getByText('page'), [
      [300, 200],
      [180, 210],
    ]);
    expect(replace).not.toHaveBeenCalled();
  });

  it.each<[string, [[number, number], [number, number]]]>([
    [
      'a scroll that drifts sideways',
      [
        [300, 500],
        [220, 200],
      ],
    ],
    [
      "the system's back gesture from the edge",
      [
        [10, 200],
        [200, 205],
      ],
    ],
    [
      'a nudge',
      [
        [300, 200],
        [275, 200],
      ],
    ],
  ])('ignores %s', (_, points) => {
    render(<Page />);

    swipe(screen.getByText('page'), points);
    expect(replace).not.toHaveBeenCalled();
  });

  it('leaves tabs inside the page their swipe until it runs past the end', () => {
    render(<Page />);

    swipe(screen.getByText('inner tabs'), [
      [300, 200],
      [180, 210],
    ]);
    expect(replace).not.toHaveBeenCalled();

    swipe(screen.getByText('inner tabs'), [
      [100, 200],
      [220, 210],
    ]);
    expect(replace).toHaveBeenLastCalledWith('/a');
  });

  it('stays out of the way in a browser tab', () => {
    jest.mocked(useIsStandaloneApp).mockReturnValue(false);
    render(<Page />);

    swipe(screen.getByText('page'), [
      [300, 200],
      [180, 210],
    ]);
    expect(replace).not.toHaveBeenCalled();
  });
});
