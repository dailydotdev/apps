import type { ReactElement } from 'react';
import React, { useContext, useMemo, useState } from 'react';
import { CopyIcon, LinkedInIcon, TwitterIcon, WhatsappIcon } from './icons';
import type { Post } from '../graphql/posts';
import { getPostToShare } from '../graphql/posts';
import { useCopyPostLink } from '../hooks/useCopyPostLink';
import { getShareLink, ShareProvider } from '../lib/share';
import { useLogContext } from '../contexts/LogContext';
import { postLogEvent } from '../lib/feed';
import { ActiveFeedContext } from '../contexts';
import { WidgetContainer } from './widgets/common';
import { LogEvent, Origin } from '../lib/log';
import { LazyModal } from './modals/common/types';
import { useLazyModal } from '../hooks/useLazyModal';
import type { Squad } from '../graphql/sources';
import { ShareText, SocialShareButton } from './widgets/SocialShareButton';
import { TextSnapshotButton } from '../features/snapshot/TextSnapshotButton';
import { SlackShareButton } from './widgets/SlackShareButton';
import { getShareableSquads, SquadsToShare } from './squads/SquadsToShare';
import { Button } from './buttons/Button';
import { ButtonSize, ButtonVariant } from './buttons/common';
import { useGetShortUrl } from '../hooks';
import { ReferralCampaignKey } from '../lib';
import { ProfileImageSize } from './ProfilePicture';
import { useAuthContext } from '../contexts/AuthContext';

interface ShareBarProps {
  post: Post;
}

const visibleRows = 2;
const columns = 4;
const fixedOptions = 5;
const maxVisibleOptions = visibleRows * columns;
const maxVisibleSquadsWhenCollapsed = maxVisibleOptions - fixedOptions;

export default function ShareBar({ post }: ShareBarProps): ReactElement {
  const [isExpanded, setIsExpanded] = useState(false);
  const href = post.commentsPermalink;
  const cid = ReferralCampaignKey.SharePost;
  const { getShortUrl } = useGetShortUrl();
  const [copying, copyLink] = useCopyPostLink();
  const { logEvent } = useLogContext();
  const { openModal } = useLazyModal();
  const { logOpts } = useContext(ActiveFeedContext);
  const { squads } = useAuthContext();

  const shareableSquadsCount = useMemo(
    () => getShareableSquads(squads).length,
    [squads],
  );
  const squadOptionsCount = shareableSquadsCount || 1;
  const totalOptionsCount = fixedOptions + squadOptionsCount;
  const shouldShowToggle = totalOptionsCount > maxVisibleOptions;

  const logShareEvent = (provider: ShareProvider) =>
    logEvent(
      postLogEvent(LogEvent.SharePost, post, {
        extra: { provider, origin: Origin.ShareBar },
        ...(logOpts && logOpts),
      }),
    );

  const onClick = async (provider: ShareProvider) => {
    logShareEvent(provider);

    const shortLink = await getShortUrl(href, cid);
    const shareLink = getShareLink({
      provider,
      link: shortLink,
      text: post?.title || post?.sharedPost?.title,
    });
    window.open(shareLink, '_blank');
  };

  const logAndCopyLink = async () => {
    const shortLink = await getShortUrl(href, cid);
    copyLink({ link: shortLink });
    logShareEvent(ShareProvider.CopyLink);
  };

  const onShareToSquad = (squad: Squad) => {
    logEvent(postLogEvent(LogEvent.StartShareToSquad, post));
    const postToShare = getPostToShare(post);
    openModal({
      type: LazyModal.SmartComposer,
      props: {
        initialUrl: postToShare.permalink,
        preview: postToShare,
        initialSquadId: squad.id,
        onPosted: () => logEvent(postLogEvent(LogEvent.ShareToSquad, post)),
      },
    });
  };

  return (
    <WidgetContainer className="hidden flex-col !border-0 p-3 laptop:flex">
      <h4 className="mb-4 font-bold text-text-primary typo-callout">
        Would you recommend this post?
      </h4>
      <div className="grid grid-cols-4 gap-2 gap-y-4">
        {/* Ordered by how many people complete a share from each option
            (last 90 days). Slack goes after the fold: most clicks hit
            "connect a workspace" and only a few go on to share. */}
        <SocialShareButton
          size={ButtonSize.Medium}
          variant={ButtonVariant.Tertiary}
          onClick={logAndCopyLink}
          pressed={copying}
          icon={
            <CopyIcon
              className={copying ? 'text-accent-avocado-default' : undefined}
              secondary={copying}
            />
          }
          label={copying ? 'Copied!' : 'Copy link'}
        />
        {post.summary ? (
          // Image snapshots are the most used share after copy link, and the
          // card credits daily.dev wherever it is pasted (LinkedIn, X, Slack).
          <div className="group flex w-16 flex-col items-center">
            <TextSnapshotButton
              ariaLabel="Share the TLDR as an image"
              className=""
              filename={`daily-summary-${post.id}`}
              origin={Origin.ShareBar}
              post={post}
              size={ButtonSize.Medium}
              text={post.summary}
              variant={ButtonVariant.Tertiary}
            >
              <ShareText
                aria-hidden
                className="mt-1.5 max-w-16 text-center transition-colors typo-caption1 group-hover:text-text-primary"
                onClick={(event) =>
                  event.currentTarget.parentElement
                    ?.querySelector('button')
                    ?.click()
                }
              >
                Snapshot
              </ShareText>
            </TextSnapshotButton>
          </div>
        ) : (
          <SocialShareButton
            size={ButtonSize.Medium}
            variant={ButtonVariant.Tertiary}
            icon={<LinkedInIcon />}
            onClick={() => onClick(ShareProvider.LinkedIn)}
            label="LinkedIn"
          />
        )}
        <SocialShareButton
          size={ButtonSize.Medium}
          variant={ButtonVariant.Tertiary}
          icon={<TwitterIcon />}
          onClick={() => onClick(ShareProvider.Twitter)}
          label="X"
        />
        <SocialShareButton
          size={ButtonSize.Medium}
          variant={ButtonVariant.Tertiary}
          icon={<WhatsappIcon secondary />}
          className="text-white"
          onClick={() => onClick(ShareProvider.WhatsApp)}
          label="WhatsApp"
        />
        <SlackShareButton
          post={post}
          origin={Origin.ShareBar}
          size={ButtonSize.Medium}
          variant={ButtonVariant.Tertiary}
        />
        <SquadsToShare
          size={ButtonSize.Medium}
          squadAvatarSize={ProfileImageSize.Large}
          maxItems={isExpanded ? undefined : maxVisibleSquadsWhenCollapsed}
          onClick={(_, squad) => onShareToSquad(squad)}
        />
      </div>
      {shouldShowToggle && (
        <Button
          className="mt-3 w-full"
          onClick={() => setIsExpanded((expanded) => !expanded)}
          size={ButtonSize.Small}
          variant={ButtonVariant.Subtle}
        >
          {isExpanded ? 'Show fewer options' : 'Show more options'}
        </Button>
      )}
    </WidgetContainer>
  );
}
