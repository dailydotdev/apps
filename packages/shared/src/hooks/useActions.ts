import { useContext } from 'react';
import { ActionsContext } from '../contexts/ActionsContext';
import type { UseActions } from '../contexts/ActionsContext';

export type { UseActions } from '../contexts/ActionsContext';

const outsideProvider: UseActions = {
  actions: [],
  checkHasCompleted: () => false,
  completeAction: async () => undefined,
  isActionsFetched: false,
  isActionsError: false,
  refetchActions: async () => undefined,
};

// Every card asks for the actions several times, so the state lives once in
// `ActionsProvider` instead of a query and a mutation per caller.
export const useActions = (): UseActions => {
  const actions = useContext(ActionsContext);
  if (actions) {
    return actions;
  }

  if (process.env.NODE_ENV === 'development') {
    // eslint-disable-next-line no-console
    console.error('useActions is used outside ActionsProvider');
  }

  return outsideProvider;
};
