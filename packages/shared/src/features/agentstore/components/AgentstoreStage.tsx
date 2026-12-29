import type { ReactElement, ReactNode } from 'react';
import React, { useEffect } from 'react';
import classNames from 'classnames';
import {
  ThemeMode,
  useSettingsContext,
} from '../../../contexts/SettingsContext';
import { agentstoreBg } from '../../../styles/custom';
import {
  fontUrl,
  logoPicture,
  teamPhonePicture,
  teamPicture,
} from '../chatApps';
import { useTeamMotion } from '../hooks/useTeamMotion';
import styles from './agentstore.module.css';

/** In the page and not in a stylesheet, which would look for it on the CDN. */
const fontFace = `@font-face {
  font-family: 'Plus Jakarta Sans';
  src: url('${fontUrl}') format('woff2');
  font-weight: 200 800;
  font-display: swap;
}`;

/**
 * Phones get a tight group above the headline, which leaves the buttons near
 * the thumb. Larger screens get the whole row along the bottom edge, with
 * the headline in the middle of the screen as long as it clears the Agents.
 */
const Team = (): ReactElement => {
  const ref = useTeamMotion();

  return (
    <picture className="relative order-1 my-auto flex w-full justify-center pt-2 tablet:order-2 tablet:my-0 tablet:grow tablet:basis-0 tablet:items-end tablet:pb-6 tablet:pt-11">
      <source media="(min-width: 656px)" srcSet={teamPicture} />
      <img
        ref={ref}
        src={teamPhonePicture}
        alt=""
        className="h-auto max-h-[42dvh] w-full object-contain tablet:max-h-[44dvh] tablet:w-4/5"
      />
    </picture>
  );
};

/** The one screen every Agentstore page is. */
export const AgentstoreStage = ({
  title,
  top,
  children,
}: {
  title: ReactNode;
  /** Stands above the headline in place of the Agents. */
  top?: ReactNode;
  children?: ReactNode;
}): ReactElement => {
  const { applyThemeMode } = useSettingsContext();

  // The store is light for everyone, whichever theme they use
  useEffect(() => {
    applyThemeMode(ThemeMode.Light);

    return () => applyThemeMode();
  }, [applyThemeMode]);

  return (
    <main
      style={{ background: agentstoreBg }}
      className={classNames(
        'flex min-h-[100dvh] flex-col items-center overflow-hidden pt-4 tablet:pt-8',
        styles.page,
      )}
    >
      <style>{fontFace}</style>
      <header className={classNames(!top && 'tablet:grow tablet:basis-0')}>
        <span className="flex items-center gap-2 font-bold tracking-[-0.03em] typo-title3 tablet:gap-3 tablet:typo-title1">
          <img
            src={logoPicture}
            alt="daily.dev"
            className="h-5 w-auto tablet:h-7"
          />
          Agent Store
        </span>
      </header>
      {!top && <Team />}
      <div
        className={classNames(
          'order-2 flex w-full flex-col items-center gap-5 px-4 pb-6 pt-3 tablet:order-1 tablet:my-auto tablet:gap-7 tablet:px-8 tablet:pb-0',
          !!top && 'my-auto',
        )}
      >
        {top}
        <h1 className="w-full max-w-[72rem] text-balance break-words text-center font-bold tracking-[-0.045em] typo-mega3 tablet:typo-giga2 laptop:typo-giga1">
          {title}
        </h1>
        {children}
      </div>
    </main>
  );
};
