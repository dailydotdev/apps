import type { ReactElement, ReactNode } from 'react';
import React, { useMemo } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthContextProvider } from '@dailydotdev/shared/src/contexts/AuthContext';
import { getLogContextStatic } from '@dailydotdev/shared/src/contexts/LogContext';
import { SettingsContextProvider } from '@dailydotdev/shared/src/contexts/SettingsContext';
import { NotificationsContextProvider } from '@dailydotdev/shared/src/contexts/NotificationsContext';
import { GrowthBookContext } from '../../mock/GrowthBookProvider';
import type { ProfileCompletion } from '@dailydotdev/shared/src/lib/user';
import { ActionType } from '@dailydotdev/shared/src/graphql/actions';
import {
  generateQueryKey,
  RequestKey,
} from '@dailydotdev/shared/src/lib/query';

// A logged-in user 40% through their profile, with no network, no CV and no
// work or education.

const noop = (): void => undefined;

export const avatar =
  'https://media.daily.dev/image/upload/f_auto,q_auto/v1/placeholders/1';

export const completion: ProfileCompletion = {
  percentage: 40,
  hasProfileImage: true,
  hasHeadline: true,
  hasExperienceLevel: false,
  hasWork: false,
  hasEducation: false,
};

export const user = {
  id: 'sb-user',
  name: 'Dev Dana',
  username: 'dana',
  image: avatar,
  cover: '/cv-upload/cover-cyber-city.jpg',
  bio: 'Frontend developer',
  permalink: 'https://app.daily.dev/dana',
  createdAt: '2024-03-01T00:00:00.000Z',
  reputation: 120,
  isPlus: true,
  providers: ['github'],
  profileCompletion: completion,
};

// A loaded GrowthBook, so MainLayout stops holding the sidebar for boot.
// Flags still come from the mock's useFeature.
const growthbook = {
  ready: true,
  getFeatureValue: (_id: string, fallback: unknown) => fallback,
  isOn: () => false,
  getAttributes: () => ({}),
  setAttributes: () => Promise.resolve(),
  subscribe: () => noop,
} as never;

const seed = (client: QueryClient): void => {
  client.setQueryData(generateQueryKey(RequestKey.Actions, user), {
    // The proposal's ring replaces the profile's completion card.
    actions: [
      {
        type: ActionType.DismissProfileCompletionIndicator,
        completedAt: new Date('2026-11-01'),
      },
    ],
    serverLoaded: true,
  });
};

export const CvProviders = ({
  children,
}: {
  children: ReactNode;
}): ReactElement => {
  const LogContext = getLogContextStatic();
  const queryClient = useMemo(() => {
    const client = new QueryClient({
      defaultOptions: {
        queries: {
          retry: false,
          refetchOnWindowFocus: false,
          staleTime: Infinity,
        },
      },
    });
    seed(client);
    return client;
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <GrowthBookContext.Provider value={{ growthbook }}>
        <AuthContextProvider
          user={user as never}
          firstLoad={false}
          isFetched
          loadingUser={false}
          tokenRefreshed
          loadedUserFromCache
          getRedirectUri={() => ''}
          updateUser={noop as never}
          refetchBoot={noop as never}
          visit={{ visitId: 'sb', sessionId: 'sb' } as never}
          accessToken={null as never}
          squads={[]}
          feeds={undefined}
          geo={{} as never}
          isAndroidApp={false}
        >
          {/* Not loaded, so it leaves the theme to Storybook's toolbar. */}
          <SettingsContextProvider loadedSettings={false}>
            <LogContext.Provider
              value={{
                logEvent: noop,
                logEventStart: noop,
                logEventEnd: noop,
                sendBeacon: noop,
              }}
            >
              <NotificationsContextProvider isNotificationsReady>
                {children}
              </NotificationsContextProvider>
            </LogContext.Provider>
          </SettingsContextProvider>
        </AuthContextProvider>
      </GrowthBookContext.Provider>
    </QueryClientProvider>
  );
};
