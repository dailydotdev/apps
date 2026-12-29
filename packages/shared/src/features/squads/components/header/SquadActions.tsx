import type { MouseEvent, ReactElement } from 'react';
import React from 'react';
import classNames from 'classnames';
import { useRouter } from 'next/router';
import { SourcePermissions } from '../../../../graphql/sources';
import { verifyPermission } from '../../../../graphql/squads';
import {
  Button,
  ButtonIconPosition,
  ButtonSize,
  ButtonVariant,
} from '../../../../components/buttons/Button';
import {
  BellIcon,
  LinkIcon,
  OpenLinkIcon,
  SearchIcon,
  SettingsIcon,
  TourIcon,
} from '../../../../components/icons';
import { Tooltip } from '../../../../components/tooltip/Tooltip';
import { SquadActionButton } from '../../../../components/squads/SquadActionButton';
import { BoostSourceButton } from '../../../boost/BoostSourceButton';
import { useActiveModal, useLazyModal } from '../../../../hooks/useLazyModal';
import { LazyModal } from '../../../../components/modals/common/types';
import { useShareOrCopyLink } from '../../../../hooks/useShareOrCopyLink';
import { useSpotlight } from '../../../../components/spotlight/SpotlightContext';
import { LogEvent, Origin } from '../../../../lib/log';
import { ReferralCampaignKey } from '../../../../lib/referral';
import { useSquadPageContext } from '../../SquadPageContext';
import { isJoinedViewer, SquadViewer } from '../../lib/viewer';
import { getSquadManageUrl, SquadManageSection } from '../../lib/routes';
import { getSquadSpotlightSource } from '../../lib/spotlight';
import { getSquadShareText } from '../widgets/SquadShareWidget';
import { SquadOptionsMenu } from './SquadOptionsMenu';
import { useLogContext } from '../../../../contexts/LogContext';
import type { SquadBrandingButton } from '../../../../graphql/squadBranding';
import { useSquadBranding } from '../../hooks/useSquadBranding';
import { getBrandButtonStyle, getBrandColor } from '../../lib/branding';
import { canSetSquadButton } from '../../lib/features';
import { isCompanyPage } from '../../lib/companyPage';
import { squadLinkRel } from '../../lib/links';
import { useMobileAppHeader } from '../../../getApp/hooks/useMobileAppHeader';
import { ShellSquare } from '../../../../components/shell/ShellSquare';
import { useIsPhone } from '../../../../hooks/useViewSize';
import { IconSize } from '../../../../components/Icon';

const useSquadShare = () => {
  const { squad } = useSquadPageContext();

  return useShareOrCopyLink({
    link: squad.permalink,
    text: getSquadShareText(squad),
    cid: ReferralCampaignKey.ShareSource,
    logObject: (provider) => ({
      event_name: LogEvent.ShareSource,
      target_id: squad.id,
      extra: JSON.stringify({ provider, origin: Origin.SquadPage }),
    }),
  });
};

/**
 * A verified squad's own button (Manage › Branding), in its brand colour.
 * Members see it where Join was; Leave stays in the options menu.
 */
const SquadHeaderButton = ({
  button,
  color,
  size,
  className,
}: {
  button: SquadBrandingButton;
  color: string | null;
  size: ButtonSize;
  className?: string;
}): ReactElement => {
  const { squad } = useSquadPageContext();
  const { logEvent } = useLogContext();

  return (
    <Button
      tag="a"
      href={button.url}
      target="_blank"
      rel={squadLinkRel}
      variant={ButtonVariant.Primary}
      size={size}
      icon={<OpenLinkIcon />}
      iconPosition={ButtonIconPosition.Right}
      className={className}
      style={color ? getBrandButtonStyle(color) : undefined}
      onClick={() =>
        logEvent({
          event_name: LogEvent.ClickSquadHeaderButton,
          target_id: squad.id,
          extra: JSON.stringify({ origin: Origin.SquadPage, url: button.url }),
        })
      }
    >
      {button.label}
    </Button>
  );
};

/**
 * The Join slot: visitors see Join Squad. Once joined, a verified squad's
 * header button takes its place; without one, members see Joined as before.
 */
const SquadJoinButton = ({
  size,
  className,
  joinCopy,
}: {
  size: ButtonSize;
  className?: string;
  joinCopy?: string;
}): ReactElement | null => {
  const { squad, viewer, isPreviewing } = useSquadPageContext();
  const branding = useSquadBranding(squad);
  const headerButton = branding?.button;

  if (
    !isPreviewing &&
    isJoinedViewer(viewer) &&
    canSetSquadButton(squad) &&
    headerButton?.enabled &&
    headerButton.label &&
    headerButton.url
  ) {
    return (
      <SquadHeaderButton
        button={headerButton}
        color={getBrandColor(branding)}
        size={size}
        className={className}
      />
    );
  }

  if (
    viewer === SquadViewer.Admin ||
    (!squad.public && !isJoinedViewer(viewer))
  ) {
    return null;
  }

  // The preview renders the visitor's button without letting staff act on it.
  if (isPreviewing) {
    return (
      <Button variant={ButtonVariant.Primary} size={size} className={className}>
        Join Squad
      </Button>
    );
  }

  return (
    <SquadActionButton
      alwaysShow
      squad={squad}
      origin={Origin.SquadPage}
      size={size}
      className={{ button: className }}
      copy={{ leave: 'Joined', ...(joinCopy && { join: joinCopy }) }}
      buttonVariants={[ButtonVariant.Primary, ButtonVariant.Subtle]}
    />
  );
};

const canBoost = (
  squad: ReturnType<typeof useSquadPageContext>['squad'],
): boolean =>
  squad.public &&
  verifyPermission(squad, SourcePermissions.BoostSquad) &&
  // A company page leads with its first post, which gets a free boost
  !(isCompanyPage(squad) && !squad.flags?.totalPosts);

export const SquadActions = (): ReactElement => {
  const router = useRouter();
  const { squad, viewer } = useSquadPageContext();
  const { openModal } = useLazyModal();
  const modal = useActiveModal();
  const { openWithSource } = useSpotlight();
  const [, onShare] = useSquadShare();
  const isAdminView = viewer === SquadViewer.Admin;
  const canEdit = verifyPermission(squad, SourcePermissions.Edit);
  const isPhone = useIsPhone();
  // A phone has no Manage side menu, so the gear opens the list of sections;
  // Details alone would leave the rest unreachable.
  const editUrl = isPhone
    ? getSquadManageUrl(squad.handle)
    : getSquadManageUrl(squad.handle, SquadManageSection.Details);

  return (
    <div className="flex items-center gap-2 pb-1">
      {canEdit && (
        <Tooltip content="Squad settings">
          <Button
            tag="a"
            href={editUrl}
            variant={ButtonVariant.Subtle}
            size={ButtonSize.Small}
            icon={<SettingsIcon />}
            aria-label="Squad settings"
            onClick={(event: MouseEvent) => {
              event.preventDefault();
              router.push(editUrl);
            }}
          />
        </Tooltip>
      )}
      {isJoinedViewer(viewer) && (
        <Tooltip content="Squad notifications settings">
          <Button
            variant={ButtonVariant.Subtle}
            size={ButtonSize.Small}
            icon={
              <BellIcon
                secondary={modal?.type === LazyModal.SquadNotifications}
              />
            }
            aria-label="Squad notifications settings"
            onClick={() =>
              openModal({
                type: LazyModal.SquadNotifications,
                props: { squad },
              })
            }
          />
        </Tooltip>
      )}
      <span className={classNames('flex', isAdminView && 'hidden tablet:flex')}>
        <Tooltip content="Share">
          <Button
            variant={ButtonVariant.Subtle}
            size={ButtonSize.Small}
            icon={<LinkIcon />}
            aria-label="Share"
            onClick={onShare}
          />
        </Tooltip>
      </span>
      {!isPhone && (
        <span className="hidden tablet:contents">
          <Tooltip content={`Search ${squad.name}`}>
            <Button
              variant={ButtonVariant.Subtle}
              size={ButtonSize.Small}
              icon={<SearchIcon />}
              aria-label={`Search ${squad.name}`}
              onClick={() => openWithSource(getSquadSpotlightSource(squad))}
            />
          </Tooltip>
          <SquadOptionsMenu />
        </span>
      )}
      {canBoost(squad) && (
        <span className="hidden tablet:flex">
          <BoostSourceButton
            squad={squad}
            buttonProps={{ size: ButtonSize.Small }}
          />
        </span>
      )}
      <span className="hidden tablet:flex">
        <SquadJoinButton size={ButtonSize.Small} />
      </span>
    </div>
  );
};

export const SquadBlockActions = ({
  showsJoin = false,
}: {
  // Join follows the reader into the block once the hero has left the
  // screen; members and visitors signing in have nothing to join here.
  showsJoin?: boolean;
}): ReactElement => {
  const { squad, viewer } = useSquadPageContext();
  const { openWithSource } = useSpotlight();
  const isMobileAppHeader = useMobileAppHeader();
  const joins = showsJoin && !isMobileAppHeader && !isJoinedViewer(viewer);

  return (
    <>
      <ShellSquare
        aria-label={`Search ${squad.name}`}
        onClick={() => openWithSource(getSquadSpotlightSource(squad))}
      >
        <SearchIcon size={IconSize.Small} />
      </ShellSquare>
      {!isMobileAppHeader && (
        <SquadOptionsMenu
          variant={ButtonVariant.Tertiary}
          className="shell-material !size-[2.375rem] !rounded-14 !p-0"
        />
      )}
      {joins && (
        <SquadJoinButton
          size={ButtonSize.Small}
          className="shell-hit relative !h-[2.375rem] !rounded-14"
          joinCopy="Join"
        />
      )}
    </>
  );
};

/** On phones the primary actions leave the icon row for full width buttons. */
export const SquadPhoneActions = (): ReactElement => {
  const { squad, viewer, isViewerKnown } = useSquadPageContext();
  const [, onShare] = useSquadShare();
  const { openModal } = useLazyModal();
  const isMobileAppHeader = useMobileAppHeader();

  if (!isViewerKnown || viewer !== SquadViewer.Admin) {
    return (
      <div className="mt-4 flex flex-col gap-2 empty:hidden tablet:hidden">
        <SquadJoinButton size={ButtonSize.Medium} className="w-full" />
        {isMobileAppHeader && (
          <Button
            variant={ButtonVariant.Tertiary}
            size={ButtonSize.Medium}
            icon={<TourIcon />}
            onClick={() => openModal({ type: LazyModal.SquadTour })}
          >
            Learn how Squads work
          </Button>
        )}
      </div>
    );
  }

  return (
    <div className="mt-4 flex flex-col gap-2 tablet:hidden">
      <SquadJoinButton size={ButtonSize.Medium} className="w-full" />
      <div
        className={classNames('grid gap-2', canBoost(squad) && 'grid-cols-2')}
      >
        {canBoost(squad) && (
          <BoostSourceButton
            squad={squad}
            buttonProps={{
              variant: ButtonVariant.Subtle,
              color: undefined,
              size: ButtonSize.Medium,
              className: 'w-full',
            }}
          />
        )}
        <Button
          variant={ButtonVariant.Subtle}
          size={ButtonSize.Medium}
          className="w-full"
          onClick={onShare}
        >
          Share page
        </Button>
      </div>
    </div>
  );
};
