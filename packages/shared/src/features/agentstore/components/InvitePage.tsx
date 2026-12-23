import type { MutableRefObject, ReactElement, ReactNode } from 'react';
import React, { useCallback, useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { useMutation } from '@tanstack/react-query';
import { providerMap } from '../../../components/auth/common';
import {
  Button,
  ButtonSize,
  ButtonVariant,
} from '../../../components/buttons/Button';
import { IconSize } from '../../../components/Icon';
import { CopyIcon } from '../../../components/icons/Copy';
import { VIcon } from '../../../components/icons/V';
import { useAuthContext } from '../../../contexts/AuthContext';
import { useLogContext } from '../../../contexts/LogContext';
import useLogEventOnce from '../../../hooks/log/useLogEventOnce';
import { useCopyText } from '../../../hooks/useCopy';
import LogoIcon from '../../../svg/LogoIcon';
import { AuthTriggers } from '../../../lib/auth';
import { LogEvent, TargetType } from '../../../lib/log';
import { setAuthReturnPath } from '../../onboarding/lib/utils';
import type { AgentstoreInvite } from '../graphql';
import { emailAgentstoreInvite } from '../graphql';
import { usePrivateHash } from '../hooks/usePrivateHash';
import { getAgentTone, getInviteLine } from '../lib';
import { toolSetup } from '../setup';
import { Cover } from './Cover';
import { Glow } from './Stage';
import { ToolMark, WorksWith } from './ToolMark';

const AuthOptions = dynamic(
  () =>
    import(
      /* webpackChunkName: "authOptions" */ '../../../components/auth/AuthOptions'
    ),
);

const signupProviders = [providerMap.google];
const headingClassName = 'font-bold typo-mega3 laptop:typo-mega1';

/** Only a name: the link is easy to change, and this goes in the headline. */
const getFriendName = (hash?: string): string | undefined =>
  hash?.trim().match(/^[\p{L}\p{M}'’. -]{1,30}$/u)?.[0];

/** The Agent's picture on one side, the one thing to do on the other. */
const Split = ({
  agent,
  children,
}: {
  agent: AgentstoreInvite['agent'];
  children: ReactNode;
}): ReactElement => (
  <Glow agent={agent} from="side" className="min-h-screen">
    <main className="mx-auto grid min-h-screen w-full max-w-[65rem] grid-cols-1 content-start gap-6 p-4 laptop:grid-cols-2 laptop:content-center laptop:items-center laptop:gap-14 laptop:p-8">
      <section
        className="relative overflow-hidden rounded-24"
        style={getAgentTone(agent)}
      >
        <Cover agent={agent} className="h-72 w-full laptop:h-[42.5rem]" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 hidden bg-[linear-gradient(to_top,var(--agent-tone)_32%,transparent)] p-6 pt-24 text-white laptop:block">
          <strong className="block typo-title2">{agent.name}</strong>
          <span className="typo-callout">{agent.promise}</span>
        </div>
      </section>
      <section className="flex flex-col gap-6 laptop:max-w-[27.5rem] laptop:gap-7">
        <LogoIcon
          className={{ container: 'hidden h-5 w-auto self-start laptop:block' }}
        />
        {children}
      </section>
    </main>
  </Glow>
);

/** On a phone: the coding agent is on the computer, so the link goes there. */
const SentPage = ({ agent }: Pick<AgentstoreInvite, 'agent'>): ReactElement => (
  <Glow agent={agent} className="min-h-screen">
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 p-6 text-center">
      <span className="flex size-20 items-center justify-center rounded-full bg-status-success text-black">
        <VIcon size={IconSize.XXLarge} />
      </span>
      <h1 className="font-bold typo-mega3">
        Now open your email on your computer
      </h1>
      <p className="text-text-secondary typo-title3">
        Press the big button in it.
      </p>
    </main>
  </Glow>
);

type StartWay = 'claude' | 'copy' | 'send to computer';

/** A page made for one person. */
export const InvitePage = ({
  invite,
  isSignedInToSend = false,
}: {
  invite: AgentstoreInvite;
  /** They left to sign in, and came back for the email. */
  isSignedInToSend?: boolean;
}): ReactElement => {
  const { id, agent } = invite;
  const { user, isAuthReady } = useAuthContext();
  const { logEvent } = useLogContext();
  const friend = getFriendName(usePrivateHash(`agentstore_invite:${id}`));
  const [isOther, setIsOther] = useState(false);
  const [wantsEmail, setWantsEmail] = useState(isSignedInToSend);
  const {
    mutate: sendEmail,
    isIdle,
    isPending,
    isSuccess,
    isError,
    reset,
  } = useMutation({ mutationFn: () => emailAgentstoreInvite(id) });
  const line = getInviteLine(id, friend);
  const [isCopied, copyLine] = useCopyText(line);
  const [sender] = invite.sender.name.trim().split(/\s+/);
  const hello = friend ? `${friend}, ` : '';
  const paid = agent.current.needs.filter(({ cost }) => !/^free/i.test(cost));
  const cost = paid.length
    ? `Needs: ${paid.map((need) => `${need.name} (${need.cost})`).join(', ')}`
    : 'It’s free.';

  const getEvent = useCallback(
    (event: LogEvent, extra?: { way: StartWay }) => ({
      event_name: event,
      target_type: TargetType.AgentstoreAgent,
      target_id: agent.id,
      extra: JSON.stringify({ invite_id: id, ...extra }),
    }),
    [agent.id, id],
  );
  const logStart = (way: StartWay) =>
    logEvent(getEvent(LogEvent.StartAgentstoreInvite, { way }));

  useLogEventOnce(() => getEvent(LogEvent.ViewAgentstoreInvite));

  useEffect(() => {
    if (!wantsEmail || !isAuthReady) {
      return undefined;
    }
    if (user) {
      if (isIdle) {
        sendEmail();
      }
      return undefined;
    }

    setAuthReturnPath(`${window.location.pathname}?send=1`);
    return () => setAuthReturnPath();
  }, [isAuthReady, isIdle, sendEmail, user, wantsEmail]);

  if (isSuccess) {
    return <SentPage agent={agent} />;
  }

  if (wantsEmail && isAuthReady && !user) {
    return (
      <Split agent={agent}>
        <h1 className={headingClassName}>
          {friend ? `${friend}, where` : 'Where'} should we send it?
        </h1>
        <AuthOptions
          formRef={null as unknown as MutableRefObject<HTMLFormElement>}
          trigger={AuthTriggers.Agentstore}
          simplified
          isLoginFlow={false}
          hideRegistrationHeadline
          signUpTitle=""
          logInTitle="Welcome back"
          signupProviders={signupProviders}
        />
        <p className="text-center text-text-tertiary typo-callout">
          This makes your free daily.dev account.
          <br />
          {sender} will hear that you got it.
        </p>
      </Split>
    );
  }

  return (
    <Split agent={agent}>
      <h1 className={headingClassName}>
        {hello}
        {sender} picked this for you
      </h1>
      <p className="rounded-20 bg-surface-float px-4 py-3 typo-body">
        {agent.about}
      </p>
      {isOther ? (
        <div className="flex flex-col gap-4">
          <h2 className="font-bold typo-title3">Paste this into your AI</h2>
          <p className="break-words rounded-20 bg-surface-float px-4 py-4 font-bold typo-body">
            {line}
          </p>
          <Button
            type="button"
            size={ButtonSize.XLarge}
            variant={ButtonVariant.Primary}
            icon={isCopied ? <VIcon /> : <CopyIcon />}
            className="w-full"
            onClick={() => {
              copyLine({ disableToast: true });
              logStart('copy');
            }}
          >
            {isCopied ? 'Copied. Now paste it' : 'Copy'}
          </Button>
          <span className="flex justify-center">
            <WorksWith />
          </span>
          <Button
            type="button"
            size={ButtonSize.Medium}
            variant={ButtonVariant.Tertiary}
            className="self-center"
            onClick={() => setIsOther(false)}
          >
            I use Claude
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <Button
            tag="a"
            href={toolSetup['claude-code'].getOpenUrl(line)}
            size={ButtonSize.XLarge}
            variant={ButtonVariant.Primary}
            icon={<ToolMark id="claude-code" size="sm" />}
            className="!hidden w-full laptop:!flex"
            onClick={() => logStart('claude')}
          >
            Open in Claude
          </Button>
          <Button
            type="button"
            size={ButtonSize.XLarge}
            variant={ButtonVariant.Primary}
            className="w-full laptop:!hidden"
            loading={wantsEmail && !isError}
            onClick={() => {
              logStart('send to computer');
              reset();
              setWantsEmail(true);
            }}
          >
            Send it to my computer
          </Button>
          {isError && !isPending && (
            <p
              role="alert"
              className="text-center text-status-error typo-callout"
            >
              We couldn’t send it. Try again in a minute.
            </p>
          )}
          <p className="text-center text-text-secondary typo-body">
            <span className="hidden laptop:inline">Then press Enter. </span>
            {cost}
          </p>
          <Button
            type="button"
            size={ButtonSize.Medium}
            variant={ButtonVariant.Tertiary}
            className="!hidden self-center laptop:!flex"
            onClick={() => setIsOther(true)}
          >
            I use another AI
          </Button>
        </div>
      )}
    </Split>
  );
};
