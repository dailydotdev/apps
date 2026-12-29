import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { Modal } from './Modal';

jest.mock('../../../hooks', () => ({
  ...jest.requireActual('../../../hooks'),
  useViewSize: () => false,
}));

const getOverlay = (name: string): HTMLElement | null =>
  screen.getByRole('dialog', { name }).parentElement;

const renderModals = (modals: { name: string; isOpen?: boolean }[]) => (
  <>
    {modals.map(({ name, isOpen = true }) => (
      <Modal key={name} isOpen={isOpen} contentLabel={name} ariaHideApp={false}>
        {name}
      </Modal>
    ))}
  </>
);

describe('Modal enter animation', () => {
  it('should ease in a modal opening on its own', () => {
    render(renderModals([{ name: 'first' }]));

    expect(getOverlay('first')).toHaveClass('modal-enter');
  });

  it('should open instantly over a modal that is already open', () => {
    const { rerender } = render(renderModals([{ name: 'first' }]));
    rerender(renderModals([{ name: 'first' }, { name: 'second' }]));

    expect(getOverlay('first')).toHaveClass('modal-enter');
    expect(getOverlay('second')).not.toHaveClass('modal-enter');
  });

  it('should open instantly when it replaces another modal', () => {
    const { rerender } = render(renderModals([{ name: 'first' }]));
    rerender(renderModals([{ name: 'second' }]));

    expect(
      screen.queryByRole('dialog', { name: 'first' }),
    ).not.toBeInTheDocument();
    expect(getOverlay('second')).not.toHaveClass('modal-enter');
  });

  it('should ease in again once every modal has closed', () => {
    const { rerender } = render(renderModals([{ name: 'first' }]));
    rerender(renderModals([{ name: 'first', isOpen: false }]));
    rerender(renderModals([{ name: 'first' }]));

    expect(getOverlay('first')).toHaveClass('modal-enter');
  });
});

describe('Modal Escape', () => {
  const pressEscape = (target: Element = document.body) =>
    fireEvent.keyDown(target, { key: 'Escape', code: 'Escape', keyCode: 27 });

  const blurAll = () => {
    (document.activeElement as HTMLElement | null)?.blur?.();
  };

  it('should close when focus has left the modal', () => {
    const onRequestClose = jest.fn();
    render(
      <Modal
        isOpen
        contentLabel="post"
        ariaHideApp={false}
        onRequestClose={onRequestClose}
      >
        post
      </Modal>,
    );
    blurAll();

    pressEscape();

    expect(onRequestClose).toHaveBeenCalledTimes(1);
  });

  it('should close once when focus is inside the modal', () => {
    const onRequestClose = jest.fn();
    render(
      <Modal
        isOpen
        contentLabel="post"
        ariaHideApp={false}
        onRequestClose={onRequestClose}
      >
        <button type="button">inside</button>
      </Modal>,
    );
    const button = screen.getByRole('button', { name: 'inside' });
    button.focus();

    pressEscape(button);

    expect(onRequestClose).toHaveBeenCalledTimes(1);
  });

  it('should close only the top-most modal', () => {
    const onFirstClose = jest.fn();
    const onSecondClose = jest.fn();
    render(
      <>
        <Modal
          isOpen
          contentLabel="first"
          ariaHideApp={false}
          onRequestClose={onFirstClose}
        >
          first
        </Modal>
        <Modal
          isOpen
          contentLabel="second"
          ariaHideApp={false}
          onRequestClose={onSecondClose}
        >
          second
        </Modal>
      </>,
    );
    blurAll();

    pressEscape();

    expect(onFirstClose).not.toHaveBeenCalled();
    expect(onSecondClose).toHaveBeenCalledTimes(1);
  });

  it('should leave Escape to an open menu', () => {
    const onRequestClose = jest.fn();
    render(
      <>
        <Modal
          isOpen
          contentLabel="post"
          ariaHideApp={false}
          onRequestClose={onRequestClose}
        >
          post
        </Modal>
        <div role="menu">menu</div>
      </>,
    );
    blurAll();

    pressEscape();

    expect(onRequestClose).not.toHaveBeenCalled();
  });

  it('should respect shouldCloseOnEsc', () => {
    const onRequestClose = jest.fn();
    render(
      <Modal
        isOpen
        contentLabel="post"
        ariaHideApp={false}
        shouldCloseOnEsc={false}
        onRequestClose={onRequestClose}
      >
        post
      </Modal>,
    );
    blurAll();

    pressEscape();

    expect(onRequestClose).not.toHaveBeenCalled();
  });
});
