import type { ReactElement, ReactNode } from 'react';
import React, { useCallback, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import { useAuthContext } from '../../contexts/AuthContext';
import { useLogContext } from '../../contexts/LogContext';
import { createContextProvider } from '../../lib/createContextProvider';
import { AuthTriggers } from '../../lib/auth';
import { LogEvent, TargetType } from '../../lib/log';
import type { AgentstoreAgent } from './graphql';
import type { AgentstorePlace } from './lib';

const GetAgentModal = dynamic(
  () =>
    import(
      /* webpackChunkName: "getAgentModal" */ './components/GetAgentModal'
    ),
);

const RateAgentModal = dynamic(
  () =>
    import(
      /* webpackChunkName: "rateAgentModal" */ './components/RateAgentModal'
    ),
);

type OpenDialog =
  | { type: 'get'; agent: AgentstoreAgent }
  | { type: 'rate'; agent: AgentstoreAgent; stars?: number };

interface AgentstoreContextData {
  dialog: OpenDialog | null;
  closeDialog: () => void;
  getAgent: (agent: AgentstoreAgent, place: AgentstorePlace) => void;
  rateAgent: (agent: AgentstoreAgent, stars?: number) => void;
}

const [Provider, useAgentstoreContext] = createContextProvider(
  (): AgentstoreContextData => {
    const { user, showLogin } = useAuthContext();
    const { logEvent } = useLogContext();
    const [dialog, setDialog] = useState<OpenDialog | null>(null);
    const closeDialog = useCallback(() => setDialog(null), []);

    const getAgent = useCallback(
      (agent: AgentstoreAgent, place: AgentstorePlace) => {
        logEvent({
          event_name: LogEvent.ClickGetAgentstoreAgent,
          target_type: TargetType.AgentstoreAgent,
          target_id: agent.id,
          extra: JSON.stringify({ place }),
        });
        const open = () => setDialog({ type: 'get', agent });

        if (user) {
          open();
          return;
        }

        logEvent({
          event_name: LogEvent.AskAgentstoreSignIn,
          target_type: TargetType.AgentstoreAgent,
          target_id: agent.id,
        });
        showLogin({
          trigger: AuthTriggers.Agentstore,
          options: { onLoginSuccess: open },
        });
      },
      [logEvent, showLogin, user],
    );

    const rateAgent = useCallback(
      (agent: AgentstoreAgent, stars?: number) =>
        setDialog({ type: 'rate', agent, stars }),
      [],
    );

    return useMemo(
      () => ({ dialog, closeDialog, getAgent, rateAgent }),
      [dialog, closeDialog, getAgent, rateAgent],
    );
  },
  { scope: 'Agentstore' },
);

export { useAgentstoreContext };

const Dialogs = (): ReactElement | null => {
  const { dialog, closeDialog } = useAgentstoreContext();

  if (dialog?.type === 'get') {
    return <GetAgentModal agent={dialog.agent} onClose={closeDialog} />;
  }

  if (dialog?.type === 'rate') {
    return (
      <RateAgentModal
        agent={dialog.agent}
        stars={dialog.stars}
        onClose={closeDialog}
      />
    );
  }

  return null;
};

export const AgentstoreProvider = ({
  children,
}: {
  children: ReactNode;
}): ReactElement => (
  <Provider>
    {children}
    <Dialogs />
  </Provider>
);
