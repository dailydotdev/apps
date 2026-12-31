import type { ReactElement, ReactNode } from 'react';
import React from 'react';
import Head from 'next/head';
import classNames from 'classnames';
import { agentstoreBg } from '../../../styles/custom';
import { logoPicture, teamPhonePicture, teamPicture } from '../chatApps';
import { useLightPage } from '../hooks/useLightPage';
import { useTeamMotion } from '../hooks/useTeamMotion';
import styles from './agentstore.module.css';

/**
 * Phones get a tight group above the headline, in whatever room the words and
 * the buttons leave, so those stay on the first screen. Larger screens get the
 * whole row along the bottom edge, with the headline in the middle of the
 * screen as long as it clears the Agents.
 */
const Team = (): ReactElement => {
  const ref = useTeamMotion();

  return (
    <picture className="relative order-1 my-auto flex max-h-[42dvh] min-h-32 w-full grow basis-0 justify-center tablet:order-2 tablet:my-0 tablet:max-h-none tablet:min-h-[auto] tablet:items-end tablet:pb-6 tablet:pt-11">
      <source
        media={teamPicture.media}
        srcSet={teamPicture.src}
        width={teamPicture.width}
        height={teamPicture.height}
      />
      <img
        ref={ref}
        src={teamPhonePicture.src}
        width={teamPhonePicture.width}
        height={teamPhonePicture.height}
        alt=""
        className="absolute inset-0 size-full object-contain tablet:static tablet:h-auto tablet:max-h-[44dvh] tablet:w-4/5"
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
  useLightPage();

  return (
    <main
      style={{ background: agentstoreBg }}
      className={classNames(
        'flex min-h-[100dvh] flex-col items-center overflow-hidden pt-4 tablet:pt-8',
        styles.page,
      )}
    >
      <Head>
        <meta name="theme-color" content={agentstoreBg} />
      </Head>
      <header className={classNames(!top && 'tablet:grow tablet:basis-0')}>
        <span className="flex items-center gap-2 font-bold tracking-[-0.03em] typo-title3 tablet:gap-3 tablet:typo-title1">
          <img
            src={logoPicture.src}
            width={logoPicture.width}
            height={logoPicture.height}
            alt="daily.dev"
            className="h-5 w-auto tablet:h-7"
          />
          Agentstore
        </span>
      </header>
      {!top && <Team />}
      <div
        className={classNames(
          'order-2 flex w-full flex-col items-center gap-5 px-4 pb-6 tablet:order-1 tablet:my-auto tablet:gap-7 tablet:px-8 tablet:pb-0',
          top ? 'my-auto pt-8' : 'pt-3',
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
