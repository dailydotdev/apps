import type { ReactElement, ReactNode } from 'react';
import React from 'react';
import classNames from 'classnames';
import { IconSize } from '../../../components/Icon';
import { StarIcon } from '../../../components/icons/Star';
import { largeNumberFormat } from '../../../lib/numberFormat';
import type { AgentstoreAgentDetails, AgentstoreNeed } from '../graphql';
import { hasScore } from '../lib';

const Fact = ({
  value,
  label,
}: {
  value: ReactNode;
  label: string;
}): ReactElement => (
  <span className="flex flex-1 flex-col items-center gap-0.5 px-2 text-center">
    <strong className="flex h-7 items-center gap-1 tabular-nums typo-title3">
      {value}
    </strong>
    <span className="text-text-tertiary typo-footnote">{label}</span>
  </span>
);

export const Facts = ({
  agent,
}: {
  agent: AgentstoreAgentDetails;
}): ReactElement => (
  <div className="flex divide-x divide-border-subtlest-tertiary rounded-16 bg-surface-float py-3">
    <Fact
      value={
        hasScore(agent) ? (
          <>
            {agent.rating?.toFixed(1)}
            <StarIcon
              secondary
              size={IconSize.Size16}
              className="text-accent-cheese-default"
            />
          </>
        ) : (
          'New'
        )
      }
      label={`${agent.ratings.toLocaleString('en-US')} ${
        agent.ratings === 1 ? 'rating' : 'ratings'
      }`}
    />
    {agent.helped > 0 && (
      <Fact
        value={largeNumberFormat(agent.helped)}
        label={agent.helped === 1 ? 'builder helped' : 'builders helped'}
      />
    )}
    <Fact value={`${agent.current.minutes} min`} label="to first result" />
  </div>
);

export const Needs = ({
  needs,
}: {
  needs: AgentstoreNeed[];
}): ReactElement | null =>
  needs.length ? (
    <div className="flex flex-col">
      <strong className="typo-callout">You’ll need</strong>
      <ul className="flex flex-col divide-y divide-border-subtlest-quaternary">
        {needs.map(({ name, cost }) => (
          <li
            key={name}
            className="flex items-center gap-4 py-2.5 typo-callout"
          >
            <span className="min-w-0 flex-1">{name}</span>
            <span
              className={classNames(
                'shrink-0',
                cost === 'Free' ? 'text-text-tertiary' : 'font-bold',
              )}
            >
              {cost}
            </span>
          </li>
        ))}
      </ul>
    </div>
  ) : null;
