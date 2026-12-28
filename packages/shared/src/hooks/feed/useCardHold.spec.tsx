import type { ReactElement } from 'react';
import React, { useContext, useEffect } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { useIsPhone } from '../useViewSize';
import { useIsStandaloneApp } from '../utils/useIsStandaloneApp';
import { CardMenuContext, useCardHold } from './useCardHold';

jest.mock('../useViewSize', () => ({ useIsPhone: jest.fn() }));
jest.mock('../utils/useIsStandaloneApp', () => ({
  useIsStandaloneApp: jest.fn(),
}));

const openMenu = jest.fn();
const openPost = jest.fn();

const Menu = (): null => {
  const menuRef = useContext(CardMenuContext);
  useEffect(() => {
    if (menuRef) {
      menuRef.current = openMenu;
    }
  }, [menuRef]);
  return null;
};

const Card = ({ hasMenu = true }: { hasMenu?: boolean }): ReactElement => {
  const { menuRef, holdProps } = useCardHold();
  return (
    <article {...holdProps}>
      <button type="button" onClick={openPost}>
        post
      </button>
      <CardMenuContext.Provider value={menuRef}>
        {hasMenu && <Menu />}
      </CardMenuContext.Provider>
    </article>
  );
};

const press = (ms: number, moveTo?: number) => {
  const target = screen.getByRole('button');
  fireEvent.touchStart(target, { touches: [{ clientX: 100, clientY: 100 }] });
  if (moveTo !== undefined) {
    fireEvent.touchMove(target, {
      touches: [{ clientX: 100, clientY: moveTo }],
    });
  }
  act(() => {
    jest.advanceTimersByTime(ms);
  });
  fireEvent.touchEnd(target);
  fireEvent.click(target);
};

describe('useCardHold', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    jest.mocked(useIsPhone).mockReturnValue(true);
    jest.mocked(useIsStandaloneApp).mockReturnValue(true);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('opens the menu on a hold and keeps the lift from opening the post', () => {
    render(<Card />);

    press(600);
    expect(openMenu).toHaveBeenCalledTimes(1);
    expect(openPost).not.toHaveBeenCalled();

    press(50);
    expect(openMenu).toHaveBeenCalledTimes(1);
    expect(openPost).toHaveBeenCalledTimes(1);
  });

  it('is not a hold once the finger scrolls', () => {
    render(<Card />);

    press(600, 160);
    expect(openMenu).not.toHaveBeenCalled();
  });

  it('leaves a card without a menu as it was', () => {
    render(<Card hasMenu={false} />);

    press(600);
    expect(openPost).toHaveBeenCalledTimes(1);
  });

  it('leaves a held link to the browser outside the app', () => {
    jest.mocked(useIsStandaloneApp).mockReturnValue(false);
    render(<Card />);

    press(600);
    expect(openMenu).not.toHaveBeenCalled();
  });
});
