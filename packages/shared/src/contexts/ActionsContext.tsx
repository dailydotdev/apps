import type { ReactElement, ReactNode } from 'react';
import React, {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useRef,
} from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuthContext } from './AuthContext';
import type { Action, ActionType } from '../graphql/actions';
import { completeUserAction, getUserActions } from '../graphql/actions';
import { generateQueryKey, RequestKey } from '../lib/query';
import { disabledRefetch } from '../lib/func';
import { useShellState } from './ShellStateContext';

interface CompleteActionOptions {
  /**
   * Send the mutation even when the action is already completed. For actions
   * the backend reacts to on every send, not only the first one.
   */
  force?: boolean;
}

export interface UseActions {
  actions: Action[];
  checkHasCompleted: (type: ActionType) => boolean;
  completeAction: (
    type: ActionType,
    options?: CompleteActionOptions,
  ) => Promise<void>;
  isActionsFetched: boolean;
  isActionsError: boolean;
  refetchActions: () => Promise<unknown>;
}

interface ActionQueryData {
  actions: Action[];
  serverLoaded: boolean;
}

const useActionsState = (): UseActions => {
  const client = useQueryClient();
  const { user } = useAuthContext();
  const { isSettled } = useShellState();
  const actionsKey = generateQueryKey(RequestKey.Actions, user);

  const { data, isPending, isError, refetch } = useQuery({
    queryKey: actionsKey,
    queryFn: async () => {
      const serverData = await getUserActions();
      const current = client.getQueryData<ActionQueryData>(actionsKey);

      if (!current || !Array.isArray(current)) {
        return { actions: serverData, serverLoaded: true };
      }

      const filtered = serverData.filter(({ type }) =>
        current.every((action) => action.type !== type),
      );

      return { actions: [...current, ...filtered], serverLoaded: true };
    },
    enabled: !!user && isSettled,
    ...disabledRefetch,
  });

  const actions = useMemo(() => data?.actions ?? [], [data?.actions]);
  const isActionsFetched = !isPending && !!data?.serverLoaded;
  const queueRef = useRef<ActionType[]>([]);

  const { mutateAsync: completeAction } = useMutation({
    mutationFn: completeUserAction,
    onMutate: (type) => {
      if (!user?.id) {
        queueRef.current = [...queueRef.current, type];
        return () => undefined;
      }

      client.setQueryData<ActionQueryData>(actionsKey, (old) => {
        const optimisticAction = {
          userId: user.id,
          type,
          completedAt: new Date(),
        };

        if (!Array.isArray(old?.actions)) {
          return { actions: [optimisticAction], serverLoaded: false };
        }

        // A forced resend runs on an action that is already in the cache.
        if (old.actions.some((action) => action.type === type)) {
          return old;
        }

        return {
          actions: [...old?.actions, optimisticAction],
          serverLoaded: !!old?.serverLoaded,
        };
      });

      return () =>
        client.setQueryData<ActionQueryData>(actionsKey, {
          actions,
          serverLoaded: !!data?.serverLoaded,
        });
    },
    onError: (_, __, rollback: (() => void) | undefined) => {
      if (rollback) {
        rollback();
      }
    },
  });

  const checkHasCompleted = useCallback(
    (type: ActionType) =>
      actions?.some((action) => action.type === type && !!action.completedAt),
    [actions],
  );

  const handleCompleteAction = useCallback(
    async (type: ActionType): Promise<void> => {
      if (checkHasCompleted(type)) {
        return;
      }

      await completeAction(type);
    },
    [checkHasCompleted, completeAction],
  );

  useEffect(() => {
    if (!user) {
      return;
    }

    if (queueRef.current.length > 0) {
      queueRef.current.forEach((type) => handleCompleteAction(type));
      queueRef.current = [];
    }
  }, [handleCompleteAction, user]);

  return useMemo<UseActions>(() => {
    return {
      actions,
      completeAction: async (
        type: ActionType,
        { force }: CompleteActionOptions = {},
      ): Promise<void> => {
        if (!force && checkHasCompleted(type)) {
          return;
        }

        await completeAction(type);
      },
      checkHasCompleted,
      isActionsFetched,
      isActionsError: isError,
      refetchActions: refetch,
    };
  }, [
    actions,
    completeAction,
    checkHasCompleted,
    isActionsFetched,
    isError,
    refetch,
  ]);
};

export const ActionsContext = createContext<UseActions | null>(null);

export const ActionsProvider = ({
  children,
}: {
  children?: ReactNode;
}): ReactElement => {
  const actions = useActionsState();

  return (
    <ActionsContext.Provider value={actions}>
      {children}
    </ActionsContext.Provider>
  );
};
