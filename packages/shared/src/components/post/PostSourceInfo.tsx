import classNames from 'classnames';
import type {
  KeyboardEventHandler,
  MouseEventHandler,
  ReactElement,
} from 'react';
import React from 'react';
import { showsVerifiedBadge } from '../../features/squads/lib/features';
import { VerifiedSquadBadge } from '../../features/squads/components/VerifiedSquad';
import Link from '../utilities/Link';
import { isSourceUserSource, SourceType } from '../../graphql/sources';
import { Separator } from '../cards/common/common';
import type { ProfileImageSize } from '../ProfilePicture';
import { FollowButton } from '../contentPreference/FollowButton';
import {
  ContentPreferenceStatus,
  ContentPreferenceType,
} from '../../graphql/contentPreference';
import { useContentPreferenceStatusQuery } from '../../hooks/contentPreference/useContentPreferenceStatusQuery';
import { SquadActionButton } from '../squads/SquadActionButton';
import { Origin } from '../../lib/log';
import { useSquad } from '../../hooks';
import { ButtonSize, ButtonVariant } from '../buttons/common';
import type { Post } from '../../graphql/posts';
import { PostHeaderActions } from './PostHeaderActions';
import useShowFollowAction from '../../hooks/useShowFollowAction';
import { DateFormat } from '../utilities';
import { TimeFormatType } from '../../lib/dateFormat';

interface SourceInfoProps {
  post: Post;
  date?: string;
  size?: ProfileImageSize;
  className?: string;
  onClose?: MouseEventHandler | KeyboardEventHandler;
  onReadArticle?: () => void;
  showActions?: boolean;
  hideSubscribeAction?: boolean;
}

function PostSourceInfo({
  date,
  post,
  className,
  onClose,
  onReadArticle,
  showActions = true,
  hideSubscribeAction,
}: SourceInfoProps): ReactElement {
  const { source } = post;
  const sourceId = source?.id ?? '';
  const sourceHandle = source?.handle ?? '';
  const sourceName = source?.name ?? '';
  const sourcePermalink = source?.permalink ?? '';
  const { showActionBtn } = useShowFollowAction({
    entityId: sourceId,
    entityType: ContentPreferenceType.Source,
  });
  const isUnknown = sourceId === 'unknown';
  const { squad, isLoading: isLoadingSquad } = useSquad({
    handle: sourceHandle,
  });
  const { data } = useContentPreferenceStatusQuery({
    id: sourceId,
    entity: ContentPreferenceType.Source,
  });
  const isUserSource = isSourceUserSource(post?.source);
  const contentPreferenceStatus = data?.status;

  const isFollowing =
    contentPreferenceStatus === ContentPreferenceStatus.Follow ||
    contentPreferenceStatus === ContentPreferenceStatus.Subscribed;

  return (
    <span
      className={classNames(
        'flex flex-row items-center text-text-tertiary typo-footnote',
        className,
      )}
    >
      {!isUnknown && (
        <div className="flex min-w-0 shrink flex-row items-center">
          {!isUserSource && (
            <Link href={sourcePermalink}>
              <a className="-my-1 shrink truncate py-1 text-text-secondary typo-callout">
                {sourceName || sourceHandle}
              </a>
            </Link>
          )}
          {showsVerifiedBadge(source) && (
            <VerifiedSquadBadge className="ml-1 size-4" />
          )}
          {/* On mobile the author row has no room for the date, so it sits next
              to the squad name instead. */}
          {!!date && (
            <div className="contents mobileXL:hidden">
              {!isUserSource && <Separator />}
              <DateFormat date={date} type={TimeFormatType.Post} />
            </div>
          )}
          {showActionBtn && (
            <>
              {!isUserSource && <Separator className="flex tablet:hidden" />}
              {source?.type !== SourceType.Squad && !isUserSource && (
                <FollowButton
                  variant={ButtonVariant.Tertiary}
                  followedVariant={ButtonVariant.Tertiary}
                  buttonClassName={classNames(
                    'flex min-w-min !px-0 tablet:hidden',
                    !isFollowing && 'text-text-link',
                  )}
                  entityId={sourceId}
                  status={contentPreferenceStatus}
                  type={ContentPreferenceType.Source}
                  entityName={sourceName}
                  showSubscribe={false}
                />
              )}
              {source?.type === SourceType.Squad &&
                !isLoadingSquad &&
                squad && (
                  <SquadActionButton
                    buttonVariants={[ButtonVariant.Tertiary]}
                    size={ButtonSize.XSmall}
                    className={{
                      button: classNames(
                        'flex min-w-min !px-0 tablet:hidden',
                        !squad?.currentMember && 'text-text-link',
                      ),
                    }}
                    squad={squad}
                    copy={{
                      join: 'Join',
                    }}
                    origin={Origin.PostContent}
                  />
                )}
            </>
          )}
        </div>
      )}
      {/* Outside the `isUnknown` branch on purpose: a post whose source is the
          "unknown" placeholder still needs its menu. The post modal's top strip
          hides its own copy of these actions from laptop up and defers to this
          one, so nesting them here would leave such a post with no menu at
          all. */}
      {showActions && (
        <PostHeaderActions
          post={post}
          onClose={onClose}
          onReadArticle={onReadArticle}
          hideSubscribeAction={hideSubscribeAction}
          className="ml-auto hidden laptop:flex"
          contextMenuId="post-widgets-context"
          buttonSize={ButtonSize.Small}
        />
      )}
    </span>
  );
}

export default PostSourceInfo;
