import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { BookmarkStatus } from '../../graphql/feed';
import { removeBookmarks } from '../../graphql/bookmarks';
import type { Post } from '../../graphql/posts';
import { useLogContext } from '../../contexts/LogContext';
import { LogEvent } from '../../lib/log';
import { RequestKey, updatePostCache } from '../../lib/query';
import { useToastNotification } from '../useToastNotification';

interface UseRemoveAllBookmarksProps {
  listId?: string;
  status: BookmarkStatus;
  reminderOnly: boolean;
  // The rows on screen, so their cards elsewhere drop the bookmark too
  posts: Post[];
}

interface UseRemoveAllBookmarks {
  removeAll: () => Promise<unknown>;
  isPending: boolean;
}

export const useRemoveAllBookmarks = ({
  listId,
  status,
  reminderOnly,
  posts,
}: UseRemoveAllBookmarksProps): UseRemoveAllBookmarks => {
  const client = useQueryClient();
  const { logEvent } = useLogContext();
  const { displayToast } = useToastNotification();

  const { mutateAsync, isPending } = useMutation({
    mutationFn: () => removeBookmarks({ listId, status, reminderOnly }),
    onSuccess: () => {
      displayToast('Bookmarks removed');
      logEvent({
        event_name: LogEvent.RemoveAllBookmarks,
        target_id: listId,
        extra: JSON.stringify({ status, reminderOnly }),
      });
      posts.forEach((post) =>
        updatePostCache(client, post.id, { bookmarked: false }),
      );

      return Promise.all(
        [
          RequestKey.Bookmarks,
          RequestKey.BookmarksCount,
          RequestKey.BookmarkFacets,
        ].map((key) => client.invalidateQueries({ queryKey: [key] })),
      );
    },
    onError: () => {
      displayToast('❌ Failed removing bookmarks');
    },
  });

  return { removeAll: mutateAsync, isPending };
};
