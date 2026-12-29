import { useCallback, useEffect, useState } from 'react';
import { createContextProvider } from '../../../lib/createContextProvider';
import { useTopSites } from '../hooks/useTopSites';
import { useLogContext } from '../../../contexts/LogContext';
import { LogEvent, TargetType } from '../../../lib/log';
import { useSettingsContext } from '../../../contexts/SettingsContext';

const [ShortcutsProvider, useShortcuts] = createContextProvider(
  () => {
    const { logEvent } = useLogContext();
    const { flags, updateFlag } = useSettingsContext();

    // `isManual` is the boolean view of `flags.shortcutsMode`, kept in sync
    // in both directions so the mode persists across devices.
    const [isManualState, setIsManualState] = useState<boolean>(
      (flags?.shortcutsMode ?? 'manual') === 'manual',
    );
    const setIsManual = useCallback(
      (next: boolean) => {
        setIsManualState(next);
        const desired = next ? 'manual' : 'auto';
        if ((flags?.shortcutsMode ?? 'manual') !== desired) {
          updateFlag('shortcutsMode', desired);
        }
      },
      [flags?.shortcutsMode, updateFlag],
    );
    const isManual = isManualState;
    useEffect(() => {
      const expected = (flags?.shortcutsMode ?? 'manual') === 'manual';
      setIsManualState((prev) => (prev === expected ? prev : expected));
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [flags?.shortcutsMode]);
    const [showPermissionsModal, setShowPermissionsModal] = useState(false);

    const {
      topSites,
      hasCheckedPermission,
      askTopSitesPermission,
      revokePermission,
    } = useTopSites();

    const onRevokePermission = async () => {
      await revokePermission();

      setIsManual(true);

      logEvent({
        event_name: LogEvent.RevokeShortcutAccess,
        target_type: TargetType.Shortcuts,
      });
    };

    return {
      isManual,
      setIsManual,
      topSites,
      hasCheckedPermission,
      askTopSitesPermission,
      onRevokePermission,
      showPermissionsModal,
      setShowPermissionsModal,
    };
  },
  {
    scope: 'ShortcutsProvider',
  },
);

export { ShortcutsProvider, useShortcuts };
