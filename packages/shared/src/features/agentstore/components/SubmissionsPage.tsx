import type { ReactElement } from 'react';
import React from 'react';
import { ArrowIcon } from '../../../components/icons/Arrow';
import Link from '../../../components/utilities/Link';
import { useLogContext } from '../../../contexts/LogContext';
import { LogEvent } from '../../../lib/log';
import { agentstoreTile } from '../../../styles/custom';
import { chatApps, makeAgentMessage } from '../chatApps';
import { useClaudeApp } from '../hooks/useClaudeApp';
import { getSubmissionPath } from '../paths';
import { AgentPicture } from './AgentPicture';
import { AgentstoreStage } from './AgentstoreStage';
import { AppButton } from './AppButton';
import { ClaudeWebsiteLink } from './ClaudeWebsiteLink';
import { SubmissionsStage } from './SubmissionsStage';
import { SubmissionStatus } from './SubmissionStatus';

const NoSubmissions = (): ReactElement => {
  const { logEvent } = useLogContext();
  const { openInApp, websiteUrl } = useClaudeApp();

  return (
    <AgentstoreStage title="Turn something you do well into an Agent">
      {chatApps.map((app) => (
        <AppButton
          key={app.id}
          app={app}
          href={app.getUrl(makeAgentMessage)}
          onClick={(event) => {
            logEvent({
              event_name: LogEvent.StartAgentstore,
              target_id: app.id,
              extra: JSON.stringify({ origin: 'submissions' }),
            });
            openInApp(event);
          }}
        >
          Start in {app.name}
        </AppButton>
      ))}
      {websiteUrl && <ClaudeWebsiteLink url={websiteUrl} />}
    </AgentstoreStage>
  );
};

/** Everything a creator made, and where each one stands. */
export const SubmissionsPage = (): ReactElement => (
  <SubmissionsStage>
    {(submissions) =>
      submissions.length ? (
        <AgentstoreStage title="Agents you made" top={<span />}>
          <ul className="flex w-full max-w-[40rem] flex-col gap-3">
            {submissions.map((submission) => (
              <li key={submission.id}>
                <Link href={getSubmissionPath(submission.id)}>
                  <a
                    style={{ background: agentstoreTile }}
                    className="flex items-center gap-4 rounded-16 p-3 pr-4 tablet:p-4 tablet:pr-6"
                  >
                    <AgentPicture
                      agent={submission}
                      className="size-14 typo-title2 tablet:size-16"
                    />
                    <span className="flex min-w-0 shrink grow flex-col gap-1">
                      <span className="truncate font-bold typo-body tablet:typo-title3">
                        {submission.name}
                      </span>
                      <SubmissionStatus submission={submission} />
                    </span>
                    <ArrowIcon className="rotate-90 text-text-tertiary" />
                  </a>
                </Link>
              </li>
            ))}
          </ul>
        </AgentstoreStage>
      ) : (
        <NoSubmissions />
      )
    }
  </SubmissionsStage>
);
