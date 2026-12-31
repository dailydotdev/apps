import type { ReactElement } from 'react';
import React, { useEffect, useState } from 'react';
import classNames from 'classnames';
import {
  getProfilePictureClasses,
  ProfileImageSize,
  roundClasses,
} from '../ProfilePicture';
import { LfgAvatarBadge } from '../../features/lfg/components/LfgAvatarBadge';
import type { Author } from '../../graphql/comments';
import type { SourceMemberRole } from '../../graphql/sources';
import { ReputationUserBadge } from '../ReputationUserBadge';
import { DateFormat, TruncateText, getRoleName } from '../utilities';
import { ElementPlaceholder } from '../ElementPlaceholder';
import { VerifiedCompanyUserBadge } from '../VerifiedCompanyUserBadge';
import { PlusUserBadge } from '../PlusUserBadge';
import UserBadge from '../UserBadge';
import { IconSize } from '../Icon';
import { Separator } from '../cards/common/common';
import { TimeFormatType } from '../../lib/dateFormat';
import { FollowButton } from '../contentPreference/FollowButton';
import {
  ContentPreferenceStatus,
  ContentPreferenceType,
} from '../../graphql/contentPreference';
import { useContentPreferenceStatusQuery } from '../../hooks/contentPreference/useContentPreferenceStatusQuery';
import { useViewSize, ViewSize } from '../../hooks/useViewSize';
import { ButtonVariant } from '../buttons/Button';
import { ProfileImageLink } from '../profile/ProfileImageLink';

interface SquadPostAuthorProps {
  className?: Partial<{
    container: string;
    name: string;
    handle: string;
    details: string;
  }>;
  author?: Author | null;
  role?: SourceMemberRole;
  size?: ProfileImageSize;
  date?: string;
  isUserSource?: boolean;
  showSkeletonWhenMissing?: boolean;
  /**
   * For narrow lists (e.g. the post sidebar): drops the @handle and moves the
   * date next to the reputation badge, so the name gets the whole first row
   * instead of name, handle and date all truncating against each other.
   */
  compact?: boolean;
}

const SquadPostAuthorSkeleton = ({
  size = ProfileImageSize.XXXLarge,
  className,
}: Pick<SquadPostAuthorProps, 'className' | 'size'>) => {
  return (
    <span
      className={classNames('flex flex-row items-center', className?.container)}
    >
      <ElementPlaceholder className={getProfilePictureClasses(size)} />
      <div className="ml-4 flex flex-1 flex-col gap-1">
        <ElementPlaceholder className="h-6 w-20 rounded-10" />
        <ElementPlaceholder className="h-6 w-28 rounded-10" />
      </div>
    </span>
  );
};

function SquadPostAuthor({
  className,
  author,
  role,
  size = ProfileImageSize.XXXLarge,
  date,
  isUserSource = false,
  showSkeletonWhenMissing = true,
  compact = false,
}: SquadPostAuthorProps): ReactElement | null {
  const isMobile = useViewSize(ViewSize.MobileXL);
  const authorId = author?.id || '';
  const { data, status } = useContentPreferenceStatusQuery({
    id: authorId,
    entity: ContentPreferenceType.User,
    queryOptions: {
      enabled: !!authorId && isMobile,
    },
  });
  const [showFollowButton, setShowFollowButton] = useState(false);

  useEffect(() => {
    if (isMobile && status === 'success' && !showFollowButton) {
      setShowFollowButton(
        !(
          data?.status &&
          [
            ContentPreferenceStatus.Follow,
            ContentPreferenceStatus.Subscribed,
          ].includes(data.status)
        ),
      );
    }
  }, [status, data?.status, showFollowButton, isMobile]);

  if (!author) {
    if (!showSkeletonWhenMissing) {
      return null;
    }

    return <SquadPostAuthorSkeleton className={className} size={size} />;
  }

  const showFollow = !!authorId && isMobile && showFollowButton;
  const badges = (
    <div
      className={classNames('flex items-center gap-1', !compact && 'shrink-0')}
    >
      <ReputationUserBadge user={author} />
      {compact && !!date && (
        <>
          <Separator className="!mx-0 text-text-quaternary" />
          <DateFormat
            className="shrink-0 text-text-quaternary typo-footnote"
            date={date}
            type={TimeFormatType.Post}
          />
        </>
      )}
      {!!author.companies?.length && <VerifiedCompanyUserBadge user={author} />}
      {!isUserSource && role && (
        <UserBadge role={role}>{getRoleName(role)}</UserBadge>
      )}
    </div>
  );

  return (
    <span
      className={classNames('flex flex-row items-center', className?.container)}
    >
      <span className="flex shrink-0">
        <LfgAvatarBadge
          kind={author.lfgKind}
          name={author.name}
          rounded={roundClasses[size]}
        >
          <ProfileImageLink
            picture={{
              size,
              nativeLazyLoading: true,
              eager: true,
              fetchPriority: 'high',
            }}
            user={author}
          />
        </LfgAvatarBadge>
      </span>
      <a
        href={author.permalink}
        className={classNames(
          'ml-4 flex min-w-0 flex-1 flex-col overflow-hidden',
          className?.details,
        )}
      >
        <div
          className={classNames(
            'flex items-center gap-1 text-text-tertiary',
            className?.handle,
          )}
        >
          <TruncateText
            className={classNames('min-w-0 font-bold', className?.name)}
            title={author.name}
          >
            {author.name}
          </TruncateText>
          {author?.isPlus && (
            <PlusUserBadge
              size={IconSize.Small}
              user={author}
              clickable={false}
            />
          )}
          {!compact && (
            <div className="hidden mobileXL:contents">
              <TruncateText title={`@${author.username}`} translate="no">
                @{author.username}
              </TruncateText>
              {!!date && <Separator className="!mx-0" />}
              {!!date && <DateFormat date={date} type={TimeFormatType.Post} />}
            </div>
          )}
        </div>
        <div className="flex w-full min-w-0 items-center gap-1">
          {!compact && (
            <div className="contents text-text-tertiary typo-footnote mobileXL:hidden">
              <TruncateText title={`@${author.username}`} translate="no">
                @{author.username}
              </TruncateText>
              {isUserSource && !!date && <Separator className="!mx-0" />}
              {isUserSource && !!date && (
                <DateFormat
                  className="shrink-0"
                  date={date}
                  type={TimeFormatType.Post}
                />
              )}
            </div>
          )}
          {badges}
        </div>
      </a>
      {showFollow && (
        <FollowButton
          className="my-auto shrink-0 pl-3"
          entityId={author.id}
          showSubscribe={false}
          type={ContentPreferenceType.User}
          entityName={author.name}
          status={data?.status}
          variant={ButtonVariant.Primary}
        />
      )}
    </span>
  );
}

export default SquadPostAuthor;
