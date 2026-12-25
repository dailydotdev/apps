import type { ReactElement, ReactNode } from 'react';
import React, { useState } from 'react';
import classNames from 'classnames';
import { useRouter } from 'next/router';
import { useQuery } from '@tanstack/react-query';
import {
  Typography,
  TypographyTag,
  TypographyType,
} from '../../../components/typography/Typography';
import Link from '../../../components/utilities/Link';
import { useAuthContext } from '../../../contexts/AuthContext';
import type { AgentstoreAgent } from '../graphql';
import {
  agentstoreAgentsQueryOptions,
  agentstoreRequestsQueryOptions,
} from '../graphql';
import { getAgentCreators, getAgentstoreSearchUrl, getSetupLine } from '../lib';
import { AgentPoster, AgentRow, AgentTile } from './AgentCard';
import { AgentRequests } from './AgentRequests';
import { AgentstoreHeader } from './AgentstoreHeader';
import { Cover, EnemySheet, Thumb } from './Cover';
import { CreatorAvatar } from './CreatorAvatar';
import { CreatorFollowButton } from './CreatorFollowButton';
import { SearchBox } from './SearchBox';
import { SectionTitle } from './SectionTitle';
import { Headline, Stage, useTurningCategory } from './Stage';
import { supportedTools, ToolMark, WorksWith } from './ToolMark';
import styles from './agentstore.module.css';

/** What builders type, in their words. */
const problems = [
  'My game art doesn’t match',
  'My AI keeps going in circles',
  'My app only works on my computer',
  'Nobody knows I launched',
];

const POSTERS = 5;
const TOP_RATED = 9;
/** Fewer than this don't make a list. */
const MIN_LIST = 3;

const Rail = ({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}): ReactElement => (
  <section className="flex flex-col gap-3">
    <SectionTitle>{title}</SectionTitle>
    <div
      className={classNames(
        styles.rail,
        'no-scrollbar -mx-4 flex scroll-px-4 gap-4 overflow-x-auto px-4 tablet:-mx-6 tablet:scroll-px-6 tablet:px-6',
      )}
    >
      {children}
    </div>
  </section>
);

const fan = ['-rotate-6', 'z-1 scale-110', 'rotate-6'];

/** For people who have never set one up: the whole thing in three pictures. */
const HowItWorks = ({
  agents,
}: {
  agents: AgentstoreAgent[];
}): ReactElement => {
  const steps: { title: string; picture: ReactElement }[] = [
    {
      title: 'Pick what you want done',
      picture: (
        <span className="flex w-full justify-center">
          {agents.slice(0, fan.length).map((agent, index, { length }) => (
            <Cover
              key={agent.id}
              agent={agent}
              width={480}
              className={classNames(
                'aspect-square w-28 min-w-0 shrink rounded-20 shadow-2 ring-4 ring-background-subtle laptop:w-32',
                index > 0 && '-ml-6',
                length === fan.length && fan[index],
              )}
            />
          ))}
        </span>
      ),
    },
    {
      title: 'Ask your coding agent for it',
      picture: (
        <span className="flex w-full flex-col items-center gap-4">
          <span className="flex gap-2">
            {supportedTools.map((tool) => (
              <ToolMark key={tool} id={tool} />
            ))}
          </span>
          <span className="rounded-20 rounded-br-4 bg-accent-cabbage-default px-5 py-4 font-bold text-white typo-callout">
            {getSetupLine(agents[0])}
          </span>
        </span>
      ),
    },
    {
      title: 'Get your first result in minutes',
      picture: <EnemySheet className="w-full overflow-hidden rounded-20" />,
    },
  ];

  return (
    <ol className="grid grid-cols-1 gap-4 tablet:grid-cols-3">
      {steps.map(({ title, picture }, index) => (
        <li
          key={title}
          className="flex flex-col gap-6 rounded-24 bg-background-subtle p-5"
        >
          <strong className="flex gap-2 typo-title3">
            <span className="text-text-quaternary">{index + 1}</span>
            {title}
          </strong>
          <span className="flex flex-1 items-center py-2">{picture}</span>
        </li>
      ))}
    </ol>
  );
};

const CreatorCard = ({
  creator,
  agents: [best, ...more],
}: ReturnType<typeof getAgentCreators>[number]): ReactElement => (
  <article className="group/open relative flex w-64 shrink-0 flex-col overflow-hidden rounded-24 bg-background-subtle">
    <Link href={creator.permalink} legacyBehavior passHref>
      <a
        aria-label={creator.name}
        className="focus-outline absolute inset-0 z-1 rounded-16"
      />
    </Link>
    <span className="block overflow-hidden">
      <Cover
        agent={best}
        width={640}
        className="h-36 w-full transition-transform duration-500 ease-out group-hover/open:scale-105 motion-reduce:transition-none"
      />
    </span>
    <span className="-mt-8 flex flex-1 flex-col gap-3 px-4 pb-4">
      <span className="flex items-end justify-between">
        <CreatorAvatar
          creator={creator}
          size="lg"
          className="relative !size-16 !rounded-18 ring-4 ring-background-subtle"
        />
        <span className="flex gap-1.5">
          {more.slice(0, 2).map((agent) => (
            <Thumb
              key={agent.id}
              agent={agent}
              className="w-12 rounded-8 ring-2 ring-background-subtle"
            />
          ))}
        </span>
      </span>
      <span className="flex flex-col">
        <Typography
          tag={TypographyTag.H3}
          type={TypographyType.Body}
          bold
          truncate
        >
          {creator.name}
        </Typography>
        <span className="line-clamp-2 text-text-tertiary typo-footnote">
          {creator.about}
        </span>
      </span>
      <span className="relative z-2 mt-auto">
        <CreatorFollowButton creator={creator} />
      </span>
    </span>
  </article>
);

const Shelves = ({ agents }: { agents: AgentstoreAgent[] }): ReactElement => {
  const [first, ...others] = agents.slice(0, POSTERS);
  const fresh = agents.slice(POSTERS).filter(({ stage }) => stage === 'new');
  const top = agents
    .filter(({ stage }) => stage === 'proven')
    .slice(0, TOP_RATED);
  const creators = getAgentCreators(agents);
  const isFirstVisit = agents.every(({ install }) => !install);

  return (
    <>
      <section
        className={classNames(
          'grid grid-cols-2 gap-4 laptop:h-[34rem] laptop:grid-cols-4',
          others.length > 0 && 'laptop:grid-rows-2',
        )}
      >
        <AgentPoster
          agent={first}
          place="home poster"
          isLarge
          className={classNames(
            'col-span-2 aspect-[5/6] tablet:aspect-[4/3] laptop:aspect-auto',
            others.length > 0 ? 'laptop:row-span-2' : 'laptop:col-span-4',
          )}
        />
        {others.map((agent, index) => (
          <AgentPoster
            key={agent.id}
            agent={agent}
            place="home poster"
            position={index + 1}
            className="aspect-[4/5] tablet:aspect-[4/3] laptop:aspect-auto"
          />
        ))}
      </section>

      {isFirstVisit && <HowItWorks agents={agents} />}

      {fresh.length > 0 && (
        <Rail title="You can now">
          {fresh.map((agent, index) => (
            <AgentTile
              key={agent.id}
              agent={agent}
              place="home new"
              position={index}
              className="w-64 shrink-0 laptop:w-72"
            />
          ))}
        </Rail>
      )}

      {top.length >= MIN_LIST && (
        <section className="flex flex-col gap-3">
          <SectionTitle>Builders rate these highest</SectionTitle>
          <div className="grid grid-cols-1 gap-x-10 tablet:grid-cols-2 laptop:grid-flow-col laptop:grid-cols-3 laptop:grid-rows-3">
            {top.map((agent, index) => (
              <AgentRow
                key={agent.id}
                agent={agent}
                place="home top rated"
                position={index}
                rank={index + 1}
              />
            ))}
          </div>
        </section>
      )}

      {creators.length >= MIN_LIST && (
        <Rail title="Made by people who’ve done it">
          {creators.map((creator) => (
            <CreatorCard key={creator.creator.id} {...creator} />
          ))}
        </Rail>
      )}
    </>
  );
};

export const AgentstoreHome = (): ReactElement => {
  const { user } = useAuthContext();
  const { push } = useRouter();
  const [query, setQuery] = useState('');
  const category = useTurningCategory();
  const { data: agents = [] } = useQuery(agentstoreAgentsQueryOptions(user));
  const { data: requests = [] } = useQuery(
    agentstoreRequestsQueryOptions(user),
  );

  return (
    <>
      <AgentstoreHeader active="home" />
      <Stage scene={category.id} isTurning className="w-full flex-1">
        <div className="flex flex-col gap-10 px-4 pb-12 pt-40 tablet:px-6 laptop:pt-14">
          <section className="mx-auto flex w-full max-w-3xl flex-col items-center gap-6 laptop:gap-7">
            <Headline category={category} />
            <SearchBox
              value={query}
              onChange={setQuery}
              onSubmit={() => push(getAgentstoreSearchUrl(query.trim()))}
            />
            <div className="no-scrollbar -mx-4 flex max-w-[100vw] gap-2 overflow-x-auto px-4 tablet:mx-0 tablet:flex-wrap tablet:justify-center tablet:px-0 laptop:w-max laptop:max-w-[calc(100vw-9rem)]">
              {problems.map((problem) => (
                <Link
                  key={problem}
                  href={getAgentstoreSearchUrl(problem)}
                  prefetch={false}
                  legacyBehavior
                  passHref
                >
                  <a
                    className={classNames(
                      styles.chip,
                      'focus-outline flex h-8 shrink-0 items-center whitespace-nowrap rounded-10 border border-border-subtlest-tertiary px-3 text-text-primary typo-callout hover:bg-surface-hover',
                    )}
                  >
                    {problem}
                  </a>
                </Link>
              ))}
            </div>
            <WorksWith />
          </section>

          {agents.length > 0 && <Shelves agents={agents} />}

          {requests.length > 0 && <AgentRequests requests={requests} />}
        </div>
      </Stage>
    </>
  );
};
