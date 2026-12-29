import type { ReactElement } from 'react';
import React from 'react';
import classNames from 'classnames';
import { useRouter } from 'next/router';
import { Button, ButtonSize, ButtonVariant } from '../../buttons/Button';
import { ShieldCheckIcon, ShieldIcon, ShieldWarningIcon } from '../../icons';
import {
  useClickbaitShieldAccess,
  useClickbaitTries,
  useViewSize,
  ViewSize,
} from '../../../hooks';
import { useLazyModal } from '../../../hooks/useLazyModal';
import { LazyModal } from '../../modals/common/types';

import { useSmartTitle } from '../../../hooks/post/useSmartTitle';
import type { Post } from '../../../graphql/posts';
import { FeedSettingsMenu } from '../../feeds/FeedSettings/types';
import { webappUrl } from '../../../lib/constants';
import { useAuthContext } from '../../../contexts/AuthContext';
import { Tooltip } from '../../tooltip/Tooltip';
import { Typography, TypographyType } from '../../typography/Typography';
import { PostUpgradeToPlus } from '../../plus/PostUpgradeToPlus';
import { TargetId } from '../../../lib/log';
import { AuthTriggers } from '../../../lib/auth';
import { useClickbaitShieldExposure } from '../../../hooks/useClickbaitShieldExposure';

export const PostClickbaitShield = ({ post }: { post: Post }): ReactElement => {
  const { openModal } = useLazyModal();
  const { hasAccess } = useClickbaitShieldAccess();
  // Rendered only for clickbait titles, which is where the arms differ
  useClickbaitShieldExposure();
  const { fetchSmartTitle, fetchedSmartTitle, shieldActive } =
    useSmartTitle(post);
  const isMobile = useViewSize(ViewSize.MobileL);
  const router = useRouter();
  const { user, showLogin } = useAuthContext();
  const { hasUsedFreeTrial, triesLeft } = useClickbaitTries();

  if (!hasAccess) {
    return (
      <>
        <div
          className={classNames(
            'mt-4 flex flex-wrap items-center text-text-tertiary typo-callout',
            !fetchedSmartTitle &&
              'rounded-12 border border-border-subtlest-tertiary px-3 py-2',
          )}
        >
          <Button
            className="relative mr-2 cursor-auto font-normal"
            aria-label="Clickbait Shield"
            size={ButtonSize.XSmall}
            icon={
              fetchedSmartTitle ? (
                <ShieldCheckIcon className="text-status-success" />
              ) : (
                <ShieldWarningIcon
                  className={
                    hasUsedFreeTrial
                      ? 'text-accent-ketchup-default'
                      : 'text-accent-cheese-default'
                  }
                />
              )
            }
          />
          <div className="inline flex-1">
            {fetchedSmartTitle ? (
              <>This title was optimized with Clickbait Shield</>
            ) : (
              <Typography type={TypographyType.Callout}>
                This title could be clearer and more informative.
                <Button
                  size={ButtonSize.XSmall}
                  variant={ButtonVariant.Option}
                  tag="a"
                  role="button"
                  className="!underline hover:!bg-transparent"
                  onClick={async () => {
                    if (!user) {
                      showLogin({
                        trigger: AuthTriggers.MainButton,
                        options: { isLogin: false },
                      });
                      return;
                    }

                    if (!hasUsedFreeTrial) {
                      await fetchSmartTitle();
                      return;
                    }

                    if (isMobile) {
                      openModal({
                        type: LazyModal.ClickbaitShield,
                      });
                    } else {
                      if (!user) {
                        throw new Error(
                          'PostClickbaitShield requires an authenticated user to edit feed settings',
                        );
                      }

                      router.push(
                        `${webappUrl}feeds/${user.id}/edit?dview=${FeedSettingsMenu.AI}`,
                      );
                    }
                  }}
                >
                  {!user && 'Sign up to try Clickbait Shield'}
                  {!!user &&
                    (hasUsedFreeTrial
                      ? 'Enable Clickbait Shield.'
                      : 'Try out Clickbait Shield')}
                </Button>
                {!user && 'for free.'}
                {!!user &&
                  triesLeft > 0 &&
                  `for free (${triesLeft} uses left this month).`}
              </Typography>
            )}
          </div>
        </div>
        {fetchedSmartTitle && (
          <PostUpgradeToPlus
            className="mt-6"
            targetId={TargetId.ClickbaitShield}
            title="Want to automatically optimize titles across your feed?"
          >
            Clickbait Shield uses AI to automatically optimize post titles by
            fixing common problems like clickbait, lack of clarity, and overly
            promotional language.
            <br />
            <br />
            The result is clearer, more informative titles that help you quickly
            find the content you actually need.
          </PostUpgradeToPlus>
        )}
      </>
    );
  }

  return (
    <Tooltip
      className="max-w-70 text-left !typo-subhead"
      content={
        shieldActive
          ? 'Click to see the original title'
          : 'Click to see the optimized title'
      }
    >
      <Button
        className="relative mr-2 mt-4 !justify-start text-left font-normal"
        size={ButtonSize.Small}
        icon={
          shieldActive ? (
            <ShieldCheckIcon className="text-status-success" />
          ) : (
            <ShieldIcon />
          )
        }
        iconSecondaryOnHover
        onClick={fetchSmartTitle}
      >
        {shieldActive ? 'Optimized title' : 'Clickbait Shield disabled'}
      </Button>
    </Tooltip>
  );
};
