import { useEffect } from 'react';
import { useFeature } from '../components/GrowthBookProvider';
import { featureGqlPersistedQueries } from '../lib/featureManagement';
import { setGqlPersistedQueriesEnabled } from '../graphql/persistedQueries';

// Mounted next to `useGqlBatchingFlag`, for the same reason: the transport is
// module state, so one mount in the shell drives every request.
export const useGqlPersistedQueriesFlag = (): void => {
  const isEnabled = useFeature(featureGqlPersistedQueries);

  useEffect(() => {
    setGqlPersistedQueriesEnabled(!!isEnabled);
  }, [isEnabled]);
};
