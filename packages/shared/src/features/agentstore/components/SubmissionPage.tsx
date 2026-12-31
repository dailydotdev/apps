import type { ReactElement } from 'react';
import React from 'react';
import {
  Button,
  ButtonSize,
  ButtonVariant,
} from '../../../components/buttons/Button';
import { DateFormat } from '../../../components/utilities/DateFormat';
import Link from '../../../components/utilities/Link';
import { TimeFormatType } from '../../../lib/dateFormat';
import { agentstoreTile } from '../../../styles/custom';
import type {
  AgentstoreSubmission,
  AgentstoreSubmissionStatus,
} from '../graphql';
import { getAgentPath, submissionsPath } from '../paths';
import { AgentPicture } from './AgentPicture';
import { AgentstoreStage } from './AgentstoreStage';
import { bigButtonClassName } from './AppButton';
import { SubmissionsStage } from './SubmissionsStage';

const steps: Record<AgentstoreSubmissionStatus, string> = {
  draft: 'You took it back',
  review: 'You sent it for review',
  needs_changes: 'We asked for changes',
  live: 'It went live',
  rejected: "We didn't accept it",
  paused: 'We paused it',
};

const AllSubmissions = (): ReactElement => (
  <Link href={submissionsPath} passHref>
    <Button tag="a" size={ButtonSize.Medium} variant={ButtonVariant.Tertiary}>
      All the Agents you made
    </Button>
  </Link>
);

const Submission = ({
  submission,
}: {
  submission: AgentstoreSubmission;
}): ReactElement => {
  const { id, title, note, text, isLive, history } = submission;

  return (
    <AgentstoreStage
      title={title}
      top={
        <AgentPicture
          agent={submission}
          className="size-28 typo-mega1 tablet:size-36"
        />
      }
    >
      <div className="flex w-full max-w-[40rem] flex-col items-center gap-6 pb-6">
        {note && (
          <figure
            style={{ background: agentstoreTile }}
            className="flex w-full flex-col gap-2 rounded-16 p-5"
          >
            <figcaption className="font-bold typo-callout">
              From your reviewer
            </figcaption>
            <blockquote className="whitespace-pre-line break-words typo-body">
              {note}
            </blockquote>
          </figure>
        )}
        <p className="text-balance text-center text-text-secondary typo-body tablet:typo-title3">
          {text}
        </p>
        {isLive && (
          <Link href={getAgentPath(id)} passHref>
            <Button
              tag="a"
              size={ButtonSize.XLarge}
              variant={ButtonVariant.Primary}
              className={bigButtonClassName}
            >
              Open its page
            </Button>
          </Link>
        )}
        {history.length > 0 && (
          <ol className="flex w-full max-w-80 flex-col gap-2 text-text-tertiary typo-callout">
            {history.map(({ status, createdAt }) => (
              <li
                key={createdAt}
                className="flex items-center justify-between gap-4"
              >
                {steps[status]}
                <DateFormat date={createdAt} type={TimeFormatType.Post} />
              </li>
            ))}
          </ol>
        )}
        <AllSubmissions />
      </div>
    </AgentstoreStage>
  );
};

/** Where one Agent stands, and what its creator can do next. */
export const SubmissionPage = ({ id }: { id: string }): ReactElement => (
  <SubmissionsStage id={id}>
    {(submissions) => {
      const submission = submissions.find((item) => item.id === id);

      return submission ? (
        <Submission submission={submission} />
      ) : (
        <AgentstoreStage title="We can't find this Agent in your account">
          <AllSubmissions />
        </AgentstoreStage>
      );
    }}
  </SubmissionsStage>
);
