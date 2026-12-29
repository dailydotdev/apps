import { useEffect } from 'react';
import {
  ThemeMode,
  useSettingsContext,
} from '../../../contexts/SettingsContext';
import { forceLight, stopForcingLight } from '../firstPaint';

/** The store is light for everyone, whichever theme they use. */
export const useLightPage = (): void => {
  const { applyThemeMode } = useSettingsContext();

  useEffect(() => {
    forceLight();
    applyThemeMode(ThemeMode.Light);

    return () => {
      stopForcingLight();
      applyThemeMode();
    };
  }, [applyThemeMode]);
};
