import type { ReactElement, ReactNode } from 'react';
import React from 'react';
import classNames from 'classnames';
import Link from '@dailydotdev/shared/src/components/utilities/Link';
import {
  Typography,
  TypographyColor,
  TypographyType,
} from '@dailydotdev/shared/src/components/typography/Typography';
import {
  ProfileImageSize,
  ProfilePicture,
} from '@dailydotdev/shared/src/components/ProfilePicture';
import type { IconProps } from '@dailydotdev/shared/src/components/Icon';
import { IconSize } from '@dailydotdev/shared/src/components/Icon';
import { GitHubIcon } from '@dailydotdev/shared/src/components/icons/GitHub';
import { GitLabIcon } from '@dailydotdev/shared/src/components/icons/GitLab';
import { BitbucketIcon } from '@dailydotdev/shared/src/components/icons/Bitbucket';
import { CodebergIcon } from '@dailydotdev/shared/src/components/icons/Codeberg';
import { SourceIcon } from '@dailydotdev/shared/src/components/icons/Source';
import { PlusUserBadge } from '@dailydotdev/shared/src/components/PlusUserBadge';
import { ReputationUserBadge } from '@dailydotdev/shared/src/components/ReputationUserBadge';
import { VerifiedCompanyUserBadge } from '@dailydotdev/shared/src/components/VerifiedCompanyUserBadge';
import type { Plugin } from '@dailydotdev/shared/src/graphql/plugins';
import { getMarketplacePluginUrl } from '@dailydotdev/shared/src/graphql/plugins';
import { useLogContext } from '@dailydotdev/shared/src/contexts/LogContext';
import { LogEvent, Origin, TargetType } from '@dailydotdev/shared/src/lib/log';
import { PluginUpvoteButton } from './PluginUpvoteButton';
import { PluginAwardButton } from './PluginAwardButton';
import { PluginShareActions } from './PluginShareActions';

export const getPluginLinkHost = (url: string): string => {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
};

const repositoryIcons: Record<string, (props: IconProps) => ReactElement> = {
  'github.com': GitHubIcon,
  'gitlab.com': GitLabIcon,
  'bitbucket.org': BitbucketIcon,
  'codeberg.org': CodebergIcon,
};

export const getPluginRepositoryIcon = (
  url: string,
): ((props: IconProps) => ReactElement) =>
  repositoryIcons[getPluginLinkHost(url)] ?? SourceIcon;

const PluginLabel = ({
  className,
  children,
}: {
  className: string;
  children: ReactNode;
}): ReactElement => (
  <Typography
    type={TypographyType.Caption1}
    bold
    className={classNames('rounded-8 px-2 py-0.5', className)}
  >
    {children}
  </Typography>
);

interface PluginCardProps {
  plugin: Plugin;
}

export const PluginCard = ({ plugin }: PluginCardProps): ReactElement => {
  const { logEvent } = useLogContext();

  return (
    <article className="relative flex flex-col gap-3 rounded-16 border border-border-subtlest-tertiary p-4 hover:bg-surface-hover">
      <Link href={getMarketplacePluginUrl(plugin.id)} prefetch={false}>
        <a
          href={getMarketplacePluginUrl(plugin.id)}
          aria-label={plugin.name}
          className="focus-outline absolute inset-0 rounded-16"
          onClick={() =>
            logEvent({
              event_name: LogEvent.ClickPluginCard,
              target_type: TargetType.Plugin,
              target_id: plugin.id,
            })
          }
        />
      </Link>
      <div className="pointer-events-none flex flex-1 flex-col gap-3">
        <div className="flex items-start justify-between gap-2">
          <Typography
            type={TypographyType.Body}
            bold
            className="line-clamp-2 min-w-0 flex-1 break-words"
          >
            {plugin.name}
          </Typography>
          <span className="flex shrink-0 gap-1">
            <PluginLabel className="bg-accent-cabbage-flat text-accent-cabbage-default">
              Plugin
            </PluginLabel>
            {plugin.hasSkillMd && (
              <PluginLabel className="bg-accent-avocado-flat text-accent-avocado-default">
                Agent skill
              </PluginLabel>
            )}
          </span>
        </div>
        <Typography
          type={TypographyType.Callout}
          color={TypographyColor.Secondary}
          className="line-clamp-3 flex-1"
        >
          {plugin.description}
        </Typography>
        <div className="flex items-center gap-2">
          <span className="flex min-w-0 shrink items-center gap-2">
            <ProfilePicture
              user={plugin.author}
              size={ProfileImageSize.XSmall}
              nativeLazyLoading
            />
            <Typography
              type={TypographyType.Footnote}
              color={TypographyColor.Tertiary}
              className="shrink truncate"
            >
              {plugin.author.name}
            </Typography>
            <PlusUserBadge
              user={plugin.author}
              size={IconSize.XSmall}
              tooltip={false}
            />
            <ReputationUserBadge user={plugin.author} />
            {!!plugin.author.companies?.length && (
              <VerifiedCompanyUserBadge user={plugin.author} />
            )}
          </span>
        </div>
        <div className="-mb-1 -ml-1 mt-1 flex items-center gap-2">
          <PluginUpvoteButton
            plugin={plugin}
            className="pointer-events-auto relative"
          />
          <PluginAwardButton
            plugin={plugin}
            className="pointer-events-auto relative"
          />
          <PluginShareActions
            plugin={plugin}
            origin={Origin.PluginCard}
            className="pointer-events-auto relative ml-auto"
          />
        </div>
      </div>
    </article>
  );
};
