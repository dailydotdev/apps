import type { ReactElement, ReactNode } from 'react';
import React, {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useMutation } from '@tanstack/react-query';
import type {
  ClientOnlyFlagKey,
  ClientOnlySettingsFlags,
  RemoteSettings,
  RemoteTheme,
  SettingsFlags,
  Spaciness,
  StreakGoal,
} from '../graphql/settings';
import {
  CampaignCtaPlacement,
  clientOnlySettingsFlags,
  UPDATE_USER_SETTINGS_MUTATION,
} from '../graphql/settings';
import { WriteFormTab } from '../components/fields/form/common';
import AuthContext from './AuthContext';
import { capitalize } from '../lib/strings';
import { storageWrapper } from '../lib/storageWrapper';
import { generateStorageKey, StorageTopic } from '../lib/storage';
import {
  SendType,
  usePersonalizedDigest,
} from '../hooks/usePersonalizedDigest';
import { STREAK_REMINDER_HOUR } from '../hooks/streaks/useStreakReminder';
import { UserPersonalizedDigestType } from '../graphql/users';
import { gqlClient } from '../graphql/common';
import { SortCommentsBy } from '../graphql/comments';

export enum ThemeMode {
  Dark = 'dark',
  Light = 'light',
  Auto = 'auto',
}

interface ThemeOption {
  label: string;
  value: ThemeMode;
}

export const themes: ThemeOption[] = Object.values(ThemeMode).map((theme) => ({
  label: capitalize(theme),
  value: theme,
}));

export interface SettingsContextData extends Omit<RemoteSettings, 'theme'> {
  themeMode: ThemeMode;
  setTheme: (theme: ThemeMode) => Promise<void>;
  toggleOpenNewTab: () => Promise<void>;
  setSpaciness: (density: Spaciness) => Promise<void>;
  toggleInsaneMode: (insaneMode: boolean) => Promise<void>;
  toggleShowTopSites: () => Promise<void>;
  toggleSidebarExpanded: () => Promise<void>;
  // Collapses the sidebar for the current page without writing the stored
  // preference, so it returns to the user's choice once released.
  setSidebarForceCollapsed: (collapsed: boolean) => void;
  toggleSortingEnabled: () => Promise<void>;
  toggleOptOutReadingStreak: () => Promise<void>;
  toggleOptOutStreakFreeze: () => Promise<void>;
  updateStreakGoal: (goal: StreakGoal | null) => Promise<void>;
  toggleOptOutLevelSystem: () => Promise<void>;
  toggleOptOutQuestSystem: () => Promise<void>;
  toggleOptOutAchievements: () => Promise<void>;
  toggleOptOutCompanion: () => Promise<void>;
  isGamificationEnabled: boolean;
  toggleAllGamification: () => Promise<void>;
  // The quest experience as one switch: levels + quests + achievements together
  // (reading streaks stay separate). Needed because the individual toggles each
  // setState off the same captured snapshot, so they can't be chained.
  isQuestExperienceEnabled: boolean;
  toggleQuestExperience: () => Promise<void>;
  toggleAutoDismissNotifications: () => Promise<void>;
  toggleShowFeedbackButton: () => Promise<void>;
  // Settings are usable (a cached copy is in hand). NOT a promise that they
  // match the server. See `isRemoteSettingsLoaded` for that.
  loadedSettings: boolean;
  // The boot response has landed AND been applied, so `flags` reflects what the
  // account actually holds. Anything that treats a missing value as "the server
  // has none" has to wait for this one.
  isRemoteSettingsLoaded: boolean;
  updateCustomLinks: (links: string[]) => Promise<unknown>;
  updateSortCommentsBy: (sort: SortCommentsBy) => Promise<unknown>;
  updateFlag: <K extends keyof SettingsFlags>(
    flag: K,
    value: SettingsFlags[K],
  ) => Promise<unknown>;
  updateFlagRemote: <K extends keyof SettingsFlags>(
    flag: K,
    value: SettingsFlags[K],
  ) => Promise<unknown>;
  updatePromptFlag: (flag: string, value: boolean) => Promise<unknown>;
  syncSettings: (bootUserId?: string) => Promise<unknown>;
  onToggleHeaderPlacement(): Promise<unknown>;
  setSettings: (newSettings: Partial<RemoteSettings>) => Promise<void>;
  applyThemeMode: (mode?: ThemeMode) => void;
}

const SettingsContext = React.createContext<SettingsContextData>(null);
export default SettingsContext;

const deprecatedLightModeStorageKey = 'showmethelight';

export const themeModes: Record<RemoteTheme, ThemeMode> = {
  bright: ThemeMode.Light,
  darcula: ThemeMode.Dark,
  auto: ThemeMode.Auto,
};

export const remoteThemes: Record<ThemeMode, RemoteTheme> = {
  [ThemeMode.Light]: 'bright',
  [ThemeMode.Dark]: 'darcula',
  [ThemeMode.Auto]: 'auto',
};

export function applyTheme(
  preferredMode: ThemeMode,
  el: HTMLElement = document.documentElement,
): void {
  // A page with a single look sets this before the first paint
  const themeMode = (el?.dataset.forcedTheme as ThemeMode) ?? preferredMode;

  if (!el || el.classList.contains(themeMode)) {
    return;
  }

  if (themeMode === ThemeMode.Dark) {
    el.classList.remove(ThemeMode.Light);
    el.classList.remove(ThemeMode.Auto);
  } else if (themeMode === ThemeMode.Light) {
    el.classList.add(ThemeMode.Light);
    el.classList.remove(ThemeMode.Auto);
  } else {
    el.classList.remove(ThemeMode.Light);
    el.classList.add(ThemeMode.Auto);
  }
}

export type SettingsContextProviderProps = {
  children?: ReactNode;
  settings?: RemoteSettings;
  updateSettings?: (settings: RemoteSettings) => unknown;
  loadedSettings?: boolean;
  isRemoteSettingsLoaded?: boolean;
};

const defaultSettings: RemoteSettings = {
  spaciness: 'eco',
  openNewTab: true,
  insaneMode: false,
  showTopSites: true,
  sidebarExpanded: false,
  companionExpanded: false,
  sortingEnabled: false,
  optOutReadingStreak: false,
  optOutStreakFreeze: false,
  streakGoal: null,
  optOutLevelSystem: false,
  optOutQuestSystem: false,
  optOutAchievements: false,
  // Companion is opt-in: it injects a side panel into every article page,
  // which only some users want. Default to off so new users see a clean
  // feed and can flip the toggle in the customize sidebar's Widgets
  // section if they want it.
  optOutCompanion: true,
  autoDismissNotifications: true,
  sortCommentsBy: SortCommentsBy.OldestFirst,
  showFeedbackButton: true,
  theme: remoteThemes[ThemeMode.Dark],
  campaignCtaPlacement: CampaignCtaPlacement.Header,
  flags: {
    sidebarSquadExpanded: true,
    sidebarCustomFeedsExpanded: true,
    sidebarOtherExpanded: true,
    sidebarResourcesExpanded: true,
    sidebarBookmarksExpanded: true,
    clickbaitShieldEnabled: true,
    defaultWriteTab: WriteFormTab.NewPost,
  },
};

// These are account preferences that happen to be parked on the device, so the
// store is keyed by account: without it a second login on the same machine
// inherits the first one's rail density and pinned dock.
const clientOnlyFlagsKey = (userId?: string): string =>
  generateStorageKey(
    StorageTopic.Settings,
    'clientOnlyFlags',
    userId ?? 'anonymous',
  );

const legacyClientOnlyFlagsKey = generateStorageKey(
  StorageTopic.Settings,
  'clientOnlyFlags',
);

const parseStoredFlags = (
  raw: string | null,
): Partial<SettingsFlags> | null => {
  try {
    const parsed = JSON.parse(raw);
    // A non-object (truncated write, key reused by another build) would blow
    // up the `in` checks below.
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? parsed
      : null;
  } catch (err) {
    return null;
  }
};

const readStoredFlags = (userId?: string): Partial<SettingsFlags> => {
  const stored = parseStoredFlags(
    storageWrapper.getItem(clientOnlyFlagsKey(userId)),
  );

  if (stored || !userId) {
    return stored ?? {};
  }

  // First load since the store became per-account: this user reads the
  // device-wide entry until `adoptLegacyStoredFlags` moves it across.
  return (
    parseStoredFlags(storageWrapper.getItem(legacyClientOnlyFlagsKey)) ?? {}
  );
};

const isClientOnlyFlag = (flag: string): boolean =>
  clientOnlySettingsFlags.includes(flag as ClientOnlyFlagKey);

const legacyLocalSettingsFlags = [
  'sidebarCompact',
  'sidebarShortcuts',
  'sidebarPinnedExpanded',
  'sidebarRecentExpanded',
] as const satisfies ReadonlyArray<keyof SettingsFlags>;

const pickClientOnlyFlags = (
  flags: Partial<SettingsFlags>,
): ClientOnlySettingsFlags =>
  clientOnlySettingsFlags.reduce((picked, flag) => {
    if (flag in flags) {
      return { ...picked, [flag]: flags[flag] };
    }

    return picked;
  }, {});

const hasFlags = (flags: Partial<SettingsFlags>): boolean =>
  Object.keys(flags).length > 0;

const pickLegacyLocalSettingsFlags = (
  flags: Partial<SettingsFlags>,
): Partial<SettingsFlags> =>
  legacyLocalSettingsFlags.reduce((picked, flag) => {
    if (flag in flags) {
      return { ...picked, [flag]: flags[flag] };
    }

    return picked;
  }, {});

// Merge, never replace. The store has several owners (the rail density, the
// dock, the panel toggles) and a caller only ever carries its own keys, so a
// replace drops whichever ones its `flags` had not loaded yet. It also loses a
// second tab's write landing between this read and the set.
const writeStoredFlags = (
  userId: string | undefined,
  flags: ClientOnlySettingsFlags,
): void =>
  storageWrapper.setItem(
    clientOnlyFlagsKey(userId),
    JSON.stringify({ ...readStoredFlags(userId), ...flags }),
  );

// The one write that has to remove keys: a graduated flag leaves the store for
// good once the API holds it, which is what stops the migration repeating.
const dropGraduatedStoredFlags = (userId?: string): void => {
  const remaining = pickClientOnlyFlags(readStoredFlags(userId));

  if (hasFlags(remaining)) {
    storageWrapper.setItem(
      clientOnlyFlagsKey(userId),
      JSON.stringify(remaining),
    );
    return;
  }

  storageWrapper.removeItem(clientOnlyFlagsKey(userId));
};

// Hand the pre-per-account entry to the first account that loads after the
// change, then delete it so the next account on this device starts clean.
// Nobody signed out keeps their flags through this: their copy was written to
// the device-wide key and this only rescues it for a signed-in reader.
const adoptLegacyStoredFlags = (userId: string): void => {
  const legacy = storageWrapper.getItem(legacyClientOnlyFlagsKey);

  if (!legacy) {
    return;
  }

  if (!storageWrapper.getItem(clientOnlyFlagsKey(userId))) {
    storageWrapper.setItem(clientOnlyFlagsKey(userId), legacy);
  }

  storageWrapper.removeItem(legacyClientOnlyFlagsKey);
};

const withoutClientOnlyFlags = <T extends Partial<RemoteSettings>>(
  settings: T,
): T => {
  if (!settings.flags) {
    return settings;
  }

  const flags = { ...settings.flags };
  clientOnlySettingsFlags.forEach((flag) => delete flags[flag]);

  return { ...settings, flags };
};

// Identity is not enough for arrays and objects (custom links, prompt flags,
// shortcuts), which callers rebuild on every write. Key order can make this
// report a change that isn't one, which only costs a no-op write.
const isSameSettingValue = (a: unknown, b: unknown): boolean =>
  a === b || JSON.stringify(a) === JSON.stringify(b);

// Only what changed goes to the API. Writes used to ship the whole snapshot,
// so any tab or device holding older settings (a new tab left open, a second
// browser) reverted everything else on its next unrelated save: editing a
// shortcut in a stale extension tab switched gamification back on. The API
// updates columns partially and merges `flags`, so a patch is enough.
// Client-only flags never leave the device.
const getRemoteSettingsPatch = (
  current: RemoteSettings,
  next: Partial<RemoteSettings>,
): Partial<RemoteSettings> => {
  const patch = Object.keys(next).reduce((changed, key) => {
    if (
      key === 'flags' ||
      isSameSettingValue(next[key], current[key as keyof RemoteSettings])
    ) {
      return changed;
    }

    return { ...changed, [key]: next[key] };
  }, {} as Partial<RemoteSettings>);

  const currentFlags: Partial<SettingsFlags> = current.flags ?? {};
  const nextFlags: Partial<SettingsFlags> = next.flags ?? {};
  const changedFlags = Object.keys(nextFlags).filter(
    (flag) =>
      !isClientOnlyFlag(flag) &&
      !isSameSettingValue(nextFlags[flag], currentFlags[flag]),
  );

  if (!changedFlags.length) {
    return patch;
  }

  return {
    ...patch,
    flags: Object.fromEntries(
      changedFlags.map((flag) => [flag, nextFlags[flag]]),
    ) as SettingsFlags,
  };
};

export const SettingsContextProvider = ({
  children,
  settings: remoteSettings = defaultSettings,
  updateSettings,
  loadedSettings,
  isRemoteSettingsLoaded,
}: SettingsContextProviderProps): ReactElement => {
  const setTheme = useRef<ThemeMode | null>(null);
  const { user } = useContext(AuthContext);
  const userId = user?.id;
  // Local storage, not the boot cache: a page load overwrites the cache with
  // what the API returns, which never includes the flags it doesn't store.
  //
  // Read during render rather than in an effect. The account id arrives with
  // the boot cache, so an effect-based read would land a render AFTER the
  // settings it belongs to: the rail would paint full-width labels for a frame
  // before snapping narrow, and the migration below would see a `settings` that
  // does not carry these flags yet.
  const [storedFlagsRevision, setStoredFlagsRevision] = useState(0);
  const [isSidebarForceCollapsed, setSidebarForceCollapsed] = useState(false);
  const clientFlags = useMemo(
    () => pickClientOnlyFlags(readStoredFlags(userId)),
    // Local storage is not reactive; the revision re-reads it after our writes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [userId, storedFlagsRevision],
  );

  useEffect(() => {
    if (!userId) {
      return;
    }

    adoptLegacyStoredFlags(userId);
  }, [userId]);

  const settings = useMemo(() => {
    if (!Object.keys(clientFlags).length) {
      return remoteSettings;
    }

    return {
      ...remoteSettings,
      flags: { ...remoteSettings.flags, ...clientFlags },
    };
  }, [remoteSettings, clientFlags]);
  const { subscribePersonalizedDigest, unsubscribePersonalizedDigest } =
    usePersonalizedDigest();
  // Hiding streaks drops the reminder, which the API then treats as an
  // explicit opt-out and never restores, so showing them again brings it back.
  const toggleStreakReminderWithStreak = (showStreak: boolean) => {
    if (showStreak) {
      subscribePersonalizedDigest({
        hour: STREAK_REMINDER_HOUR,
        sendType: SendType.Workdays,
        type: UserPersonalizedDigestType.StreakReminder,
      });
      return;
    }

    unsubscribePersonalizedDigest({
      type: UserPersonalizedDigestType.StreakReminder,
    });
  };

  useEffect(() => {
    if (!loadedSettings) {
      return;
    }

    applyTheme(setTheme.current || themeModes[settings.theme]);
  }, [settings.theme, loadedSettings]);

  const { mutateAsync: updateRemoteSettings } = useMutation<
    unknown,
    unknown,
    Partial<RemoteSettings>
  >({
    mutationFn: (params) =>
      gqlClient.request(UPDATE_USER_SETTINGS_MUTATION, {
        data: params,
      }),

    onError: (_, params) => {
      const rollback = Object.keys(params).reduce(
        (values, key) => ({ ...values, [key]: settings[key] }),
        {},
      );

      updateSettings({ ...settings, ...rollback });
    },
  });

  const applyThemeMode = useCallback(
    (mode?: ThemeMode) => {
      if (mode) {
        setTheme.current = mode;
      } else {
        setTheme.current = null;
      }

      applyTheme(setTheme.current || themeModes[settings.theme]);
    },
    [settings.theme],
  );

  useEffect(() => {
    const lightMode = storageWrapper.getItem(deprecatedLightModeStorageKey);
    if (lightMode === 'true') {
      applyTheme(ThemeMode.Light);
    }
  }, []);

  const updateRemoteSettingsFn = async (
    newSettings: Partial<RemoteSettings>,
    bootUserId?: string,
  ): Promise<void> => {
    if (userId || bootUserId) {
      await updateRemoteSettings(withoutClientOnlyFlags(newSettings));
    }
  };

  const setSettings = async (
    newSettings: Partial<RemoteSettings>,
  ): Promise<void> => {
    if (newSettings.flags) {
      const clientOnlyFlags = pickClientOnlyFlags(newSettings.flags);
      if (hasFlags(clientOnlyFlags)) {
        writeStoredFlags(userId, clientOnlyFlags);
        setStoredFlagsRevision((revision) => revision + 1);
      }
    }

    const patch = getRemoteSettingsPatch(settings, newSettings);

    updateSettings({ ...settings, ...newSettings });

    if (!Object.keys(patch).length) {
      return;
    }

    await updateRemoteSettingsFn(patch);
  };

  const syncSettings = async (bootUserId?: string) => {
    await updateRemoteSettingsFn(settings, bootUserId);
  };

  // A graduated flag still lives in local storage for every existing user, so
  // push it up once. The server value wins if there already is one. Dropping
  // the migrated keys is what stops this repeating.
  //
  // Gated on the remote settings rather than `loadedSettings` (cache presence):
  // "the server has no value" has to be read off the response, not off last
  // session's cache, or a value set on another device reads as absent and this
  // device's leftover overwrites it.
  const hasMigratedFlagsRef = useRef(false);
  useEffect(() => {
    if (hasMigratedFlagsRef.current || !isRemoteSettingsLoaded || !userId) {
      return;
    }

    const graduated = pickLegacyLocalSettingsFlags(readStoredFlags(userId));
    if (!hasFlags(graduated)) {
      return;
    }

    hasMigratedFlagsRef.current = true;
    const pending = Object.fromEntries(
      Object.entries(graduated).filter(
        ([flag]) => remoteSettings.flags?.[flag] === undefined,
      ),
    );

    const migrate = async () => {
      if (hasFlags(pending)) {
        await setSettings({
          ...settings,
          flags: { ...settings.flags, ...pending },
        });
      }

      dropGraduatedStoredFlags(userId);
      setStoredFlagsRevision((revision) => revision + 1);
    };

    migrate().catch(() => {
      hasMigratedFlagsRef.current = false;
    });
    // `settings`/`setSettings` are re-created every render; the ref bounds this
    // to one run, so their identity is noise here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isRemoteSettingsLoaded, userId]);

  const contextData = useMemo<SettingsContextData>(
    () => ({
      ...settings,
      syncSettings,
      themeMode: themeModes[settings.theme],
      setTheme: (theme: ThemeMode) =>
        setSettings({ ...settings, theme: remoteThemes[theme] }),
      toggleOpenNewTab: () =>
        setSettings({ ...settings, openNewTab: !settings.openNewTab }),
      setSpaciness: (density) =>
        setSettings({ ...settings, spaciness: density }),
      toggleInsaneMode: (insaneMode) =>
        setSettings({ ...settings, insaneMode }),
      toggleShowTopSites: () =>
        setSettings({ ...settings, showTopSites: !settings.showTopSites }),
      sidebarExpanded: settings.sidebarExpanded && !isSidebarForceCollapsed,
      toggleSidebarExpanded: async () => {
        if (isSidebarForceCollapsed) {
          setSidebarForceCollapsed(false);

          if (settings.sidebarExpanded) {
            return;
          }
        }

        await setSettings({
          ...settings,
          sidebarExpanded: !settings.sidebarExpanded,
        });
      },
      setSidebarForceCollapsed,
      toggleSortingEnabled: () =>
        setSettings({ ...settings, sortingEnabled: !settings.sortingEnabled }),
      toggleOptOutReadingStreak: () => {
        toggleStreakReminderWithStreak(settings.optOutReadingStreak);
        return setSettings({
          ...settings,
          optOutReadingStreak: !settings.optOutReadingStreak,
        });
      },
      toggleOptOutStreakFreeze: () =>
        setSettings({
          ...settings,
          optOutStreakFreeze: !settings.optOutStreakFreeze,
        }),
      updateStreakGoal: (streakGoal: StreakGoal | null) =>
        setSettings({ ...settings, streakGoal }),
      toggleOptOutLevelSystem: () =>
        setSettings({
          ...settings,
          optOutLevelSystem: !settings.optOutLevelSystem,
        }),
      toggleOptOutQuestSystem: () =>
        setSettings({
          ...settings,
          optOutQuestSystem: !settings.optOutQuestSystem,
        }),
      toggleOptOutAchievements: () =>
        setSettings({
          ...settings,
          optOutAchievements: !settings.optOutAchievements,
        }),
      isGamificationEnabled:
        !settings.optOutReadingStreak ||
        !settings.optOutLevelSystem ||
        !settings.optOutQuestSystem ||
        !settings.optOutAchievements,
      toggleAllGamification: () => {
        const anyEnabled =
          !settings.optOutReadingStreak ||
          !settings.optOutLevelSystem ||
          !settings.optOutQuestSystem ||
          !settings.optOutAchievements;
        if (anyEnabled === !settings.optOutReadingStreak) {
          toggleStreakReminderWithStreak(!anyEnabled);
        }
        return setSettings({
          ...settings,
          optOutReadingStreak: anyEnabled,
          optOutLevelSystem: anyEnabled,
          optOutQuestSystem: anyEnabled,
          optOutAchievements: anyEnabled,
        });
      },
      isQuestExperienceEnabled:
        !settings.optOutLevelSystem ||
        !settings.optOutQuestSystem ||
        !settings.optOutAchievements,
      toggleQuestExperience: () => {
        const anyEnabled =
          !settings.optOutLevelSystem ||
          !settings.optOutQuestSystem ||
          !settings.optOutAchievements;
        return setSettings({
          ...settings,
          optOutLevelSystem: anyEnabled,
          optOutQuestSystem: anyEnabled,
          optOutAchievements: anyEnabled,
        });
      },
      toggleOptOutCompanion: () =>
        setSettings({
          ...settings,
          optOutCompanion: !settings.optOutCompanion,
        }),
      toggleAutoDismissNotifications: () =>
        setSettings({
          ...settings,
          autoDismissNotifications: !settings.autoDismissNotifications,
        }),
      toggleShowFeedbackButton: () =>
        setSettings({
          ...settings,
          showFeedbackButton: !settings.showFeedbackButton,
        }),
      onToggleHeaderPlacement: () =>
        setSettings({
          ...settings,
          campaignCtaPlacement:
            settings.campaignCtaPlacement === CampaignCtaPlacement.Header
              ? CampaignCtaPlacement.ProfileMenu
              : CampaignCtaPlacement.Header,
        }),
      loadedSettings: loadedSettings ?? false,
      isRemoteSettingsLoaded: isRemoteSettingsLoaded ?? false,
      updateCustomLinks: (links: string[]) =>
        setSettings({ ...settings, customLinks: links }),
      updateSortCommentsBy: (sortCommentsBy: SortCommentsBy) =>
        setSettings({ ...settings, sortCommentsBy }),
      updateFlag: <K extends keyof SettingsFlags>(
        flag: K,
        value: SettingsFlags[K],
      ) =>
        setSettings({
          ...settings,
          flags: {
            ...settings.flags,
            [flag]: value,
          },
        }),
      updateFlagRemote: <K extends keyof SettingsFlags>(
        flag: K,
        value: SettingsFlags[K],
      ) =>
        updateRemoteSettingsFn({
          flags: { [flag]: value } as Partial<SettingsFlags> as SettingsFlags,
        }),
      updatePromptFlag: (flag: keyof SettingsFlags, value: boolean) =>
        setSettings({
          ...settings,
          flags: {
            ...settings.flags,
            prompt: {
              ...settings.flags.prompt,
              [flag]: value,
            },
          },
        }),
      setSettings,
      applyThemeMode,
    }),
    // @NOTE see https://dailydotdev.atlassian.net/l/cp/dK9h1zoM
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      settings,
      loadedSettings,
      isRemoteSettingsLoaded,
      userId,
      applyThemeMode,
      isSidebarForceCollapsed,
    ],
  );

  return (
    <SettingsContext.Provider value={contextData}>
      {children}
    </SettingsContext.Provider>
  );
};

export const useSettingsContext = (): SettingsContextData =>
  useContext(SettingsContext);
