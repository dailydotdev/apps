import type { CSSProperties, ReactElement } from 'react';
import React from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Button,
  ButtonSize,
  ButtonVariant,
} from '../../../components/buttons/Button';
import { Loader } from '../../../components/Loader';
import { useAuthContext } from '../../../contexts/AuthContext';
import useLogEventOnce from '../../../hooks/log/useLogEventOnce';
import { AuthTriggers } from '../../../lib/auth';
import { LogEvent } from '../../../lib/log';
import {
  agentstoreSubmissionsQueryOptions,
  type AgentstoreSubmission,
} from '../graphql';
import { AgentstoreStage } from './AgentstoreStage';
import { bigButtonClassName } from './AppButton';

/** What a creator made, once they are signed in and it loaded. */
export const SubmissionsStage = ({
  id,
  children,
}: {
  /** Of the submission this page is about. */
  id?: string;
  children: (submissions: AgentstoreSubmission[]) => ReactElement;
}): ReactElement => {
  const { user, isAuthReady, showLogin } = useAuthContext();
  const { data, isError, refetch } = useQuery(
    agentstoreSubmissionsQueryOptions(user),
  );

  useLogEventOnce(
    () => ({
      event_name: LogEvent.ViewAgentstoreSubmissions,
      target_id: id,
    }),
    { condition: !!data },
  );

  if (isAuthReady && !user) {
    return (
      <AgentstoreStage title="Sign in to see the Agents you made">
        <Button
          type="button"
          size={ButtonSize.XLarge}
          variant={ButtonVariant.Primary}
          className={bigButtonClassName}
          onClick={() =>
            showLogin({
              trigger: AuthTriggers.Agentstore,
              options: { isLogin: true },
            })
          }
        >
          Sign in
        </Button>
      </AgentstoreStage>
    );
  }
  if (isError) {
    return (
      <AgentstoreStage title="Something went wrong">
        <Button
          type="button"
          size={ButtonSize.XLarge}
          variant={ButtonVariant.Primary}
          className={bigButtonClassName}
          onClick={() => refetch()}
        >
          Try again
        </Button>
      </AgentstoreStage>
    );
  }
  if (!data) {
    return (
      <AgentstoreStage
        title=""
        top={
          <Loader
            style={
              { '--loader-color': 'var(--theme-text-primary)' } as CSSProperties
            }
          />
        }
      />
    );
  }

  return children(data);
};
