import type { QueryClient } from '@tanstack/react-query';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo } from 'react';
import type { Post, ReadHistoryPost } from '../../graphql/posts';
import { useAuthContext } from '../../contexts/AuthContext';
import { useActions } from '../useActions';
import { ActionType } from '../../graphql/actions';
import useTagAndSource from '../useTagAndSource';
import { Origin } from '../../lib/log';
import type {
  BlockTagSelection,
  DownvoteBlocked,
} from '../../components/post/block/common';
import {
  getBlockedLength,
  getBlockedMessage,
} from '../../components/post/block/common';
import { useLazyModal } from '../useLazyModal';
import { LazyModal } from '../../components/modals/common/types';
import { disabledRefetch, isNullOrUndefined } from '../../lib/func';
import { useToastNotification } from '../useToastNotification';
import { generateQueryKey, RequestKey } from '../../lib/query';
import type { LoggedUser } from '../../lib/user';

export type BlockPanelMode = 'downvote' | 'hide';

interface BlockData {
  showTagsPanel?: boolean;
  blocked?: DownvoteBlocked;
  mode?: BlockPanelMode;
}

interface ShowPanelOptions {
  mode?: BlockPanelMode;
}

interface UseBlockPanelVisibility {
  data: BlockData;
  setShowTagsPanel(params: BlockData): void;
  onClose(forceClose?: boolean): void;
  onShowPanel(options?: ShowPanelOptions): void;
  onDismissPermanently(): void;
}

interface UseBlockPost extends Omit<
  UseBlockPanelVisibility,
  'setShowTagsPanel'
> {
  blockedTags: number;
  onReport(): void;
  onUndo(): void;
  onBlock(tags: BlockTagSelection, shouldBlockSource: boolean): void;
}

interface UseBlockPostProps {
  toastOnSuccess?: boolean;
  blockedSource?: boolean;
  feedId?: string;
}

interface Params {
  blocks: string[];
  unblocks: string[];
}

const getParams = (tags: BlockTagSelection): Params => {
  const blocks: string[] = [];
  const unblocks: string[] = [];

  if (tags) {
    Object.entries(tags).forEach(([tag, shouldBlock]) => {
      const container = shouldBlock ? blocks : unblocks;
      container.push(tag);
    });
  }

  return { blocks, unblocks };
};

const ignoredCall = () => Promise.resolve({ successful: true });

const getBlockPanelQueryKey = (
  user: Pick<LoggedUser, 'id'> | undefined,
  postId: string | undefined,
) => generateQueryKey(RequestKey.Post, user, `block:${postId}`);

/**
 * Hides or shows a post's card from outside it, the way Hide post on the card
 * does: a hidden card turns into its hidden panel.
 */
export const setPostHiddenPanel = (
  client: QueryClient,
  user: Pick<LoggedUser, 'id'> | undefined,
  postId: string,
  isHidden: boolean,
): void => {
  client.setQueryData<BlockData>(
    getBlockPanelQueryKey(user, postId),
    (current) => ({
      ...current,
      showTagsPanel: isHidden || undefined,
      mode: 'hide',
    }),
  );
};

/**
 * Whether the post's block panel shows, and the way to show or close it. Cards
 * use this one: `useBlockPostPanel` also sets up the block mutations, which only
 * the panel itself needs.
 */
export const useBlockPanelVisibility = (
  post: Post | ReadHistoryPost,
): UseBlockPanelVisibility => {
  const { displayToast } = useToastNotification();
  const client = useQueryClient();
  const { user } = useAuthContext();
  const { checkHasCompleted, completeAction } = useActions();
  const key = getBlockPanelQueryKey(user, post?.id);
  const { data } = useQuery<BlockData>({
    queryKey: key,
    queryFn: () => client.getQueryData(key),
    initialData: {},
    ...disabledRefetch,
  });
  const setShowTagsPanel = useCallback(
    (params: BlockData) =>
      client.setQueryData<BlockData>(key, (current) => ({
        ...current,
        ...params,
      })),
    [client, key],
  );

  const value = useMemo<BlockData>(
    () => ({
      ...data,
      showTagsPanel: checkHasCompleted(ActionType.HideBlockPanel)
        ? undefined
        : data?.showTagsPanel,
    }),
    [data, checkHasCompleted],
  );

  const onDismissPermanently = useCallback(() => {
    completeAction(ActionType.HideBlockPanel);
    setShowTagsPanel({ showTagsPanel: undefined });
  }, [completeAction, setShowTagsPanel]);

  const onClose = useCallback(
    (forceClose?: boolean) => {
      const isRemovingDownvote = typeof forceClose === 'boolean';

      if (!isRemovingDownvote) {
        displayToast(getBlockedMessage(0, false), {
          action: {
            copy: `Don't ask again`,
            onClick: onDismissPermanently,
          },
        });
      }

      setShowTagsPanel({ showTagsPanel: forceClose ? undefined : false });
    },
    [displayToast, onDismissPermanently, setShowTagsPanel],
  );

  const onShowPanel = useCallback(
    (options?: ShowPanelOptions) =>
      setShowTagsPanel({
        showTagsPanel: true,
        mode: options?.mode ?? 'downvote',
      }),
    [setShowTagsPanel],
  );

  return {
    data: value,
    setShowTagsPanel,
    onClose,
    onShowPanel,
    onDismissPermanently,
  };
};

export const useBlockPostPanel = (
  post: Post | ReadHistoryPost,
  { toastOnSuccess, blockedSource, feedId }: UseBlockPostProps = {},
): UseBlockPost => {
  const { openModal } = useLazyModal();
  const { displayToast } = useToastNotification();
  const { onBlockTags, onBlockSource, onUnblockTags, onUnblockSource } =
    useTagAndSource({
      origin: Origin.TagsFilter,
      postId: post?.id,
      shouldInvalidateQueries: false,
      feedId,
    });
  const { data, setShowTagsPanel, onClose, onShowPanel, onDismissPermanently } =
    useBlockPanelVisibility(post);

  const updateFeedPreferences = useCallback(
    async (
      blocks: string[],
      unblocks: string[],
      shouldBlockSource?: boolean,
    ) => {
      const onUpdateSource = shouldBlockSource
        ? onBlockSource
        : onUnblockSource;

      const results = await Promise.all([
        blocks.length ? onBlockTags({ tags: blocks }) : ignoredCall(),
        unblocks.length ? onUnblockTags({ tags: unblocks }) : ignoredCall(),
        isNullOrUndefined(shouldBlockSource)
          ? ignoredCall()
          : onUpdateSource({ source: post.source }),
      ]);

      return results.every(({ successful }) => successful);
    },
    [onUnblockSource, onBlockSource, onBlockTags, onUnblockTags, post],
  );

  const onUndo = useCallback(
    async (blocks: string[], shouldBlockSource?: boolean) => {
      const successful = await updateFeedPreferences(
        [],
        blocks,
        shouldBlockSource,
      );

      if (!successful) {
        return;
      }

      setShowTagsPanel({
        showTagsPanel: undefined,
        blocked: {},
      });
    },
    [setShowTagsPanel, updateFeedPreferences],
  );

  const onReport = useCallback(() => {
    openModal({
      type: LazyModal.ReportPost,
      props: { post, origin: Origin.TagsFilter },
    });
    setShowTagsPanel({ showTagsPanel: false });
  }, [openModal, setShowTagsPanel, post]);

  const onBlock = useCallback(
    async (tags: BlockTagSelection, shouldBlockSource: boolean) => {
      const { blocks } = getParams(tags);
      const hasChangedPreference =
        (blockedSource ?? false) !== shouldBlockSource;
      const successful = await updateFeedPreferences(
        blocks,
        [],
        hasChangedPreference ? shouldBlockSource : undefined,
      );

      if (!successful) {
        return;
      }

      if (toastOnSuccess) {
        const sourcePreferenceChanged =
          (blockedSource ?? false) !== shouldBlockSource;
        const onUndoToast = () => {
          onUndo(
            blocks,
            sourcePreferenceChanged ? !shouldBlockSource : undefined,
          );
        };

        if (blocks.length || sourcePreferenceChanged) {
          displayToast(
            getBlockedMessage(blocks.length, sourcePreferenceChanged),
            {
              action: {
                copy: 'Undo',
                onClick: onUndoToast,
              },
            },
          );
        }
      }

      setShowTagsPanel({
        showTagsPanel: toastOnSuccess ? undefined : false,
        blocked: { tags, sourceIncluded: shouldBlockSource },
      });
    },
    [
      displayToast,
      onUndo,
      blockedSource,
      setShowTagsPanel,
      updateFeedPreferences,
      toastOnSuccess,
    ],
  );

  const onUndoPanel = useCallback(() => {
    const { blocked = {} } = data;
    const { blocks } = getParams(blocked.tags);

    return onUndo(
      blocks,
      (blockedSource ?? false) === blocked.sourceIncluded
        ? undefined
        : !blocked.sourceIncluded,
    );
  }, [data, blockedSource, onUndo]);

  return {
    data,
    blockedTags: getBlockedLength(data?.blocked),
    onClose,
    onShowPanel,
    onDismissPermanently,
    onUndo: onUndoPanel,
    onReport,
    onBlock,
  };
};
