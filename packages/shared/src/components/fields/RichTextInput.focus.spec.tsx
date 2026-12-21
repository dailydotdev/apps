import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render } from '@testing-library/react';
import React from 'react';
import type { RichTextInputRef } from './RichTextInput';
import RichTextInput from './RichTextInput';

// Uses the real tiptap editor: the bug lives in how its focus command and
// plugins interact, which the mocked editor in RichTextInput.spec can't show.

jest.mock('next/dynamic', () => () => () => null);

jest.mock('../../contexts/AuthContext', () => ({
  useAuthContext: () => ({ user: null }),
}));

jest.mock('../tooltip/Tooltip', () => ({
  Tooltip: ({ children }: React.PropsWithChildren) => children,
}));

jest.mock('../tooltips/SimpleTooltip', () => ({
  SimpleTooltip: ({ children }: React.PropsWithChildren) => children,
}));

jest.mock('./RichTextEditor/LinkModal', () => ({
  LinkModal: () => null,
}));

jest.mock('../../hooks/usePopupSelector', () => ({
  __esModule: true,
  usePopupSelector: () => ({ parentSelector: undefined }),
}));

jest.mock('../../hooks/useToastNotification', () => ({
  useToastNotification: () => ({ displayToast: jest.fn() }),
}));

jest.mock('./RichTextEditor/useDraftStorage', () => ({
  useDraftStorage: () => ({
    getInitialValue: (initialContent = '') => initialContent,
    clearDraft: jest.fn(),
  }),
}));

const androidUserAgent =
  'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Mobile Safari/537.36';
const commentEndingWithImage =
  'Merged PRs in the last 30 days\n\n![image.png](https://media.daily.dev/image/upload/chart.png)';

const mountFocusedEditor = async (
  initialContent: string,
  props: Partial<React.ComponentProps<typeof RichTextInput>> = {},
) => {
  const ref = React.createRef<RichTextInputRef>();
  let focused = false;

  render(
    <QueryClientProvider client={new QueryClient()}>
      <RichTextInput
        initialContent={initialContent}
        hideFooter
        {...props}
        ref={(instance) => {
          (ref as React.MutableRefObject<RichTextInputRef | null>).current =
            instance;
          // Same as CommentMarkdownInput: focus as soon as the input mounts.
          if (instance && !focused) {
            focused = true;
            instance.focus();
          }
        }}
      />
    </QueryClientProvider>,
  );

  // The editor is created asynchronously (`immediatelyRender: false`).
  await act(async () => {
    await new Promise((resolve) => {
      setTimeout(resolve, 50);
    });
  });

  return ref;
};

describe('RichTextInput focus on mobile', () => {
  const { userAgent } = window.navigator;

  beforeAll(() => {
    // jsdom has no layout; ProseMirror measures when it scrolls the caret.
    const rect = { top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 };
    [Element.prototype, Range.prototype].forEach((proto) => {
      Object.assign(proto, {
        getClientRects: () => [rect],
        getBoundingClientRect: () => rect,
      });
    });
  });

  beforeEach(() => {
    Object.defineProperty(window.navigator, 'userAgent', {
      value: androidUserAgent,
      configurable: true,
    });
  });

  afterEach(() => {
    Object.defineProperty(window.navigator, 'userAgent', {
      value: userAgent,
      configurable: true,
    });
  });

  it('should open a comment that ends with an image without crashing', async () => {
    const inputRef = await mountFocusedEditor(commentEndingWithImage);

    expect(inputRef.current).not.toBeNull();
    expect(document.querySelector('.ProseMirror img')).toHaveAttribute(
      'src',
      'https://media.daily.dev/image/upload/chart.png',
    );
  });

  it('should not report the settled doc as a user edit', async () => {
    const onValueUpdate = jest.fn();

    await mountFocusedEditor(commentEndingWithImage, { onValueUpdate });

    expect(onValueUpdate).not.toHaveBeenCalled();
  });

  it('should keep reporting edits after the doc settles', async () => {
    const onValueUpdate = jest.fn();
    const inputRef = await mountFocusedEditor('Hello', { onValueUpdate });

    act(() => {
      inputRef.current?.onMentionCommand?.();
    });

    expect(onValueUpdate).toHaveBeenLastCalledWith('Hello@');
  });
});
