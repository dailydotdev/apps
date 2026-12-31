import type { ReactElement, ReactNode } from 'react';
import React from 'react';
import type { QueryClient } from '@tanstack/react-query';
import { QueryClientProvider } from '@tanstack/react-query';
import { GrowthBook, GrowthBookProvider } from '@growthbook/growthbook-react';
import type { JSONValue, WidenPrimitives } from '@growthbook/growthbook';
import type { AuthContextData } from '../../src/contexts/AuthContext';
import AuthContext from '../../src/contexts/AuthContext';
import type { NotificationsContextProviderProps } from '../../src/contexts/NotificationsContext';
import { NotificationsContextProvider } from '../../src/contexts/NotificationsContext';
import type { SettingsContextData } from '../../src/contexts/SettingsContext';
import SettingsContext, { ThemeMode } from '../../src/contexts/SettingsContext';
import { SortCommentsBy } from '../../src/graphql/comments';
import type { AlertContextProviderProps } from '../../src/contexts/AlertContext';
import { AlertContextProvider } from '../../src/contexts/AlertContext';
import { FeaturesReadyContext } from '../../src/components/GrowthBookProvider';
import { LazyModalElement } from '../../src/components/modals/LazyModalElement';
import type { LogContextData } from '../../src/hooks/log/useLogContextData';
import { ActionsProvider } from '../../src/contexts/ActionsContext';
import { PaymentContextProvider } from '../../src/contexts/payment';
import { getLogContextStatic } from '../../src/contexts/LogContext';
import type { Feature } from '../../src/lib/featureManagement';

const LogContext = getLogContextStatic();

interface TestBootProviderProps {
  children: ReactNode;
  client: QueryClient;
  settings?: Partial<SettingsContextData>;
  auth?: Partial<AuthContextData>;
  alerts?: Partial<AlertContextProviderProps>;
  notification?: Partial<NotificationsContextProviderProps>;
  log?: Partial<LogContextData>;
  gb?: GrowthBook;
  // Off for trees that mount their own ActionsProvider, like ShellStateProvider.
  withActions?: boolean;
}

export const settingsContext: SettingsContextData = {
  autoDismissNotifications: true,
  companionExpanded: true,
  insaneMode: false,
  loadedSettings: true,
  isRemoteSettingsLoaded: true,
  onToggleHeaderPlacement: jest.fn(),
  openNewTab: true,
  optOutCompanion: false,
  optOutReadingStreak: true,
  optOutStreakFreeze: false,
  streakGoal: null,
  optOutLevelSystem: false,
  optOutQuestSystem: false,
  optOutAchievements: false,
  isGamificationEnabled: true,
  isQuestExperienceEnabled: true,
  toggleOptOutAchievements: jest.fn(),
  toggleAllGamification: jest.fn(),
  toggleQuestExperience: jest.fn(),
  setSettings: jest.fn(),
  setSpaciness: jest.fn(),
  setTheme: jest.fn(),
  showTopSites: true,
  showFeedbackButton: true,
  sidebarExpanded: true,
  sortingEnabled: false,
  sortCommentsBy: SortCommentsBy.OldestFirst,
  spaciness: 'eco',
  syncSettings: jest.fn(),
  themeMode: ThemeMode.Dark,
  toggleAutoDismissNotifications: jest.fn(),
  toggleInsaneMode: jest.fn(),
  toggleOpenNewTab: jest.fn(),
  toggleOptOutCompanion: jest.fn(),
  toggleOptOutReadingStreak: jest.fn(),
  toggleOptOutStreakFreeze: jest.fn(),
  updateStreakGoal: jest.fn(),
  toggleOptOutLevelSystem: jest.fn(),
  toggleOptOutQuestSystem: jest.fn(),
  toggleShowTopSites: jest.fn(),
  toggleShowFeedbackButton: jest.fn(),
  toggleSidebarExpanded: jest.fn(),
  setSidebarForceCollapsed: jest.fn(),
  toggleSortingEnabled: jest.fn(),
  updateCustomLinks: jest.fn(),
  updateSortCommentsBy: jest.fn(),
  updateFlag: jest.fn(),
  updateFlagRemote: jest.fn(),
  updatePromptFlag: jest.fn(),
  applyThemeMode: jest.fn(),
};

export const defaultLogContextData: LogContextData = {
  logEvent: jest.fn(),
  logEventStart: jest.fn(),
  logEventEnd: jest.fn(),
  sendBeacon: jest.fn(),
};

// Has its features, so code gated on `growthbook.ready` goes ahead
export const createReadyGrowthBook = (): GrowthBook =>
  new GrowthBook({ features: {} });

export const TestBootProvider = ({
  client,
  children,
  settings = {},
  auth = {},
  alerts = {},
  notification = {},
  log = {},
  gb = new GrowthBook(),
  withActions = true,
}: TestBootProviderProps): ReactElement => {
  const content = (
    <PaymentContextProvider>
      {children}
      <LazyModalElement />
    </PaymentContextProvider>
  );

  return (
    <QueryClientProvider client={client}>
      <AlertContextProvider loadedAlerts {...alerts}>
        <AuthContext.Provider
          value={{
            shouldShowLogin: false,
            logout: jest.fn(),
            updateUser: jest.fn(),
            tokenRefreshed: true,
            isTokenValid: auth.tokenRefreshed ?? true,
            getRedirectUri: jest.fn(),
            isFetched: true,
            isAuthReady: true,
            isAuthReadyOrCached: auth.isAuthReady ?? true,
            isLoggedIn: true,
            showLogin: jest.fn(),
            closeLogin: jest.fn(),
            ...auth,
          }}
        >
          <GrowthBookProvider growthbook={gb}>
            <FeaturesReadyContext.Provider
              value={{
                ready: true,
                settled: true,
                getFeatureValue<T extends JSONValue>(feature: Feature<T>) {
                  return feature.defaultValue as WidenPrimitives<T>;
                },
              }}
            >
              <SettingsContext.Provider
                value={{
                  ...settingsContext,
                  ...settings,
                }}
              >
                <LogContext.Provider
                  value={{ ...defaultLogContextData, ...log }}
                >
                  <NotificationsContextProvider {...notification}>
                    {withActions ? (
                      <ActionsProvider>{content}</ActionsProvider>
                    ) : (
                      content
                    )}
                  </NotificationsContextProvider>
                </LogContext.Provider>
              </SettingsContext.Provider>
            </FeaturesReadyContext.Provider>
          </GrowthBookProvider>
        </AuthContext.Provider>
      </AlertContextProvider>
    </QueryClientProvider>
  );
};
