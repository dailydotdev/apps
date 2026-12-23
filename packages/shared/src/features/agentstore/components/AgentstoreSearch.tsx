import type { ReactElement } from 'react';
import React, { useEffect, useRef, useState } from 'react';
import classNames from 'classnames';
import { useRouter } from 'next/router';
import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query';
import {
  Button,
  ButtonSize,
  ButtonVariant,
} from '../../../components/buttons/Button';
import { VIcon } from '../../../components/icons/V';
import Link from '../../../components/utilities/Link';
import { useAuthContext } from '../../../contexts/AuthContext';
import { useLogContext } from '../../../contexts/LogContext';
import useDebounce from '../../../hooks/useDebounce';
import {
  ToastType,
  useToastNotification,
} from '../../../hooks/useToastNotification';
import { AuthTriggers } from '../../../lib/auth';
import { getFirstQueryParam } from '../../../lib/func';
import { labels } from '../../../lib/labels';
import { LogEvent } from '../../../lib/log';
import {
  agentstoreAgentsQueryOptions,
  agentstoreSearchQueryOptions,
  requestAgentstoreAgent,
} from '../graphql';
import {
  agentstoreCategories,
  getAgentstoreCategoryUrl,
  getAgentstoreSearchUrl,
  getAssetUrl,
} from '../lib';
import { AgentTile } from './AgentCard';
import { AgentstoreHeader } from './AgentstoreHeader';
import { Cover } from './Cover';
import { SearchBox } from './SearchBox';
import { Stage } from './Stage';
import styles from './agentstore.module.css';

const Categories = (): ReactElement => {
  const { user } = useAuthContext();
  const { data: agents = [] } = useQuery(agentstoreAgentsQueryOptions(user));

  return (
    <div className="grid grid-cols-2 gap-3 laptop:grid-cols-4">
      {agentstoreCategories.map(({ id, label }) => {
        const best = agents.find(({ category }) => category === id);

        return (
          <Link
            key={id}
            href={getAgentstoreCategoryUrl(id)}
            legacyBehavior
            passHref
          >
            <a className="focus-outline flex flex-col items-start gap-6 rounded-16 bg-surface-float p-4 text-left hover:bg-surface-hover">
              <strong className="typo-title3">{label}</strong>
              {best && (
                <Cover
                  agent={best}
                  width={480}
                  className="aspect-[2/1] w-full rounded-10"
                />
              )}
            </a>
          </Link>
        );
      })}
    </div>
  );
};

/** Nobody made what they searched for: they can ask for it. */
const NothingFound = ({ need }: { need: string }): ReactElement => {
  const { user, showLogin } = useAuthContext();
  const { displayToast } = useToastNotification();
  const {
    mutate: ask,
    isPending,
    isSuccess: isAsked,
  } = useMutation({
    mutationFn: () => requestAgentstoreAgent(need),
    onError: () =>
      displayToast(labels.error.generic, { variant: ToastType.Error }),
  });

  return (
    <div className="flex flex-col items-center gap-6 py-16 text-center">
      <img
        src={getAssetUrl('objects/magnifier.webp')}
        alt=""
        className={classNames(
          styles.bob,
          'size-56 object-contain drop-shadow-2xl laptop:size-64',
        )}
      />
      <h1 className="font-black typo-title1 tablet:typo-mega1">
        Nobody made this yet
      </h1>
      <Button
        type="button"
        size={ButtonSize.Large}
        variant={isAsked ? ButtonVariant.Subtle : ButtonVariant.Primary}
        icon={isAsked ? <VIcon /> : undefined}
        loading={isPending}
        disabled={isAsked}
        onClick={() =>
          user ? ask() : showLogin({ trigger: AuthTriggers.Agentstore })
        }
      >
        {isAsked ? 'We’ll tell you when someone does' : 'Ask for it'}
      </Button>
    </div>
  );
};

export const AgentstoreSearch = (): ReactElement => {
  const { user } = useAuthContext();
  const { logEvent } = useLogContext();
  const router = useRouter();
  const urlQuery = getFirstQueryParam(router.query.q) ?? '';
  const [value, setValue] = useState(urlQuery);
  const query = useDebounce(value.trim(), 400);
  const {
    data: found = [],
    isSuccess,
    isPlaceholderData,
  } = useQuery({
    ...agentstoreSearchQueryOptions(user, query),
    placeholderData: keepPreviousData,
  });
  const isSettled = !!query && isSuccess && !isPlaceholderData;
  const agents = query ? found : [];
  const isEmpty = isSettled && !agents.length;

  // The address keeps up with the words, so a search can be shared, and
  // opening another one from outside the box (a chip, back) fills the box.
  const typedRef = useRef(query);
  useEffect(() => {
    if (query === typedRef.current) {
      return;
    }
    typedRef.current = query;
    router.replace(getAgentstoreSearchUrl(query), undefined, {
      shallow: true,
      scroll: false,
    });
    // Only new words move the address.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);
  useEffect(() => {
    if (urlQuery !== typedRef.current) {
      typedRef.current = urlQuery;
      setValue(urlQuery);
    }
  }, [urlQuery]);

  useEffect(() => {
    if (isSettled) {
      logEvent({
        event_name: LogEvent.SearchAgentstoreAgents,
        extra: JSON.stringify({ query, results: found.length }),
      });
    }
    // One event per answered search.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSettled, query]);

  return (
    <>
      <AgentstoreHeader />
      <Stage
        scene={agents[0]?.category ?? 'product'}
        show={agents.length ? 'beside' : 'none'}
        className="w-full flex-1"
      >
        <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 pb-12 pt-4 tablet:pt-8">
          <SearchBox
            value={value}
            onChange={setValue}
            hasClear
            autoFocus={!urlQuery}
          />
          {!query && <Categories />}
          {agents.length > 0 && (
            <ul className="grid grid-cols-1 gap-x-6 gap-y-8 tablet:grid-cols-2">
              {agents.map((agent, index) => (
                <li key={agent.id}>
                  <AgentTile agent={agent} place="search" position={index} />
                </li>
              ))}
            </ul>
          )}
          {isEmpty && <NothingFound key={query} need={query} />}
        </div>
      </Stage>
    </>
  );
};
