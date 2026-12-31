import type { ReactNode } from 'react';
import { useMemo, useRef } from 'react';
import { createContextProvider } from '../lib/createContextProvider';
import type { Post } from '../graphql/posts';
import type { Origin } from '../lib/log';
import { safeContextHookExport } from '../lib/func';

export type PostReferrerContextProps = {
  post?: Post;
  /** The actions stand in a bar of their own, so the post leaves them out. */
  hasActionBar?: boolean;
  children?: ReactNode;
};

export type OpenCommentHandler = (origin: Origin) => void;

export type PostReferrerContext = {
  activePost?: Post;
  hasActionBar?: boolean;
  requestOpenComment?: OpenCommentHandler;
  onOpenCommentRequest?: (handler: OpenCommentHandler) => () => void;
};

const [ActivePostContextProvider, useActivePostContextHook] =
  createContextProvider(
    ({ post, hasActionBar }: PostReferrerContextProps): PostReferrerContext => {
      const openCommentHandlers = useRef(new Set<OpenCommentHandler>());

      return useMemo(() => {
        return {
          activePost: post,
          hasActionBar,
          requestOpenComment: (origin) =>
            openCommentHandlers.current.forEach((handler) => handler(origin)),
          onOpenCommentRequest: (handler) => {
            openCommentHandlers.current.add(handler);
            return () => {
              openCommentHandlers.current.delete(handler);
            };
          },
        };
      }, [post, hasActionBar]);
    },
    {
      errorMessage: 'ContextNotFound',
    },
  );

const useActivePostContext = safeContextHookExport(
  useActivePostContextHook,
  'ContextNotFound',
  {},
);

export { ActivePostContextProvider, useActivePostContext };
