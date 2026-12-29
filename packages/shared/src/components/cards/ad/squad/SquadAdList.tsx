import type { ReactElement } from 'react';
import React, { useEffect } from 'react';
import { useInView } from 'react-intersection-observer';
import FeedItemContainer from '../../common/list/FeedItemContainer';
import type { SquadAdFeedProps } from './common';
import { useSquadAd } from './common';
import { Image } from '../../../image/Image';
import {
  Typography,
  TypographyColor,
  TypographyType,
} from '../../../typography/Typography';
import { Separator } from '../../common/common';
import { HorizontalSeparator } from '../../../utilities';
import { ProfileImageSize, ProfilePicture } from '../../../ProfilePicture';
import { AdPixel } from '../common/AdPixel';
import { AdSlot } from '../common/AdSlot';
import { AdViewability } from '../common/AdViewability';
import { Tooltip } from '../../../tooltip/Tooltip';
import { CardLink } from '../../common/Card';
import Link from '../../../utilities/Link';
import { SquadOptionsButton } from '../../common/SquadOptionsButton';
import { SquadAdStat } from './SquadAdStat';
import { SquadFeedStats } from './SquadFeedStats';
import { SquadAdAction } from './SquadAdAction';
import { useScrambler } from '../../../../hooks/useScrambler';
import { pluralize } from '../../../../lib/strings';
import { storeSquadBoostClick } from '../../../../features/monetization/squadBoostClick';

export function SquadAdList({
  item,
  onClickAd,
  onMount,
  onViewable,
}: SquadAdFeedProps): ReactElement {
  const { source } = item.ad.data;
  const { squad, campaign, members, shouldShowAction, onJustJoined } =
    useSquadAd({ ad: item.ad });
  const { ref, inView } = useInView({ triggerOnce: true });
  const promotedText = useScrambler('Promoted');
  const promotedByTooltip = useScrambler(
    `Promoted by @${campaign?.user?.username}`,
  );

  useEffect(() => {
    if (!inView) {
      return;
    }

    onMount?.();
  }, [inView, onMount]);

  return (
    <AdSlot ad={item.ad}>
      {(slotProps) => (
        <FeedItemContainer
          data-testid="adItem"
          domProps={{ ...slotProps, className: 'flex flex-col gap-4 group' }}
          ref={ref}
        >
          <Link href={source.permalink}>
            <CardLink
              aria-label={source.name}
              href={source.permalink}
              onClick={() => {
                onClickAd();
                storeSquadBoostClick(item.ad);
              }}
            />
          </Link>
          {item.ad?.pixel && (
            // Out of flow: as a flex child the pixel would add a gap above the
            // header and push the card's content below its neighbours.
            <span className="absolute bottom-0 left-0">
              <AdPixel ad={item.ad} />
            </span>
          )}
          <AdViewability
            ad={item.ad}
            onViewable={(data) => onViewable?.(data)}
          />
          <div className="mb-2 flex w-full flex-row gap-2">
            <Image src={source.image} className="h-10 w-10 rounded-max" />
            <div className="flex flex-col gap-1">
              <Typography bold type={TypographyType.Footnote}>
                {source.name}
              </Typography>
              <Typography
                type={TypographyType.Footnote}
                color={TypographyColor.Tertiary}
              >
                <Tooltip content={promotedByTooltip}>
                  <button
                    type="button"
                    disabled
                    className="relative text-action-comment-default"
                  >
                    <strong>{promotedText}</strong>
                  </button>
                </Tooltip>
                <Separator />@{source.handle}
              </Typography>
            </div>
            <SquadOptionsButton squad={source} className="ml-auto" />
          </div>
          <Typography type={TypographyType.Callout} className="line-clamp-5">
            {source.description}
          </Typography>
          <HorizontalSeparator />
          <div className="flex flex-row flex-wrap items-center gap-y-1">
            {members?.slice(0, 3).map(({ user }, index) => (
              <ProfilePicture
                className={index > 0 && '-ml-2'}
                size={ProfileImageSize.Small}
                key={user.id}
                user={user}
              />
            ))}
            <SquadAdStat
              className="ml-2"
              label={pluralize('member', source.membersCount)}
              value={source.membersCount}
            />
            <Separator className="text-text-tertiary" />
            <SquadFeedStats source={source} />
          </div>
          <SquadAdAction
            squad={squad}
            onJustJoined={() => onJustJoined(true)}
            shouldShowAction={shouldShowAction}
            className="relative w-full tablet:max-w-52"
          />
        </FeedItemContainer>
      )}
    </AdSlot>
  );
}
