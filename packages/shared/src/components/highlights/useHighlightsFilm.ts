import { useCallback, useEffect, useState } from 'react';
import { canPlayFilm } from '../../features/film/canPlayFilm';

/** Known after the first page, so the next one starts with its film. */
let wasAble = false;

/** The list is there whenever the film can't play. */
export const useHighlightsFilm = (
  tab: string,
): {
  isFilm: boolean;
  onFail: () => void;
} => {
  const [isAble, setIsAble] = useState(wasAble);
  const [failed, setFailed] = useState<string[]>([]);

  useEffect(() => {
    wasAble = canPlayFilm();
    setIsAble(wasAble);
  }, []);

  return {
    isFilm: isAble && !failed.includes(tab),
    onFail: useCallback(() => setFailed((current) => [...current, tab]), [tab]),
  };
};
