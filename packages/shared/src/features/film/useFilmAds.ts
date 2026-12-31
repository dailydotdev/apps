import { useState } from 'react';
import { useQueries } from '@tanstack/react-query';
import type { Ad } from '../../graphql/posts';
import { useConditionalFeature } from '../../hooks/useConditionalFeature';
import { useIsPlusAdFree } from '../../hooks/useIsPlusAdFree';
import { AdPlacement } from '../../lib/ads';
import { getAdSlotIndex } from '../../lib/feed';
import type { FeedAdTemplate } from '../../lib/feed';
import { featureFeedAdTemplate } from '../../lib/featureManagement';
import { getPostPath } from '../../lib/links';
import { RequestKey } from '../../lib/query';
import { getAdvertiserName } from '../../components/cards/ad/common/common';
import { useFetchAd } from '../monetization/useFetchAd';
import { checkImage } from './images';
import type { Playlist, Progress } from './playlist';
import { getAdId, isAdId } from './types';
import type { FilmAd, SceneId } from './types';

/** An ad is asked for this many scenes before its turn. */
const ahead = 3;

type FilmAdDraft = Omit<FilmAd, 'isPlain'>;

const readAd = (ad: Ad): FilmAdDraft => {
  const { post, source } = ad.data ?? {};

  if (post) {
    return {
      ad,
      sentence: post.title ?? '',
      image: post.image,
      company: post.source?.name ?? '',
      logo: post.source?.image,
      action: 'Read post',
      path: getPostPath(post),
    };
  }
  if (source) {
    return {
      ad,
      sentence: source.description || source.name,
      image: source.headerImage || source.image,
      company: source.name,
      logo: source.image,
      action: 'View Squad',
      path: source.permalink,
    };
  }
  const company = getAdvertiserName(ad);

  return {
    ad,
    sentence: ad.description,
    image: ad.image,
    company,
    logo: ad.companyLogo,
    action: ad.callToAction ?? `Visit ${company}`,
  };
};

const loadAd = async (ad: Ad | null): Promise<FilmAd | null> => {
  const draft = ad && readAd(ad);

  if (!draft?.sentence || !draft.image) {
    return null;
  }
  const state = await checkImage(draft.image);

  return state ? { ...draft, isPlain: state === 'plain' } : null;
};

/** The same stories, with a slot for an ad now and then. */
export const placeAds = (
  parts: SceneId[][],
  { adStart, adRepeat = 0, adJitter }: FeedAdTemplate,
  seed: string,
): Playlist => {
  let slot = 0;

  return parts.map((stories, part) =>
    stories.reduce<SceneId[]>((list, story) => {
      const isSlot =
        getAdSlotIndex({
          index: list.length,
          adStart,
          adRepeat,
          adJitter,
          seed: `${seed}${part}`,
        }) !== undefined;

      if (!isSlot) {
        return [...list, story];
      }
      slot += 1;

      return [...list, getAdId(slot), story];
    }, []),
  );
};

/**
 * Ads come from the ad server one at a time, only for somebody who is about to
 * get there. A slot without an ad is not in the film.
 */
export const useFilmAds = (
  parts: SceneId[][],
  progress: Progress,
  feedName: string,
): { playlist: Playlist; ads: Map<SceneId, FilmAd> } => {
  const [seed] = useState(() => Math.random().toString(36).slice(2));
  const isAdFree = useIsPlusAdFree();
  const { fetchAd, isAdConsentReady } = useFetchAd(!isAdFree);
  const { value: templates } = useConditionalFeature({
    feature: featureFeedAdTemplate,
    shouldEvaluate: !isAdFree,
  });
  const template = templates.film ?? featureFeedAdTemplate.defaultValue.film;
  const full = isAdFree ? parts : placeAds(parts, template, seed);
  const slots = full.flat().filter(isAdId);
  const list = full[progress.part] ?? [];
  const place = list.indexOf(progress.id);
  const soon = list.slice(Math.max(0, place), place + 1 + ahead);

  const results = useQueries({
    queries: slots.map((id) => ({
      queryKey: [RequestKey.Ads, 'film', feedName, seed, id],
      queryFn: async () =>
        loadAd(
          await fetchAd({
            placement: AdPlacement.Feed,
            active: id !== slots[0],
          }),
        ),
      enabled: isAdConsentReady && soon.includes(id),
      staleTime: Infinity,
      retry: false,
    })),
  });
  const ads = new Map<SceneId, FilmAd>();
  results.forEach(({ data }, index) => {
    if (data) {
      ads.set(slots[index], data);
    }
  });

  return {
    ads,
    playlist: full.map((ids) => ids.filter((id) => !isAdId(id) || ads.has(id))),
  };
};
