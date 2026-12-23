import type { ReactElement } from 'react';
import React from 'react';
import classNames from 'classnames';
import { useQuery } from '@tanstack/react-query';
import {
  Button,
  ButtonSize,
  ButtonVariant,
} from '../../../components/buttons/Button';
import { IconSize } from '../../../components/Icon';
import Link from '../../../components/utilities/Link';
import { useAuthContext } from '../../../contexts/AuthContext';
import { useAgentstoreContext } from '../AgentstoreContext';
import type { AgentstoreAgentDetails, AgentstoreRating } from '../graphql';
import { agentstoreRatingsQueryOptions } from '../graphql';
import { hasAgent, hasScore, MIN_RATINGS_FOR_SCORE } from '../lib';
import { CreatorAvatar } from './CreatorAvatar';
import { Stars } from './Rating';
import { SectionTitle } from './SectionTitle';

const Review = ({
  rating: { user, stars, text },
}: {
  rating: AgentstoreRating;
}): ReactElement => (
  <article className="flex flex-col gap-3 rounded-16 border border-border-subtlest-tertiary p-4">
    <header className="flex items-center gap-2">
      <CreatorAvatar creator={user} size="sm" />
      <strong className="min-w-0 flex-1 truncate typo-callout">
        <Link href={user.permalink}>{user.name}</Link>
      </strong>
      <Stars value={stars} size={IconSize.Size16} />
    </header>
    {text && <p className="break-words typo-body">{text}</p>}
  </article>
);

const RatingBars = ({
  agent: { rating, ratingSplit },
}: {
  agent: AgentstoreAgentDetails;
}): ReactElement => {
  const most = Math.max(...ratingSplit);

  return (
    <div className="flex items-center gap-5">
      <span className="font-bold tabular-nums typo-mega1">
        {rating?.toFixed(1)}
      </span>
      <ul className="flex min-w-0 flex-1 flex-col gap-1">
        {ratingSplit.map((count, index) => {
          const stars = ratingSplit.length - index;

          return (
            <li
              key={stars}
              title={`${stars} stars: ${count.toLocaleString('en-US')}`}
              className="flex items-center gap-2"
            >
              <span className="w-2 tabular-nums text-text-tertiary typo-caption1">
                {stars}
              </span>
              <span className="h-1.5 min-w-0 flex-1 rounded-4 bg-surface-float">
                <span
                  className="block h-full rounded-4 bg-accent-cheese-default"
                  style={{ width: `${Math.max((count / most) * 100, 1)}%` }}
                />
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
};

/** Before there is a score: how far it is from having one. */
const ScoreProgress = ({
  agent: { ratings },
}: {
  agent: AgentstoreAgentDetails;
}): ReactElement => (
  <div className="flex flex-col gap-3">
    <span className="font-bold typo-mega3">New</span>
    <span
      className="flex h-1.5 gap-0.5"
      title={`${MIN_RATINGS_FOR_SCORE} ratings show a score`}
    >
      {Array.from({ length: MIN_RATINGS_FOR_SCORE }, (_, index) => (
        <span
          key={index}
          className={classNames(
            'flex-1 rounded-2',
            index < ratings ? 'bg-accent-cheese-default' : 'bg-surface-hover',
          )}
        />
      ))}
    </span>
    <span className="text-text-tertiary typo-footnote">
      {ratings} of {MIN_RATINGS_FOR_SCORE} ratings
    </span>
  </div>
);

export const AgentReviews = ({
  agent,
}: {
  agent: AgentstoreAgentDetails;
}): ReactElement => {
  const { user } = useAuthContext();
  const { rateAgent } = useAgentstoreContext();
  const { data: ratings = [] } = useQuery(
    agentstoreRatingsQueryOptions(user, agent.id),
  );

  return (
    <section className="flex flex-col gap-5">
      <SectionTitle>What builders say</SectionTitle>
      <div className="grid grid-cols-1 gap-6 laptop:grid-cols-[18rem_minmax(0,1fr)]">
        <div className="flex flex-col gap-4">
          {hasScore(agent) ? (
            <RatingBars agent={agent} />
          ) : (
            <ScoreProgress agent={agent} />
          )}
          {hasAgent(agent) && !agent.userRating && (
            <Button
              type="button"
              size={ButtonSize.Medium}
              variant={ButtonVariant.Secondary}
              onClick={() => rateAgent(agent)}
            >
              Rate it
            </Button>
          )}
        </div>
        <div className="grid grid-cols-1 content-start gap-4 tablet:grid-cols-2">
          {ratings
            .filter(({ text }) => text)
            .map((rating) => (
              <Review key={rating.user.id} rating={rating} />
            ))}
        </div>
      </div>
    </section>
  );
};
