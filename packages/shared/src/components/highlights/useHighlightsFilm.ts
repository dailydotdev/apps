import { useCallback, useEffect, useState } from 'react';
import { canPlayFilm } from '../../features/film/canPlayFilm';
import { useConditionalFeature } from '../../hooks/useConditionalFeature';
import { featureHighlightsFilm } from '../../lib/featureManagement';

/** Known after the first page, so the next one starts with its film. */
let wasAble = false;

/** The list is there for everybody else, and whenever the film can't play. */
export const useHighlightsFilm = (
  tab: string,
): {
  isFilm: boolean;
  onFail: () => void;
} => {
  const [isAble, setIsAble] = useState(wasAble);
  const [failed, setFailed] = useState<string[]>([]);
  const { value: isEnabled } = useConditionalFeature({
    feature: featureHighlightsFilm,
    shouldEvaluate: isAble,
  });

  useEffect(() => {
    wasAble = canPlayFilm();
    setIsAble(wasAble);
  }, []);

  return {
    isFilm: isAble && isEnabled && !failed.includes(tab),
    onFail: useCallback(() => setFailed((current) => [...current, tab]), [tab]),
  };
};
