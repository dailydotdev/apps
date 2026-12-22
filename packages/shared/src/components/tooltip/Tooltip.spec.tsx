import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Tooltip } from './Tooltip';
import type { TooltipProps } from './Tooltip';

const renderTooltip = (props: Partial<TooltipProps> = {}) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <Tooltip content="Saved to library" open {...props}>
        <button type="button">trigger</button>
      </Tooltip>
    </QueryClientProvider>,
  );

describe('Tooltip', () => {
  it('renders its content when open', () => {
    renderTooltip();
    expect(screen.getAllByText('Saved to library').length).toBeGreaterThan(0);
  });

  it('does not render an arrow by default', () => {
    const { baseElement } = renderTooltip();
    expect(baseElement.querySelector('.TooltipArrow')).toBeNull();
  });

  it('renders an arrow only when showArrow is set', () => {
    const { baseElement } = renderTooltip({ showArrow: true });
    expect(baseElement.querySelector('.TooltipArrow')).not.toBeNull();
  });

  it('exposes string content as the trigger aria-label', () => {
    renderTooltip();
    expect(
      screen.getByRole('button', { name: 'Saved to library' }),
    ).toBeInTheDocument();
  });

  it('keeps long multiline content shrinkable within the tooltip width cap', () => {
    renderTooltip({
      content: (
        <div>
          We are showing your reading streak in your selected timezone.
          <br />
          Click to adjust your timezone if needed or traveling.
        </div>
      ),
    });

    const content = screen.getAllByText(
      /We are showing your reading streak in your selected timezone/,
    )[0];
    const tooltip = content.closest('[data-state="instant-open"]');

    expect(tooltip).toHaveClass(
      'min-w-0',
      'max-w-[18rem]',
      'whitespace-normal',
      'break-words',
      '[&>*]:min-w-0',
      '[&>*]:whitespace-normal',
      '[&>*]:break-words',
    );
  });

  it('renders the trigger without a tooltip when not visible', () => {
    const { baseElement } = renderTooltip({ visible: false });
    expect(screen.getByRole('button', { name: 'trigger' })).toBeInTheDocument();
    expect(baseElement.querySelector('.TooltipArrow')).toBeNull();
  });

  describe('opening', () => {
    const getTrigger = () => screen.getByRole('button');
    const wait = (ms: number) => act(() => jest.advanceTimersByTime(ms));

    beforeEach(() => {
      jest.useFakeTimers();
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    it('opens on the first hover once the delay passes', () => {
      renderTooltip({ open: undefined });
      expect(getTrigger()).toHaveAttribute('data-state', 'closed');

      fireEvent.pointerMove(getTrigger(), { pointerType: 'mouse' });
      wait(199);
      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();

      wait(1);
      expect(screen.getByRole('tooltip')).toHaveTextContent('Saved to library');
      expect(getTrigger()).toHaveAttribute('data-state', 'delayed-open');
      expect(getTrigger()).toHaveAttribute(
        'aria-describedby',
        screen.getByRole('tooltip').id,
      );
    });

    it('stays closed when the pointer leaves before the delay', () => {
      renderTooltip({ open: undefined });

      act(() => {
        fireEvent.pointerMove(getTrigger(), { pointerType: 'mouse' });
        fireEvent.pointerLeave(getTrigger());
      });
      wait(1000);

      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    });

    it('opens at once on keyboard focus and closes on blur', () => {
      renderTooltip({ open: undefined });

      fireEvent.focus(getTrigger());
      expect(screen.getByRole('tooltip')).toBeInTheDocument();

      fireEvent.blur(getTrigger());
      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    });

    it('does not open from the focus of a press', () => {
      renderTooltip({ open: undefined });

      fireEvent.pointerDown(getTrigger());
      fireEvent.focus(getTrigger());

      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    });

    it('opens on a tap only with enableMobileClick', () => {
      const { unmount } = renderTooltip({ open: undefined });
      fireEvent.click(getTrigger());
      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
      unmount();

      renderTooltip({ open: undefined, enableMobileClick: true });
      fireEvent.click(getTrigger());
      expect(screen.getByRole('tooltip')).toBeInTheDocument();
    });
  });
});
