import type { ReactElement } from 'react';
import React from 'react';
import { DevCardContainer } from './DevCardContainer';
import { devCardBoxShadow, DevCardType } from './common';
import { DevCardStats } from './DevCardStats';
import { DevCardFooter } from './DevCardFooter';
import Logo from '../../Logo';
import type { UseDevCard } from '../../../hooks/profile/useDevCard';

export function DevCardTwitterCover({
  devcard,
  coverImage,
}: Pick<UseDevCard, 'devcard' | 'coverImage'>): ReactElement | null {
  if (!devcard?.user || !devcard.theme) {
    return null;
  }

  const { user, theme, articlesRead = 0, sources = [], tags = [] } = devcard;

  return (
    <div
      className="flex w-[62.5rem] flex-row justify-end bg-cover px-20 py-12"
      style={{ backgroundImage: `url(${coverImage})` }}
    >
      <div className="flex flex-col items-center">
        <DevCardContainer theme={theme} className="max-w-[21.25rem]">
          <div
            className="flex w-full flex-col-reverse items-center gap-4 rounded-24 p-3"
            style={{ boxShadow: devCardBoxShadow }}
          >
            <DevCardStats
              user={user}
              articlesRead={articlesRead}
              maxStreak={devcard.streak?.max}
            />
            <DevCardFooter
              shouldShowLogo={false}
              theme={theme}
              type={DevCardType.Compact}
              sources={sources}
              tags={tags}
            />
          </div>
        </DevCardContainer>
        <p className="mt-5 flex flex-row gap-1 text-center typo-callout">
          Based on my activity on <Logo />
        </p>
      </div>
    </div>
  );
}
