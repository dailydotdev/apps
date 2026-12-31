import type { ReactElement } from 'react';
import React from 'react';
import { act, render, screen } from '@testing-library/react';
import type { Post } from '../../graphql/posts';
import { useFeedCardWindow } from './useFeedCardWindow';

let notify: (isNear: boolean, height?: number) => void;
let watched: Element | undefined;

beforeEach(() => {
  jest.restoreAllMocks();
  watched = undefined;
  jest
    .mocked(window.IntersectionObserver)
    .mockImplementation((callback, options) => {
      notify = (isNear, height = 400) =>
        act(() =>
          callback(
            [
              {
                target: watched,
                isIntersecting: isNear,
                intersectionRatio: isNear ? 1 : 0,
                boundingClientRect: { height },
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

interface CardProps {
  isEnabled?: boolean;
  post?: Post;
}

const Card = ({
  isEnabled = true,
  post = { id: 'p1' } as Post,
}: CardProps): ReactElement => {
  const { heldHeight, windowRef } = useFeedCardWindow({ isEnabled, post });

  return heldHeight === undefined ? (
    <article ref={windowRef}>
      <button type="button">Upvote</button>
      <img
        alt="cover"
        src="/cover.png"
        srcSet="/small.png 320w"
        sizes="20rem"
      />
    </article>
  ) : (
    <div ref={windowRef} data-testid="holder" style={{ height: heldHeight }} />
  );
};

describe('useFeedCardWindow', () => {
  it('should hold the height of a card that is far and bring it back when near', () => {
    render(<Card />);
    notify(false, 412.5);

    expect(screen.queryByRole('article')).not.toBeInTheDocument();
    expect(screen.getByTestId('holder')).toHaveStyle({ height: '412.5px' });

    notify(true);

    expect(screen.getByRole('article')).toBeInTheDocument();
    expect(screen.getByAltText('cover')).toHaveAttribute(
      'srcset',
      '/small.png 320w',
    );
  });

  it('should let go of the images of the card it drops', () => {
    render(<Card />);
    const image = screen.getByAltText('cover');
    notify(false);

    expect(image).not.toHaveAttribute('srcset');
    expect(image).not.toHaveAttribute('sizes');
    expect(image).not.toHaveAttribute('src');
  });

  it('should keep a card that holds the focus', () => {
    render(<Card />);
    screen.getByRole('button').focus();
    notify(false);

    expect(screen.getByRole('article')).toBeInTheDocument();
  });

  it('should keep the card when the whole feed is hidden', () => {
    render(<Card />);
    notify(false, 0);

    expect(screen.getByRole('article')).toBeInTheDocument();
  });

  it('should start from the height the card had when the feed is back', () => {
    const post = { id: 'p1' } as Post;
    jest
      .spyOn(Element.prototype, 'getBoundingClientRect')
      .mockReturnValue({ height: 412.5 } as DOMRect);
    const { unmount } = render(<Card post={post} />);
    unmount();
    render(<Card post={post} />);

    expect(screen.getByTestId('holder')).toHaveStyle({ height: '412.5px' });
  });

  it('should not measure a card again when it drops it', () => {
    render(<Card />);
    const measure = jest.spyOn(Element.prototype, 'getBoundingClientRect');
    notify(false);

    expect(screen.getByTestId('holder')).toBeInTheDocument();
    expect(measure).not.toHaveBeenCalled();
  });

  it('should not watch the card when disabled', () => {
    render(<Card isEnabled={false} />);

    expect(watched).toBeUndefined();
  });
});
