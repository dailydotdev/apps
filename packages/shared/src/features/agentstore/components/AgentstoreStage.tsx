import type { ReactElement, ReactNode } from 'react';
import React from 'react';
import classNames from 'classnames';
import LogoIcon from '../../../svg/LogoIcon';
import { getTeamPicture } from '../chatApps';
import styles from './agentstore.module.css';

const team = [
  { name: 'design', className: 'hidden h-36 -mr-4 laptop:block' },
  { name: 'sales', className: 'h-24 -mr-3 tablet:h-44 tablet:-mr-6' },
  { name: 'marketing', className: 'z-1 h-36 tablet:h-60' },
  { name: 'games', className: 'h-24 -ml-3 tablet:h-44 tablet:-ml-6' },
  { name: 'ideas', className: 'hidden h-36 -ml-4 laptop:block' },
];

/** The Agents at their desks, the one in the middle closest to you. */
const Team = (): ReactElement => (
  <div aria-hidden className="flex items-end justify-center">
    {team.map(({ name, className }) => (
      <img
        key={name}
        src={getTeamPicture(name)}
        alt=""
        className={classNames('relative w-auto shrink-0', className)}
      />
    ))}
  </div>
);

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
}): ReactElement => (
  <main
    className={classNames(
      styles.page,
      'flex min-h-screen flex-col items-center p-4 tablet:p-8',
    )}
  >
    <span className="flex items-center gap-2 font-bold typo-body">
      <LogoIcon className={{ container: 'h-4 w-auto' }} />
      Agentstore
    </span>
    <div className="my-auto flex w-full flex-col items-center gap-5 pt-3 tablet:gap-7 tablet:py-4">
      {top ?? <Team />}
      <h1 className="max-w-[44rem] text-balance text-center font-black typo-mega3 tablet:typo-giga2">
        {title}
      </h1>
      {children}
    </div>
  </main>
);
