import type { MouseEvent, ReactElement } from 'react';
import React from 'react';
import classNames from 'classnames';
import { CardAction } from '../../components/buttons/CardAction';
import { UpvoteButtonIcon } from '../../components/cards/common/UpvoteButtonIcon';
import { BookmarkIcon } from '../../components/icons/Bookmark';
import { DiscussIcon } from '../../components/icons/Discuss';
import { IconSize } from '../../components/Icon';
import Link from '../../components/utilities/Link';
import type { Post } from '../../graphql/posts';
import { UserVote } from '../../graphql/posts';
import { useBookmarkPost } from '../../hooks/useBookmarkPost';
import { useVotePost } from '../../hooks/vote/useVotePost';
import { voteMutationHandlers } from '../../hooks/vote/types';
import { getPostPath } from '../../lib/links';
import type { Origin } from '../../lib/log';
import { ButtonV2Color } from '../../styles/buttonColors';
import type { UpdateFilmPost } from './types';

interface FilmActionsProps {
  post: Post;
  origin: Origin;
  /** What the events say on top of the post. */
  logExtra: Record<string, unknown>;
  onUpdatePost: UpdateFilmPost;
  onComments: (event: MouseEvent) => void;
  className?: string;
}

/** The buttons of a card. A number only shows once there is one. */
export const FilmActions = ({
  post,
  origin,
  logExtra,
  onUpdatePost,
  onComments,
  className,
}: FilmActionsProps): ReactElement => {
  const { toggleUpvote } = useVotePost({
    onMutate: ({ id, vote }) => {
      const { numUpvotes, userState } = post;
      onUpdatePost(id, voteMutationHandlers[vote]);

      return () => onUpdatePost(id, () => ({ numUpvotes, userState }));
    },
  });
  const { toggleBookmark } = useBookmarkPost({
    onMutate: () => {
      const { bookmarked } = post;
      onUpdatePost(post.id, () => ({ bookmarked: !bookmarked }));

      return () => onUpdatePost(post.id, () => ({ bookmarked }));
    },
  });
  const isUpvoted = post.userState?.vote === UserVote.Up;
  const opts = { extra: logExtra };

  return (
    <div className={classNames('flex items-center gap-1', className)}>
      <CardAction
        icon={<UpvoteButtonIcon secondary={isUpvoted} size={IconSize.Small} />}
        label={isUpvoted ? 'Remove upvote' : 'Upvote'}
        count={post.numUpvotes}
        color={ButtonV2Color.Avocado}
        pressed={isUpvoted}
        onClick={() => toggleUpvote({ payload: post, origin, opts })}
      />
      <Link href={getPostPath(post)} passHref>
        <CardAction
          icon={<DiscussIcon />}
          iconPressed={<DiscussIcon secondary />}
          label="Comments"
          count={post.numComments}
          color={ButtonV2Color.BlueCheese}
          pressed={post.commented}
          href={getPostPath(post)}
          onClick={onComments}
        />
      </Link>
      <CardAction
        icon={<BookmarkIcon />}
        iconPressed={<BookmarkIcon secondary />}
        label={post.bookmarked ? 'Remove bookmark' : 'Bookmark'}
        color={ButtonV2Color.Bun}
        pressed={post.bookmarked}
        onClick={() => toggleBookmark({ post, origin, opts })}
      />
    </div>
  );
};
