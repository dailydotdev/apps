import type { ReactNode } from 'react';
import { useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { ButtonProps } from '../components/buttons/Button';

type AnyFunction = (() => Promise<unknown>) | (() => unknown);

interface UseToastNotification {
  displayToast: (message: ReactNode, params?: NotifyOptionalProps) => void;
  dismissToast: () => void;
}

export enum ToastSubject {
  Feed = 'feed',
  PostContent = 'post-content',
  OpportunityScreeningQuestions = 'opportunity-screening-questions',
}

// Semantic variant — drives the leading status icon + colour. Defaults to
// `Default` (neutral, no icon) so existing callers are unaffected.
export enum ToastType {
  Default = 'default',
  Success = 'success',
  Error = 'error',
  Warning = 'warning',
  Info = 'info',
  Loading = 'loading',
}

export interface ToastNotification {
  message: ReactNode;
  timer: number;
  // Named `variant` (not `type`) on purpose: a bare `type` field collides with
  // `MouseEvent.type` (string) and breaks callers that pass a copy/share
  // handler — which extends NotifyOptionalProps — directly as an onClick.
  variant?: ToastType;
  subject?: ToastSubject;
  persistent?: boolean;
  // Force the auto-dismiss countdown on for this toast even when the global
  // `autoDismissNotifications` setting is off. Ignored when `persistent`.
  forceAutoDismiss?: boolean;
  onClose?: AnyFunction;
  action?: {
    onClick: AnyFunction;
    buttonProps?: ButtonProps<'button'>;
    copy: string;
  };
}

export const TOAST_NOTIF_KEY = ['toast_notif'];

export type NotifyOptionalProps = Partial<
  Pick<
    ToastNotification,
    | 'timer'
    | 'variant'
    | 'subject'
    | 'persistent'
    | 'forceAutoDismiss'
    | 'onClose'
    | 'action'
  >
>;

export const useToastNotification = (): UseToastNotification => {
  const client = useQueryClient();

  return useMemo(
    () => ({
      displayToast: (message, { timer = 5000, ...props } = {}) => {
        client.setQueryData<ToastNotification>(TOAST_NOTIF_KEY, {
          message,
          timer,
          ...props,
        });
      },
      dismissToast: () => {
        const toast = client.getQueryData<ToastNotification | null>(
          TOAST_NOTIF_KEY,
        );

        if (!toast) {
          return;
        }

        client.setQueryData<ToastNotification>(TOAST_NOTIF_KEY, {
          ...toast,
          timer: 0,
        });
      },
    }),
    [client],
  );
};

// Re-renders the component each time a toast shows or goes away
export const useToastSubject = (): ToastSubject | undefined => {
  const client = useQueryClient();
  const { data: toast } = useQuery<ToastNotification | null>({
    queryKey: TOAST_NOTIF_KEY,
    queryFn: () =>
      client.getQueryData<ToastNotification | null>(TOAST_NOTIF_KEY) ?? null,
    initialData: () =>
      client.getQueryData<ToastNotification | null>(TOAST_NOTIF_KEY) ?? null,
  });

  return toast?.subject;
};
