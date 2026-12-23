import type { ReactElement } from 'react';
import React from 'react';
import classNames from 'classnames';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { IconSize } from '../../../components/Icon';
import { VIcon } from '../../../components/icons/V';
import { useAuthContext } from '../../../contexts/AuthContext';
import {
  ToastType,
  useToastNotification,
} from '../../../hooks/useToastNotification';
import { AuthTriggers } from '../../../lib/auth';
import { labels } from '../../../lib/labels';
import type { AgentstoreRequest } from '../graphql';
import {
  agentstoreRequestsQueryOptions,
  joinAgentstoreRequest,
  leaveAgentstoreRequest,
} from '../graphql';
import { SectionTitle } from './SectionTitle';

const RequestRow = ({
  request,
}: {
  request: AgentstoreRequest;
}): ReactElement => {
  const { user, showLogin } = useAuthContext();
  const { displayToast } = useToastNotification();
  const queryClient = useQueryClient();
  const { queryKey } = agentstoreRequestsQueryOptions(user);
  const isAsked = !!request.asked;

  const { mutate: toggle, isPending } = useMutation({
    mutationFn: () =>
      isAsked
        ? leaveAgentstoreRequest(request.id)
        : joinAgentstoreRequest(request.id),
    onMutate: () => {
      const previous = queryClient.getQueryData<AgentstoreRequest[]>(queryKey);
      queryClient.setQueryData<AgentstoreRequest[]>(queryKey, (requests) =>
        requests?.map((item) =>
          item.id === request.id
            ? {
                ...item,
                asked: !isAsked,
                waiting: item.waiting + (isAsked ? -1 : 1),
              }
            : item,
        ),
      );
      return previous;
    },
    onError: (_, __, previous) => {
      queryClient.setQueryData(queryKey, previous);
      displayToast(labels.error.generic, { variant: ToastType.Error });
    },
  });

  return (
    <li className="flex items-center gap-4 rounded-16 bg-surface-float py-3 pl-5 pr-3">
      <span className="min-w-0 flex-1 break-words font-bold typo-callout tablet:typo-title3">
        {request.need}
      </span>
      <button
        type="button"
        aria-pressed={isAsked}
        aria-label={`I need this too, ${request.waiting} waiting`}
        disabled={isPending}
        onClick={() =>
          user ? toggle() : showLogin({ trigger: AuthTriggers.Agentstore })
        }
        className={classNames(
          'focus-outline flex h-8 items-center gap-1 rounded-10 border px-2 font-bold tabular-nums transition-colors typo-footnote',
          isAsked
            ? 'border-transparent bg-accent-cabbage-default text-white'
            : 'border-border-subtlest-tertiary text-text-secondary hover:bg-surface-hover',
        )}
      >
        {isAsked ? <VIcon size={IconSize.Size16} /> : '+1'}
        <span className="opacity-64">
          {request.waiting.toLocaleString('en-US')}
        </span>
      </button>
    </li>
  );
};

export const AgentRequests = ({
  requests,
}: {
  requests: AgentstoreRequest[];
}): ReactElement => (
  <section className="flex flex-col gap-3">
    <SectionTitle>Nobody made this yet</SectionTitle>
    <ul className="grid grid-cols-1 gap-3 laptop:grid-cols-2">
      {requests.map((request) => (
        <RequestRow key={request.id} request={request} />
      ))}
    </ul>
  </section>
);
