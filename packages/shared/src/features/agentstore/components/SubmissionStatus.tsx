import type { ReactElement } from 'react';
import React from 'react';
import classNames from 'classnames';
import type {
  AgentstoreSubmission,
  AgentstoreSubmissionStatus,
} from '../graphql';

const statuses: Record<
  AgentstoreSubmissionStatus,
  { label: string; update: string; dot: string }
> = {
  draft: {
    label: 'Draft',
    update: 'Draft',
    dot: 'bg-text-quaternary',
  },
  review: {
    label: 'Waiting for review',
    update: 'Update waiting for review',
    dot: 'bg-accent-cheese-default',
  },
  needs_changes: {
    label: 'Needs changes',
    update: 'Update needs changes',
    dot: 'bg-accent-bun-default',
  },
  live: {
    label: 'Live',
    update: 'Live',
    dot: 'bg-accent-avocado-default',
  },
  rejected: {
    label: 'Not accepted',
    update: 'Update not accepted',
    dot: 'bg-accent-ketchup-default',
  },
  paused: {
    label: 'Paused',
    update: 'Paused',
    dot: 'bg-text-quaternary',
  },
};

export const SubmissionStatus = ({
  submission: { status, isLive },
}: {
  submission: Pick<AgentstoreSubmission, 'status' | 'isLive'>;
}): ReactElement => {
  const { label, update, dot } = statuses[status];

  return (
    <span className="flex items-center gap-2 text-text-secondary typo-footnote tablet:typo-callout">
      <span className={classNames('size-2 rounded-full', dot)} />
      {isLive ? update : label}
    </span>
  );
};
