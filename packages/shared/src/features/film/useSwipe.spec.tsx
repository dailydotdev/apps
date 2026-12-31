import type { ReactElement } from 'react';
import React, { useRef } from 'react';
import { createEvent, fireEvent, render, screen } from '@testing-library/react';
import { useSwipe } from './useSwipe';

const onSwipe = jest.fn();

const Stage = (): ReactElement => {
  const ref = useRef<HTMLDivElement>(null);
  useSwipe(ref, onSwipe);

  return <div ref={ref}>film</div>;
};

const swipe = (from: [number, number], to: [number, number]) => {
  const stage = screen.getByText('film');
  const send = (
    type: 'touchStart' | 'touchMove' | 'touchEnd',
    [clientX, clientY]: [number, number],
    at: number,
  ) => {
    const touch = { clientX, clientY };
    const event = createEvent[type](stage, {
      touches: type === 'touchEnd' ? [] : [touch],
      changedTouches: [touch],
    });
    Object.defineProperty(event, 'timeStamp', { value: at });
    fireEvent(stage, event);
  };
  send('touchStart', from, 1000);
  send('touchMove', to, 1300);
  send('touchEnd', to, 1600);
};

describe('useSwipe', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    window.innerWidth = 390;
  });

  it('should go on to the left and back to the right', () => {
    render(<Stage />);
    swipe([300, 400], [150, 410]);
    expect(onSwipe).toHaveBeenLastCalledWith('next');

    swipe([100, 400], [250, 410]);
    expect(onSwipe).toHaveBeenLastCalledWith('previous');
  });

  it('should leave up, down and the edges to the page and the system', () => {
    render(<Stage />);
    swipe([200, 500], [210, 200]);
    swipe([10, 400], [250, 400]);
    swipe([380, 400], [150, 400]);

    expect(onSwipe).not.toHaveBeenCalled();
  });
});
