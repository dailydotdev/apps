import type { ReactElement } from 'react';
import React from 'react';
import type { ClientError } from 'graphql-request';
import type { QueryKey } from '@tanstack/react-query';
import { useQueryClient } from '@tanstack/react-query';
import { PageContainer } from './utilities';
import ServerError from './errors/ServerError';
import ConnectionError from './errors/ConnectionError';
import { isConnectionError } from '../lib/errors';

function FeedErrorScreen({
  error,
  feedQueryKey,
}: {
  error?: ClientError;
  feedQueryKey: QueryKey;
}): ReactElement {
  const queryClient = useQueryClient();
  const isNetworkError = isConnectionError(error);

  return (
    <div className="flex h-full w-full">
      <PageContainer className="mx-auto !min-h-[calc(100vh-228px)] items-center justify-center tablet:!min-h-[calc(100vh-104px)]">
        {isNetworkError ? (
          <ConnectionError onRetry={() => window.location.reload()} />
        ) : (
          <ServerError
            // Back to the loading state, so the feed shows it is trying again
            onRetry={() => queryClient.resetQueries({ queryKey: feedQueryKey })}
          />
        )}
      </PageContainer>
    </div>
  );
}

export default FeedErrorScreen;
