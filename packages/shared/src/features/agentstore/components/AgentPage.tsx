import type { ReactElement } from 'react';
import React, { useState } from 'react';
import classNames from 'classnames';
import { useQuery } from '@tanstack/react-query';
import {
  Button,
  ButtonSize,
  ButtonVariant,
} from '../../../components/buttons/Button';
import { IconSize } from '../../../components/Icon';
import { DocsIcon } from '../../../components/icons/Docs';
import { LinkIcon } from '../../../components/icons/Link';
import { VIcon } from '../../../components/icons/V';
import { WarningIcon } from '../../../components/icons/Warning';
import Link from '../../../components/utilities/Link';
import { RelativeTime } from '../../../components/utilities/RelativeTime';
import { useAuthContext } from '../../../contexts/AuthContext';
import { useCopyText } from '../../../hooks/useCopy';
import { useShareOrCopyLink } from '../../../hooks/useShareOrCopyLink';
import { LogEvent, TargetType } from '../../../lib/log';
import type { AgentstoreAgent, AgentstoreAgentDetails } from '../graphql';
import {
  agentstoreAgentsQueryOptions,
  agentstoreFilesQueryOptions,
} from '../graphql';
import { getAgentCreator, getAgentUrl } from '../lib';
import { AgentRow } from './AgentCard';
import { Facts, Needs } from './AgentDetails';
import { AgentGallery } from './AgentGallery';
import { AgentReviews } from './AgentReviews';
import { AgentPageHeader } from './AgentstoreHeader';
import { CreatorAvatar } from './CreatorAvatar';
import { CreatorFollowButton } from './CreatorFollowButton';
import { GetButton } from './GetButton';
import { Proven } from './Rating';
import { SectionTitle } from './SectionTitle';
import { Glow } from './Stage';
import { WorksWith } from './ToolMark';
import styles from './agentstore.module.css';

const MAX_ROWS = 3;

/** What to expect: everything it leaves you with, and the first result. */
const Gets = ({
  agent: { current },
}: {
  agent: AgentstoreAgentDetails;
}): ReactElement => (
  <section className="flex flex-col gap-3">
    <SectionTitle>What you get</SectionTitle>
    <ul className="flex flex-col gap-3">
      {current.gets.map((get) => (
        <li key={get} className="flex items-center gap-3 typo-body">
          <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-action-upvote-float text-action-upvote-default">
            <VIcon size={IconSize.Size16} />
          </span>
          {get}
        </li>
      ))}
    </ul>
    <div className="mt-1 flex items-center gap-4 rounded-16 bg-surface-float p-4">
      <span className="shrink-0 text-center font-bold tabular-nums typo-title2">
        {current.minutes} min
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-text-tertiary typo-footnote">
          Your first result
        </span>
        <strong className="typo-callout first-letter:uppercase">
          {current.firstResult}
        </strong>
      </span>
    </div>
  </section>
);

const Prompts = ({ prompts }: { prompts: string[] }): ReactElement => {
  const [, copy] = useCopyText();

  return (
    <section className="flex flex-col items-end gap-2">
      <div className="mb-1 w-full">
        <SectionTitle>What you can say</SectionTitle>
      </div>
      {prompts.map((prompt) => (
        <button
          key={prompt}
          type="button"
          title="Copy"
          onClick={() => copy({ textToCopy: prompt, message: 'Copied' })}
          className="focus-outline max-w-full rounded-20 rounded-br-4 bg-surface-float px-4 py-3 text-left typo-title3 hover:bg-surface-hover"
        >
          {prompt}
        </button>
      ))}
    </section>
  );
};

const Inside = ({ id }: { id: string }): ReactElement | null => {
  const { user } = useAuthContext();
  const { data: files = [] } = useQuery(agentstoreFilesQueryOptions(user, id));
  const [open, setOpen] = useState<string | null>(null);
  const file = files.find(({ name }) => name === open);

  if (!files.length) {
    return null;
  }

  return (
    <section className="flex flex-col gap-3">
      <SectionTitle>What it adds to your project</SectionTitle>
      <div className="flex flex-wrap gap-2">
        {files.map(({ name, text }) => (
          <button
            key={name}
            type="button"
            aria-pressed={name === open}
            disabled={text === null}
            onClick={() => setOpen(name === open ? null : name)}
            className={classNames(
              'focus-outline flex h-10 max-w-full items-center gap-2 rounded-12 border px-3 font-mono typo-footnote enabled:hover:bg-surface-hover',
              name === open
                ? 'border-text-primary'
                : 'border-border-subtlest-tertiary',
            )}
          >
            <DocsIcon
              size={IconSize.Size16}
              className="shrink-0 text-text-tertiary"
            />
            <span className="min-w-0 shrink truncate">{name}</span>
          </button>
        ))}
      </div>
      {file && (
        <pre
          key={file.name}
          className={classNames(
            styles.enter,
            'max-h-96 overflow-y-auto whitespace-pre-wrap break-words rounded-14 bg-surface-float p-4 font-mono text-text-secondary typo-footnote',
          )}
        >
          {file.text}
        </pre>
      )}
    </section>
  );
};

const WhatsNew = ({
  versions,
}: Pick<AgentstoreAgentDetails, 'versions'>): ReactElement | null => {
  const changes = versions.filter((version) => !!version.new);

  if (!changes.length) {
    return null;
  }

  return (
    <section className="flex flex-col gap-3">
      <SectionTitle>What’s new</SectionTitle>
      <ul className="flex flex-col divide-y divide-border-subtlest-quaternary">
        {changes.map(({ version, new: change, createdAt }) => (
          <li key={version} className="flex gap-4 py-2.5 typo-callout">
            <strong className="w-8 tabular-nums">{version}</strong>
            <span className="min-w-0 flex-1">{change}</span>
            <RelativeTime
              dateTime={createdAt}
              className="shrink-0 text-text-tertiary"
            />
          </li>
        ))}
      </ul>
    </section>
  );
};

const Trouble = ({
  agent,
}: {
  agent: AgentstoreAgent;
}): ReactElement | null => {
  if (agent.stage !== 'fix' && agent.stage !== 'retired') {
    return null;
  }

  const isRetired = agent.stage === 'retired';

  return (
    <div
      className={classNames(
        'flex items-center gap-3 rounded-16 p-4 typo-callout',
        isRetired
          ? 'bg-surface-float text-text-secondary'
          : 'bg-overlay-float-cheese',
      )}
    >
      <WarningIcon
        size={IconSize.Small}
        secondary
        className={isRetired ? 'text-text-tertiary' : 'text-status-warning'}
      />
      <strong className="min-w-0 flex-1">
        {isRetired
          ? 'Retired. If you have it, it still works.'
          : 'Builders report problems with this one'}
      </strong>
    </div>
  );
};

/** More from the creator, and what helps next. */
const More = ({ agent }: { agent: AgentstoreAgent }): ReactElement => {
  const { user } = useAuthContext();
  const { data: agents = [] } = useQuery(agentstoreAgentsQueryOptions(user));
  const creator = getAgentCreator(agent);
  const others = agents.filter(({ id }) => id !== agent.id);
  const fromCreator = others
    .filter((other) => getAgentCreator(other).id === creator.id)
    .slice(0, MAX_ROWS);
  const related = others
    .filter((other) => getAgentCreator(other).id !== creator.id)
    .sort(
      (a, b) =>
        Number(b.category === agent.category) -
        Number(a.category === agent.category),
    )
    .slice(0, MAX_ROWS);

  return (
    <section className="grid grid-cols-1 gap-10 laptop:grid-cols-2">
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-3">
          <Link href={creator.permalink} legacyBehavior passHref>
            <a className="focus-outline flex min-w-0 flex-1 items-center gap-3 rounded-16 text-left hover:underline">
              <CreatorAvatar creator={creator} />
              <strong className="truncate typo-title3">{creator.name}</strong>
            </a>
          </Link>
          <CreatorFollowButton creator={creator} />
        </div>
        {fromCreator.map((other, index) => (
          <AgentRow
            key={other.id}
            agent={other}
            place="agent creator"
            position={index}
          />
        ))}
      </div>
      {related.length > 0 && agent.stage !== 'retired' && (
        <div className="flex flex-col gap-3">
          <div className="flex h-10 items-center">
            <SectionTitle>Then you might need</SectionTitle>
          </div>
          {related.map((other, index) => (
            <AgentRow
              key={other.id}
              agent={other}
              place="agent related"
              position={index}
            />
          ))}
        </div>
      )}
    </section>
  );
};

export const AgentPage = ({
  agent,
}: {
  agent: AgentstoreAgentDetails;
}): ReactElement => {
  const creator = getAgentCreator(agent);
  const isRetired = agent.stage === 'retired';
  const [, share] = useShareOrCopyLink({
    link: getAgentUrl(agent.id),
    text: agent.promise,
    logObject: (provider) => ({
      event_name: LogEvent.ShareAgentstoreAgent,
      target_type: TargetType.AgentstoreAgent,
      target_id: agent.id,
      extra: JSON.stringify({ provider }),
    }),
  });

  return (
    <>
      <AgentPageHeader>
        <Button
          type="button"
          size={ButtonSize.Small}
          variant={ButtonVariant.Tertiary}
          icon={<LinkIcon />}
          aria-label="Copy link"
          onClick={() => share()}
        />
      </AgentPageHeader>
      <Glow agent={agent} className="w-full flex-1">
        <div className="mx-auto flex w-full max-w-[80rem] flex-col gap-12 px-4 pb-16 pt-4 tablet:px-6 tablet:pt-6">
          <section className="grid grid-cols-1 gap-6 laptop:grid-cols-[minmax(0,1fr)_24rem] laptop:gap-8">
            <AgentGallery key={agent.id} agent={agent} />
            <div className="flex flex-col gap-5">
              <div className="flex items-center gap-3">
                <CreatorAvatar creator={creator} size="lg" />
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <strong className="flex items-center gap-1 typo-title3">
                    {agent.name}
                    <Proven agent={agent} />
                  </strong>
                  <Link href={creator.permalink} legacyBehavior passHref>
                    <a className="focus-outline w-fit rounded-8 text-text-secondary typo-callout hover:underline">
                      {creator.name}
                    </a>
                  </Link>
                </div>
              </div>
              <div className="flex flex-col gap-3">
                <h1 className="font-black typo-mega3">{agent.promise}</h1>
                <p className="text-text-secondary typo-body">{agent.about}</p>
              </div>
              <Trouble agent={agent} />
              {!isRetired && (
                <GetButton
                  agent={agent}
                  place="agent page"
                  size={ButtonSize.XLarge}
                  className="w-full"
                  isWide
                />
              )}
              <Facts agent={agent} />
              <Needs needs={agent.current.needs} />
              <div className="flex flex-col gap-2.5">
                <strong className="typo-callout">Works in</strong>
                <WorksWith />
              </div>
            </div>
          </section>

          {!isRetired && (
            <section className="grid grid-cols-1 gap-10 laptop:grid-cols-2">
              <div className="flex min-w-0 flex-col gap-10">
                <Gets agent={agent} />
                <Inside id={agent.id} />
              </div>
              <div className="flex min-w-0 flex-col gap-10">
                <Prompts prompts={agent.current.prompts} />
                <WhatsNew versions={agent.versions} />
              </div>
            </section>
          )}

          <AgentReviews agent={agent} />
          <More agent={agent} />
        </div>
      </Glow>
    </>
  );
};
