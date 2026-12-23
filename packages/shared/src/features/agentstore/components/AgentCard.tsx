import type { CSSProperties, ReactElement, ReactNode } from 'react';
import React, { useCallback } from 'react';
import classNames from 'classnames';
import { useInView } from 'react-intersection-observer';
import { CardLink } from '../../../components/cards/common/Card';
import { TopRankBadge } from '../../../components/cards/Leaderboard/TopRankBadge';
import { ButtonSize } from '../../../components/buttons/Button';
import {
  Typography,
  TypographyTag,
  TypographyType,
} from '../../../components/typography/Typography';
import Link from '../../../components/utilities/Link';
import { useLogContext } from '../../../contexts/LogContext';
import useLogEventOnce from '../../../hooks/log/useLogEventOnce';
import { useIsLightTheme } from '../../../hooks/utils/useThemedAsset';
import { LogEvent, TargetType } from '../../../lib/log';
import type { AgentstoreAgent } from '../graphql';
import type { AgentstorePlace } from '../lib';
import { getAgentCreator, getAgentTone, getAgentUrl, hasScore } from '../lib';
import { Cover, Thumb } from './Cover';
import { CreatorAvatar } from './CreatorAvatar';
import { GetButton } from './GetButton';
import { Score } from './Rating';
import styles from './agentstore.module.css';

interface AgentCardProps {
  agent: AgentstoreAgent;
  /** Where the card is, for analytics. */
  place: AgentstorePlace;
  position?: number;
  className?: string;
}

/** Makes a whole card open its Agent while its buttons keep working. */
export const AgentCard = ({
  agent,
  place,
  position = 0,
  className,
  style,
  children,
}: AgentCardProps & {
  style?: CSSProperties;
  children: ReactNode;
}): ReactElement => {
  const { logEvent } = useLogContext();
  const { ref, inView } = useInView({ threshold: 0.5, triggerOnce: true });
  const getEvent = useCallback(
    (name: LogEvent) => ({
      event_name: name,
      target_type: TargetType.AgentstoreAgent,
      target_id: agent.id,
      extra: JSON.stringify({ place, position }),
    }),
    [agent.id, place, position],
  );
  useLogEventOnce(() => getEvent(LogEvent.ImpressionAgentstoreAgent), {
    condition: inView,
  });

  return (
    <article
      ref={ref}
      className={classNames('group/open relative', className)}
      style={style}
    >
      <Link href={getAgentUrl(agent.id)} passHref>
        <CardLink
          aria-label={agent.name}
          onClick={() => logEvent(getEvent(LogEvent.ClickAgentstoreAgent))}
          className="z-1 rounded-16"
        />
      </Link>
      {children}
    </article>
  );
};

/** Who made it and how it is rated. Goes next to their avatar. */
const Maker = ({
  agent,
  className,
  scoreClassName = 'text-accent-cabbage-default',
}: {
  agent: AgentstoreAgent;
  className?: string;
  /** The color of "New". */
  scoreClassName?: string;
}): ReactElement => (
  <span
    className={classNames(
      'flex min-w-0 items-center gap-1.5 typo-footnote',
      className,
    )}
  >
    <span className="min-w-0 shrink truncate">
      {getAgentCreator(agent).name}
    </span>
    <Score
      agent={agent}
      className={classNames('shrink-0', !hasScore(agent) && scoreClassName)}
    />
  </span>
);

/** What you can do with it, under a picture of that being done. */
export const AgentTile = ({
  agent,
  place,
  className,
  ...props
}: AgentCardProps): ReactElement => (
  <AgentCard
    agent={agent}
    place={place}
    className={classNames('flex flex-col gap-3', className)}
    {...props}
  >
    <span
      className={classNames(styles.lift, 'block overflow-hidden rounded-20')}
      style={getAgentTone(agent)}
    >
      <Cover
        agent={agent}
        width={720}
        className="aspect-[4/3] w-full transition-transform duration-500 ease-out group-hover/open:scale-[1.04] motion-reduce:transition-none"
      />
    </span>
    <Typography tag={TypographyTag.H3} type={TypographyType.Body} bold>
      {agent.promise}
    </Typography>
    <span className="mt-auto flex items-center gap-2">
      <CreatorAvatar creator={getAgentCreator(agent)} size="sm" />
      <Maker agent={agent} className="flex-1 text-text-tertiary" />
      <span className="relative z-2">
        <GetButton agent={agent} place={place} />
      </span>
    </span>
  </AgentCard>
);

/** The same card with everything on the picture, for the front page. */
export const AgentPoster = ({
  agent,
  place,
  isLarge,
  className,
  ...props
}: AgentCardProps & { isLarge?: boolean }): ReactElement => {
  const isLight = useIsLightTheme();
  const [prompt] = agent.current.prompts;

  return (
    <AgentCard
      agent={agent}
      place={place}
      className={classNames(
        styles.poster,
        'flex min-h-0 flex-col justify-end overflow-hidden rounded-24',
        className,
      )}
      style={getAgentTone(agent)}
      {...props}
    >
      <Cover
        agent={agent}
        width={isLarge ? undefined : 720}
        className={classNames(
          'absolute inset-x-0 top-0 w-full transition-transform duration-500 ease-out group-hover/open:scale-105 motion-reduce:transition-none',
          isLarge ? 'h-[84%]' : 'h-[82%]',
        )}
      />
      <span
        className={classNames(
          styles.posterShade,
          'absolute inset-0',
          isLarge
            ? '[--poster-foot:22%] tablet:[--poster-foot:17%]'
            : '[--poster-foot:30%] tablet:[--poster-foot:21%]',
        )}
      />
      {isLarge && prompt && (
        <span className="absolute left-4 top-4 max-w-[80%] rounded-20 rounded-tl-4 bg-white px-4 py-3 font-bold text-black shadow-2 typo-callout tablet:left-5 tablet:top-5 tablet:typo-body">
          {prompt}
        </span>
      )}
      <span
        className={classNames(
          'relative flex flex-col text-white',
          isLarge ? 'gap-3 p-4 tablet:p-6' : 'gap-2 p-3 tablet:p-4',
        )}
      >
        <strong
          className={
            isLarge
              ? 'typo-title2 tablet:typo-mega3'
              : 'typo-callout tablet:typo-title3'
          }
        >
          {agent.promise}
        </strong>
        <span className="flex items-center gap-2">
          <CreatorAvatar
            creator={getAgentCreator(agent)}
            size={isLarge ? 'md' : 'xs'}
          />
          <Maker
            agent={agent}
            className={classNames('flex-1', isLarge && '!typo-callout')}
            scoreClassName="text-raw-cabbage-10"
          />
          {isLarge && (
            <span className={classNames('relative z-2', isLight && 'invert')}>
              <GetButton agent={agent} place={place} size={ButtonSize.Medium} />
            </span>
          )}
        </span>
      </span>
    </AgentCard>
  );
};

/** The leaderboards' medals, then numbers. */
const Rank = ({ value }: { value: number }): ReactElement =>
  value <= 3 ? (
    <TopRankBadge rankIndex={value - 1} />
  ) : (
    <span className="w-8 text-center font-bold tabular-nums text-text-tertiary typo-callout">
      {value}
    </span>
  );

/** What it does for you, on one line. */
export const AgentRow = ({
  agent,
  place,
  rank,
  className,
  ...props
}: AgentCardProps & { rank?: number }): ReactElement => (
  <AgentCard
    agent={agent}
    place={place}
    className={classNames(
      'flex min-w-0 items-center gap-3 rounded-16 py-2',
      className,
    )}
    {...props}
  >
    {rank !== undefined && <Rank value={rank} />}
    <span className="relative">
      <Thumb agent={agent} className="w-20 rounded-12" />
      <CreatorAvatar
        creator={getAgentCreator(agent)}
        size="xs"
        className="absolute -bottom-1 -right-1 ring-2 ring-background-default"
      />
    </span>
    <span className="flex min-w-0 flex-1 flex-col">
      <Typography
        tag={TypographyTag.H3}
        type={TypographyType.Callout}
        bold
        className="line-clamp-2"
      >
        {agent.promise}
      </Typography>
      <Maker agent={agent} className="text-text-tertiary" />
    </span>
    <span className="relative z-2">
      <GetButton agent={agent} place={place} />
    </span>
  </AgentCard>
);
