import type { ReactElement, ReactNode } from 'react';
import React from 'react';
import classNames from 'classnames';
import { useRouter } from 'next/router';
import {
  Button,
  ButtonSize,
  ButtonVariant,
} from '../../../components/buttons/Button';
import { IconSize } from '../../../components/Icon';
import { ArrowIcon } from '../../../components/icons/Arrow';
import { SearchIcon } from '../../../components/icons/Search';
import { pageHeaderClassName } from '../../../components/layout/PageHeader';
import {
  ProfileImageSize,
  ProfilePicture,
} from '../../../components/ProfilePicture';
import { ShellPage } from '../../../components/shell/ShellPageContext';
import { ShellRow, ShellRowKind } from '../../../components/shell/ShellRow';
import { ShellSquare } from '../../../components/shell/ShellSquare';
import { SquadDirectoryNavbarItem } from '../../../components/squads/layout/SquadDirectoryNavbarItem';
import Link from '../../../components/utilities/Link';
import { useAuthContext } from '../../../contexts/AuthContext';
import type { AgentstoreCategoryId } from '../graphql';
import {
  agentstoreCategories,
  agentstoreUrl,
  getAgentstoreCategoryUrl,
  getAgentstoreSearchUrl,
  myAgentsUrl,
} from '../lib';

const tabs: {
  id: AgentstoreCategoryId | 'home';
  label: string;
  path: string;
}[] = [
  { id: 'home', label: 'Discover', path: agentstoreUrl },
  ...agentstoreCategories.map(({ id, label }) => ({
    id,
    label,
    path: getAgentstoreCategoryUrl(id),
  })),
];

/** The store's tabs: search, every category and what you have. */
export const AgentstoreHeader = ({
  active,
}: {
  active?: AgentstoreCategoryId | 'home' | 'yours';
}): ReactElement => {
  const { user } = useAuthContext();

  return (
    <>
      <header
        className={classNames(
          pageHeaderClassName,
          'sticky top-0 z-3 !hidden gap-4 bg-background-default !py-0 tablet:!flex',
        )}
      >
        <Link href={getAgentstoreSearchUrl()} passHref>
          <Button
            tag="a"
            size={ButtonSize.Small}
            variant={ButtonVariant.Tertiary}
            icon={<SearchIcon />}
            aria-label="Search Agents"
          />
        </Link>
        <nav aria-label="Agentstore" className="min-w-0 flex-1">
          <ul className="no-scrollbar flex gap-2 overflow-x-auto">
            {tabs.map(({ id, label, path }) => (
              <SquadDirectoryNavbarItem
                key={id}
                buttonSize={ButtonSize.Small}
                isActive={id === active}
                label={label}
                ariaLabel={label}
                path={path}
                elementProps={{ className: 'shrink-0' }}
              />
            ))}
          </ul>
        </nav>
        {!!user && (
          <Link href={myAgentsUrl} passHref>
            <Button
              tag="a"
              size={ButtonSize.Small}
              variant={
                active === 'yours'
                  ? ButtonVariant.Float
                  : ButtonVariant.Tertiary
              }
              aria-current={active === 'yours' ? 'page' : undefined}
            >
              Yours
            </Button>
          </Link>
        )}
      </header>
      <ShellPage
        title="Agentstore"
        actions={
          <>
            <Link href={getAgentstoreSearchUrl()} passHref>
              <ShellSquare tag="a" aria-label="Search Agents">
                <SearchIcon size={IconSize.Small} />
              </ShellSquare>
            </Link>
            {!!user && (
              <Link href={myAgentsUrl} passHref>
                <ShellSquare
                  tag="a"
                  aria-label="Yours"
                  className="overflow-hidden"
                >
                  <ProfilePicture
                    user={user}
                    size={ProfileImageSize.Large}
                    className="!size-full !rounded-none"
                  />
                </ShellSquare>
              </Link>
            )}
          </>
        }
        row={
          <ShellRow kind={ShellRowKind.Chips}>
            {tabs.map(({ id, label, path }) => (
              <Link key={id} href={path}>
                <a
                  href={path}
                  aria-current={id === active ? 'page' : undefined}
                  className={classNames(
                    'shell-press -mr-1 flex h-7 shrink-0 items-center rounded-8 border px-2 font-bold typo-footnote',
                    id === active
                      ? 'border-border-subtlest-secondary bg-surface-float text-text-primary'
                      : 'border-transparent text-text-tertiary',
                  )}
                >
                  {label}
                </a>
              </Link>
            ))}
          </ShellRow>
        }
      />
    </>
  );
};

/** A page under the store: back, and its own actions. */
export const AgentPageHeader = ({
  children,
}: {
  children: ReactNode;
}): ReactElement => {
  const { back, push } = useRouter();

  return (
    <>
      <header
        className={classNames(
          pageHeaderClassName,
          'sticky top-0 z-3 !hidden bg-background-default tablet:!flex',
        )}
      >
        <Button
          type="button"
          size={ButtonSize.Small}
          variant={ButtonVariant.Tertiary}
          icon={<ArrowIcon className="-rotate-90" />}
          aria-label="Back"
          className="-ml-2"
          onClick={() =>
            window.history.length > 1 ? back() : push(agentstoreUrl)
          }
        />
        <div className="ml-auto flex shrink-0 items-center gap-2">
          {children}
        </div>
      </header>
      <ShellPage actions={children} />
    </>
  );
};
