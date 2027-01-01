import { useCallback, useEffect, useState } from 'react';
import { useLogContext } from '../../contexts/LogContext';
import { useSettingsContext } from '../../contexts/SettingsContext';
import { canPlayFilm } from '../../features/film/canPlayFilm';
import { useSettingsBooleanFlag } from '../../hooks/useSettingsBooleanFlag';
import { LogEvent, Origin } from '../../lib/log';

/** Known after the first page, so the next one starts with its film. */
let wasAble = false;

/** The list is there whenever the film can't play, or isn't wanted. */
export const useHighlightsFilm = (
  tab: string,
): {
  isFilm: boolean;
  /** Goes to the other view. There is none when the film can't play. */
  onToggle?: () => void;
  onFail: () => void;
} => {
  const { logEvent } = useLogContext();
  const { loadedSettings } = useSettingsContext();
  const { value: isOptedOut, toggle } = useSettingsBooleanFlag(
    'highlightsFilmOptOut',
  );
  const [isAble, setIsAble] = useState(wasAble);
  const [failed, setFailed] = useState<string[]>([]);

  useEffect(() => {
    wasAble = canPlayFilm();
    setIsAble(wasAble);
  }, []);

  const canChoose = isAble && loadedSettings && !failed.includes(tab);

  const onToggle = () => {
    logEvent({
      event_name: LogEvent.SetHighlightsView,
      target_id: isOptedOut ? 'film' : 'list',
      extra: JSON.stringify({ origin: Origin.HappeningNow, tab }),
    });
    toggle();
  };

  return {
    isFilm: canChoose && !isOptedOut,
    onToggle: canChoose ? onToggle : undefined,
    onFail: useCallback(() => setFailed((current) => [...current, tab]), [tab]),
  };
};
