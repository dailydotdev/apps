import { useCallback, useEffect, useState } from 'react';
import { canPlayFilm } from '../../features/film/canPlayFilm';
import { useConditionalFeature } from '../../hooks/useConditionalFeature';
import { featureHighlightsFilm } from '../../lib/featureManagement';

/** The list is there for everybody else, and whenever the film can't play. */
export const useHighlightsFilm = (
  tab: string,
): {
  isFilm: boolean;
  onFail: () => void;
} => {
  const [isAble, setIsAble] = useState(false);
  const [failed, setFailed] = useState<string[]>([]);
  const { value: isEnabled } = useConditionalFeature({
    feature: featureHighlightsFilm,
    shouldEvaluate: isAble,
  });

  useEffect(() => {
    setIsAble(canPlayFilm());
  }, []);

  return {
    isFilm: isAble && isEnabled && !failed.includes(tab),
    onFail: useCallback(() => setFailed((current) => [...current, tab]), [tab]),
  };
};
