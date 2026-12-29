import type { ReactElement } from 'react';
import React from 'react';
import mitt from 'next/dist/shared/lib/mitt';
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
const routeEvents = mitt();
const onFollowing = jest.fn();

const Page = ({ active = ['b'] }: { active?: string[] }): ReactElement => {
  useSegmentSwipe([
    {
      key: 'a',
      label: 'A',
      href: '/a',
      active: active.includes('a'),
      replace: true,
    },
    {
      key: 'b',
      label: 'B',
      href: '/b',
      active: active.includes('b'),
      replace: true,
    },
    {
      key: 'c',
      label: 'C',
      href: '/c',
      active: active.includes('c'),
      replace: true,
      onClick: onFollowing,
    },
  ]);
  return (
    <>
      <p>page</p>
      <div data-testid="scroller" style={{ overflowX: 'auto' }}>
        <p>chips</p>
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
    jest.mocked(useRouter).mockReturnValue({
      replace,
      events: routeEvents,
    } as unknown as ReturnType<typeof useRouter>);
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
    routeEvents.emit('routeChangeComplete');

    swipe(screen.getByText('page'), [
      [100, 200],
      [220, 210],
    ]);
    expect(replace).toHaveBeenLastCalledWith('/a');
  });

  it('leaves a sideways pan on a zoomed page to the page', () => {
    Object.defineProperty(window, 'visualViewport', {
      configurable: true,
      value: { scale: 2 },
    });
    render(<Page />);

    swipe(screen.getByText('page'), [
      [300, 200],
      [180, 210],
    ]);
    Reflect.deleteProperty(window, 'visualViewport');

    expect(replace).not.toHaveBeenCalled();
  });

  it('stops at the last segment', () => {
    render(<Page active={['c']} />);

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

  it('leaves a row that scrolls sideways its own swipe', () => {
    render(<Page />);
    const scroller = screen.getByTestId('scroller');
    Object.defineProperty(scroller, 'scrollWidth', { value: 900 });
    Object.defineProperty(scroller, 'clientWidth', { value: 390 });

    swipe(screen.getByText('chips'), [
      [300, 200],
      [180, 210],
    ]);
    expect(replace).not.toHaveBeenCalled();
  });

  it('moves on from the custom default feed when For you is lit with it', () => {
    render(<Page active={['a', 'b']} />);

    swipe(screen.getByText('page'), [
      [300, 200],
      [180, 210],
    ]);
    expect(replace).toHaveBeenLastCalledWith('/c');
  });

  it('goes on from where the last swipe is headed while that one loads', () => {
    render(<Page active={['a']} />);
    const left: [[number, number], [number, number]] = [
      [300, 200],
      [180, 210],
    ];

    swipe(screen.getByText('page'), left);
    expect(replace).toHaveBeenLastCalledWith('/b');
    routeEvents.emit('routeChangeError', { cancelled: true });
    swipe(screen.getByText('page'), left);
    expect(replace).toHaveBeenLastCalledWith('/c');

    routeEvents.emit('routeChangeComplete');
    swipe(screen.getByText('page'), left);
    expect(replace).toHaveBeenLastCalledWith('/b');
  });

  it('moves the page with the finger and puts it back when let go early', () => {
    jest.useFakeTimers();
    render(
      <main data-testid="main">
        <Page active={['a']} />
      </main>,
    );
    const page = screen.getByText('page');
    const main = screen.getByTestId('main');
    const move = (x: number) =>
      fireEvent.touchMove(page, { touches: [{ clientX: x, clientY: 200 }] });

    fireEvent.touchStart(page, { touches: [{ clientX: 300, clientY: 200 }] });
    move(280);
    move(200);
    expect(main).toHaveStyle({ transform: 'translateX(-50px)' });

    // Nothing before the first segment: the page barely gives.
    move(400);
    expect(main).toHaveStyle({ transform: 'translateX(12px)' });

    move(299);
    fireEvent.touchEnd(page, { touches: [] });
    expect(main).toHaveStyle({ transform: 'translateX(0px)' });
    jest.runAllTimers();
    expect(main).not.toHaveAttribute(
      'style',
      expect.stringContaining('transform'),
    );
    expect(replace).not.toHaveBeenCalled();
    jest.useRealTimers();
  });

  it('stays on a page that holds unsaved input', () => {
    render(
      <>
        <Page />
        <section data-keeps-page />
      </>,
    );

    swipe(screen.getByText('page'), [
      [300, 200],
      [180, 210],
    ]);
    expect(replace).not.toHaveBeenCalled();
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
