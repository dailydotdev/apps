import type { ReactElement, ReactNode } from 'react';
import React, { useCallback, useEffect, useState } from 'react';
import classNames from 'classnames';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Button,
  ButtonSize,
  ButtonVariant,
} from '../../../components/buttons/Button';
import { IconSize } from '../../../components/Icon';
import { OpenLinkIcon } from '../../../components/icons/OpenLink';
import { SendAirplaneIcon } from '../../../components/icons/SendAirplane';
import { VIcon } from '../../../components/icons/V';
import { useAuthContext } from '../../../contexts/AuthContext';
import { useLogContext } from '../../../contexts/LogContext';
import { useShareOrCopyLink } from '../../../hooks/useShareOrCopyLink';
import { privacyPolicy } from '../../../lib/constants';
import { LogEvent, TargetType } from '../../../lib/log';
import { anchorDefaultRel } from '../../../lib/strings';
import { DAILY_MCP_URL } from '../../squads/lib/setup';
import type { AgentstoreAgent, AgentstoreTool } from '../graphql';
import {
  agentstoreAgentQueryOptions,
  agentstoreConnectedToolsQueryOptions,
  agentstoreKey,
} from '../graphql';
import { getAgentCreator, getAgentUrl, getSetupLine } from '../lib';
import { toolSetup } from '../setup';
import { AgentstoreModal } from './AgentstoreModal';
import { CopyLine } from './CopyLine';
import { CreatorAvatar } from './CreatorAvatar';
import type { ToolChoice } from './ToolMark';
import { isSupportedTool, supportedTools, ToolMark, tools } from './ToolMark';
import styles from './agentstore.module.css';

const POLL_MS = 3000;

const useLogSetup = (agent: AgentstoreAgent) => {
  const { logEvent } = useLogContext();

  return useCallback(
    (event: LogEvent, extra: Record<string, unknown>) =>
      logEvent({
        event_name: event,
        target_type: TargetType.AgentstoreAgent,
        target_id: agent.id,
        extra: JSON.stringify(extra),
      }),
    [agent.id, logEvent],
  );
};

/** The Agent and the coding agent it is about to join, drawn as one move. */
const Joining = ({
  agent,
  tool,
}: {
  agent: AgentstoreAgent;
  tool?: AgentstoreTool;
}): ReactElement => (
  <div className="flex items-center justify-center gap-3">
    <CreatorAvatar
      creator={getAgentCreator(agent)}
      size="lg"
      className="!size-16"
    />
    {tool && (
      <>
        <span aria-hidden className="flex gap-1.5">
          {[0, 1, 2].map((dot) => (
            <span
              key={dot}
              className={classNames(
                styles.pulse,
                'size-1.5 rounded-full bg-text-tertiary',
              )}
              style={{ animationDelay: `${dot * 180}ms` }}
            />
          ))}
        </span>
        <ToolMark id={tool} size="lg" />
      </>
    )}
  </div>
);

const Step = ({
  number,
  title,
  aside,
  isDone,
  children,
}: {
  number: number;
  title: string;
  aside?: string;
  isDone?: boolean;
  children?: ReactNode;
}): ReactElement => (
  <li className="flex gap-3">
    <span
      className={classNames(
        'flex size-7 shrink-0 items-center justify-center rounded-full font-bold typo-callout',
        isDone ? 'bg-status-success text-black' : 'bg-surface-float',
      )}
    >
      {isDone ? <VIcon size={IconSize.XSmall} aria-label="Done" /> : number}
    </span>
    <div className="flex min-w-0 flex-1 flex-col gap-3 pt-0.5">
      <h3 className="flex flex-wrap items-baseline gap-x-2 font-bold typo-title3">
        {title}
        {aside && (
          <span className="font-normal text-text-tertiary typo-footnote">
            {aside}
          </span>
        )}
      </h3>
      {children}
    </div>
  </li>
);

/** Connects daily.dev to one coding agent, in its terminal or in its app. */
const Connect = ({
  tool,
  onCopy,
}: {
  tool: AgentstoreTool;
  onCopy: (way: string) => void;
}): ReactElement => {
  const { ways } = toolSetup[tool];
  const [picked, setPicked] = useState(ways[0].id);
  const [isWaiting, setIsWaiting] = useState(false);
  const way = ways.find(({ id }) => id === picked) ?? ways[0];
  const copied = () => {
    setIsWaiting(true);
    onCopy(way.id);
  };

  return (
    <div className="flex flex-col gap-3">
      <div
        role="tablist"
        className="flex w-fit gap-1 rounded-12 bg-surface-float p-1"
      >
        {ways.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={id === way.id}
            onClick={() => setPicked(id)}
            className={classNames(
              'focus-outline h-7 rounded-8 px-3 font-bold typo-footnote',
              id === way.id
                ? 'bg-background-default text-text-primary'
                : 'text-text-tertiary hover:text-text-primary',
            )}
          >
            {label}
          </button>
        ))}
      </div>
      {way.commands && (
        <CopyLine
          key={way.id}
          isCommand
          lines={way.commands}
          label="Copy the commands"
          onCopy={copied}
        />
      )}
      {way.steps && (
        <ol className="flex flex-col gap-2 typo-callout">
          {way.steps.map((step, index) => (
            <li key={step} className="flex flex-col gap-2">
              <span className="flex gap-2">
                <span className="text-text-quaternary">{'abcd'[index]}.</span>
                <span className="min-w-0 flex-1">{step}</span>
              </span>
              {index === way.paste && (
                <CopyLine
                  isCode
                  lines={[DAILY_MCP_URL]}
                  label="Copy the address"
                  onCopy={copied}
                />
              )}
            </li>
          ))}
        </ol>
      )}
      {isWaiting ? (
        <p
          className={classNames(
            styles.pulse,
            'text-text-secondary typo-footnote',
          )}
        >
          Waiting for you to sign in…
        </p>
      ) : (
        way.then && (
          <p className="text-text-tertiary typo-footnote">{way.then}</p>
        )
      )}
    </div>
  );
};

const lowerFirst = (text: string): string =>
  `${text.charAt(0).toLowerCase()}${text.slice(1)}`;

/** Connect once, ask for it, get the first result. Each step ticks itself. */
const Setup = ({
  agent,
  tool,
}: {
  agent: AgentstoreAgent;
  tool: AgentstoreTool;
}): ReactElement => {
  const { user } = useAuthContext();
  const log = useLogSetup(agent);
  const { data: connected, isSuccess } = useQuery({
    ...agentstoreConnectedToolsQueryOptions(user),
    refetchInterval: ({ state }) =>
      state.data?.includes(tool) ? false : POLL_MS,
  });
  const isConnected = !!connected?.includes(tool);
  const { data: details } = useQuery({
    ...agentstoreAgentQueryOptions(user, agent.id),
    enabled: isConnected,
    refetchInterval: ({ state }) =>
      state.data?.install?.firstResultAt ? false : POLL_MS,
  });
  const install = details?.install?.tool === tool ? details.install : undefined;
  const { name } = tools[tool];
  const setupLine = getSetupLine(agent);
  const account = agent.current.needs.find(({ name: need }) =>
    /\baccount\b/i.test(need),
  );
  const firstResult = details?.current.firstResult;
  const [, sendToComputer] = useShareOrCopyLink({
    link: getAgentUrl(agent.id),
    text: `Get ${agent.name} on your computer`,
    logObject: (provider) => ({
      event_name: LogEvent.ShareAgentstoreAgent,
      target_type: TargetType.AgentstoreAgent,
      target_id: agent.id,
      extra: JSON.stringify({ provider, place: 'send to computer' }),
    }),
  });

  return (
    <div className="flex flex-col gap-7 p-6 pt-8">
      <div className="flex flex-col gap-4 text-center">
        <Joining agent={agent} tool={tool} />
        <h2 className="font-bold typo-title2">
          Set up {agent.name} in {name}
        </h2>
      </div>
      <ol className="flex flex-col gap-7">
        <Step
          number={1}
          title={isConnected ? 'daily.dev is connected' : 'Connect daily.dev'}
          aside={isConnected ? undefined : 'Once, for every Agent'}
          isDone={isConnected}
        >
          {isSuccess && !isConnected && (
            <Connect
              tool={tool}
              onCopy={(way) =>
                log(LogEvent.CopyAgentstoreSetup, {
                  step: 'connect',
                  tool,
                  way,
                })
              }
            />
          )}
        </Step>
        <Step number={2} title={`Tell ${name}`} isDone={!!install}>
          <CopyLine
            lines={[setupLine]}
            label={`Copy: ${setupLine}`}
            onCopy={() =>
              log(LogEvent.CopyAgentstoreSetup, { step: 'ask', tool })
            }
            className="!rounded-20 !rounded-br-4 !py-4 font-bold"
          />
          <Button
            tag="a"
            href={toolSetup[tool].getOpenUrl(setupLine)}
            size={ButtonSize.Large}
            variant={isConnected ? ButtonVariant.Primary : ButtonVariant.Subtle}
            icon={<OpenLinkIcon />}
            className="!hidden w-full tablet:!flex"
            onClick={() => log(LogEvent.OpenAgentstoreSetupLink, { tool })}
          >
            Open {name}
          </Button>
        </Step>
        <Step
          number={3}
          title={
            firstResult
              ? `Get ${lowerFirst(firstResult)}`
              : 'Get your first result'
          }
          isDone={!!install?.firstResultAt}
        >
          {account && !install?.servicesConnectedAt && (
            <p className="text-text-tertiary typo-callout">
              It asks for your {account.name} first.
            </p>
          )}
        </Step>
      </ol>
      <p className="text-center text-text-tertiary typo-footnote">
        We see how you use your Agents to make them better.{' '}
        <a
          href={privacyPolicy}
          target="_blank"
          rel={anchorDefaultRel}
          className="underline hover:text-text-primary"
        >
          Privacy policy
        </a>
      </p>
      <div className="sticky bottom-0 -mb-6 bg-background-default pb-2 tablet:hidden">
        <Button
          type="button"
          size={ButtonSize.Large}
          variant={ButtonVariant.Primary}
          icon={<SendAirplaneIcon />}
          className="w-full"
          onClick={() => sendToComputer()}
        >
          Send to my computer
        </Button>
      </div>
    </div>
  );
};

/** New to all of this: what a coding agent is, and where to get one. */
const FirstCodingAgent = ({
  onPick,
}: {
  onPick: (tool: AgentstoreTool) => void;
}): ReactElement => (
  <div className="flex flex-col gap-6 p-6 pt-14">
    <div className="flex flex-col gap-3">
      <h2 className="font-bold typo-title2">First, get a coding agent</h2>
      <p className="text-text-secondary typo-body">
        It’s an AI that works on your computer. You say what you want in plain
        words. It writes the files, runs them and fixes what breaks. You don’t
        need to know code.
      </p>
    </div>
    <ul className="flex flex-col gap-2">
      {supportedTools.map((tool) => (
        <li
          key={tool}
          className="flex items-center gap-3 rounded-16 border border-border-subtlest-tertiary p-3"
        >
          <ToolMark id={tool} />
          <strong className="min-w-0 flex-1 typo-callout">
            {tools[tool].name}
          </strong>
          <Button
            tag="a"
            href={toolSetup[tool].installUrl}
            target="_blank"
            rel={anchorDefaultRel}
            size={ButtonSize.Small}
            variant={ButtonVariant.Secondary}
            icon={<OpenLinkIcon />}
            onClick={() => onPick(tool)}
          >
            Install
          </Button>
        </li>
      ))}
    </ul>
    <p className="text-text-tertiary typo-footnote">
      Pick either. Both have an app you can open like any other, and your Agents
      work in both.
    </p>
  </div>
);

const ToolPicker = ({
  agent,
  onPick,
  onNone,
}: {
  agent: AgentstoreAgent;
  onPick: (tool: AgentstoreTool) => void;
  onNone: () => void;
}): ReactElement => {
  const log = useLogSetup(agent);
  const [wanted, setWanted] = useState<ToolChoice[]>([]);

  return (
    <div className="flex flex-col gap-6 p-6 pt-8">
      <Joining agent={agent} />
      <h2 className="text-center font-bold typo-title2">
        Which coding agent do you use?
      </h2>
      <div className="grid grid-cols-2 gap-3">
        {(Object.keys(tools) as ToolChoice[]).map((tool) => {
          const isSupported = isSupportedTool(tool);
          const isWanted = wanted.includes(tool);

          return (
            <button
              key={tool}
              type="button"
              aria-pressed={isSupported ? undefined : isWanted}
              onClick={() => {
                log(LogEvent.SelectAgentstoreCodingAgent, {
                  tool,
                  supported: isSupported,
                });
                if (isSupported) {
                  onPick(tool);
                } else if (!isWanted) {
                  setWanted([...wanted, tool]);
                }
              }}
              className={classNames(
                'focus-outline flex items-center gap-3 rounded-16 border border-border-subtlest-tertiary p-3 text-left transition-colors hover:bg-surface-float',
                tool === 'other' && 'col-span-2',
              )}
            >
              <ToolMark id={tool} />
              <span className="flex min-w-0 flex-1 flex-col">
                <strong className="typo-callout">{tools[tool].name}</strong>
                {!isSupported && (
                  <span
                    aria-live="polite"
                    className="text-text-tertiary typo-footnote"
                  >
                    {isWanted ? 'Got it, we’ll hurry' : 'Coming soon'}
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>
      <Button
        type="button"
        size={ButtonSize.Medium}
        variant={ButtonVariant.Tertiary}
        className="self-center"
        onClick={() => {
          log(LogEvent.SelectAgentstoreCodingAgent, { tool: 'none' });
          onNone();
        }}
      >
        I don’t have one yet
      </Button>
    </div>
  );
};

/** Get: say which coding agent you use, and see its own steps. */
const GetAgentModal = ({
  agent,
  onClose,
}: {
  agent: AgentstoreAgent;
  onClose: () => void;
}): ReactElement | null => {
  const { user } = useAuthContext();
  const queryClient = useQueryClient();
  const { data: connected, isPending } = useQuery(
    agentstoreConnectedToolsQueryOptions(user),
  );
  const [choice, setChoice] = useState<AgentstoreTool | 'none' | 'pick' | null>(
    agent.install?.tool ?? null,
  );

  // Setup happens in the coding agent, so what someone has may have changed.
  useEffect(
    () => () => {
      queryClient.invalidateQueries({ queryKey: agentstoreKey(user) });
    },
    [queryClient, user],
  );

  if (!choice && isPending) {
    return null;
  }

  // Someone who connected one coding agent goes straight to its steps.
  const view =
    choice ??
    supportedTools.find((tool) => connected?.includes(tool)) ??
    'pick';

  if (view === 'pick') {
    return (
      <AgentstoreModal label={`Get ${agent.name}`} onClose={onClose}>
        <ToolPicker
          agent={agent}
          onPick={setChoice}
          onNone={() => setChoice('none')}
        />
      </AgentstoreModal>
    );
  }

  if (view === 'none') {
    return (
      <AgentstoreModal
        label="Get a coding agent"
        onBack={() => setChoice('pick')}
        onClose={onClose}
      >
        <FirstCodingAgent onPick={setChoice} />
      </AgentstoreModal>
    );
  }

  return (
    <AgentstoreModal
      label={`Get ${agent.name}`}
      isWide
      onBack={() => setChoice('pick')}
      onClose={onClose}
    >
      <Setup agent={agent} tool={view} />
    </AgentstoreModal>
  );
};

export default GetAgentModal;
