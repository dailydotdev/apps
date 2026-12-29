import type { ReactElement } from 'react';
import React, { useContext, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { isIOSNative } from '../../lib/func';
import { CardMenuContext, useCardHold } from './useCardHold';

jest.mock('../../lib/func', () => ({
  isIOSNative: jest.fn(),
  isAndroidNative: () => false,
  isPWA: () => false,
}));

const openMenu = jest.fn();
const openPost = jest.fn();
const onRow = jest.fn();
const onCardClick = jest.fn();

const Menu = (): ReactElement => {
  const menuRef = useContext(CardMenuContext);
  useEffect(() => {
    if (menuRef) {
      menuRef.current = openMenu;
    }
  }, [menuRef]);
  return createPortal(
    <button type="button" onClick={onRow}>
      row
    </button>,
    document.body,
  ) as unknown as ReactElement;
};

const Card = ({ hasMenu = true }: { hasMenu?: boolean }): ReactElement => {
  const { menuRef, holdProps } = useCardHold({ onClickCapture: onCardClick });
  return (
    <article data-testid="card" {...holdProps}>
      <button type="button" onClick={openPost}>
        post
      </button>
      <CardMenuContext.Provider value={menuRef}>
        {hasMenu && <Menu />}
      </CardMenuContext.Provider>
    </article>
  );
};

const press = (ms: number, moveTo?: number, name = 'post') => {
  const target = screen.getByRole('button', { name });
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
    jest.mocked(isIOSNative).mockReturnValue(true);
    window.matchMedia = jest.fn().mockReturnValue({ matches: true });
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

  it('is not a hold when the finger stops a moving feed', () => {
    render(<Card />);
    const target = screen.getByRole('button', { name: 'post' });

    fireEvent.touchStart(target, { touches: [{ clientX: 100, clientY: 100 }] });
    fireEvent.scroll(window);
    act(() => {
      jest.advanceTimersByTime(600);
    });
    expect(openMenu).not.toHaveBeenCalled();
  });

  it('lets a slow press on a row of the open menu through', () => {
    render(<Card />);
    press(600);

    press(600, undefined, 'row');
    expect(onRow).toHaveBeenCalledTimes(1);
    expect(openMenu).toHaveBeenCalledTimes(1);
  });

  it("runs the card's own click handler for every click but the lift", () => {
    render(<Card />);

    press(600);
    expect(onCardClick).not.toHaveBeenCalled();

    press(50);
    expect(onCardClick).toHaveBeenCalledTimes(1);
  });

  it('shows the hold on the card until the finger moves away', () => {
    render(<Card />);
    const target = screen.getByRole('button', { name: 'post' });

    fireEvent.touchStart(target, { touches: [{ clientX: 100, clientY: 100 }] });
    expect(screen.getByTestId('card')).toHaveAttribute('data-holding');
    fireEvent.touchMove(target, { touches: [{ clientX: 100, clientY: 130 }] });
    expect(screen.getByTestId('card')).not.toHaveAttribute('data-holding');
  });

  it('leaves a card without a menu as it was', () => {
    render(<Card hasMenu={false} />);

    press(600);
    expect(openPost).toHaveBeenCalledTimes(1);
  });

  it('leaves a held link to the browser outside the app', () => {
    jest.mocked(isIOSNative).mockReturnValue(false);
    render(<Card />);

    press(600);
    expect(openMenu).not.toHaveBeenCalled();
  });
});
