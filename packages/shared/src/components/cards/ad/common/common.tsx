import type { HTMLAttributes } from 'react';
import type { Ad } from '../../../../graphql/posts';
import type { ViewabilityData } from '../../../../features/monetization/viewability';

/** Direct ads send no `company`; `source` is the advertiser's name. */
export const getAdvertiserName = (ad: Ad): string =>
  ad.company?.trim() || ad.source;

type Callback = (ad: Ad) => unknown;
export interface AdCardProps {
  ad: Ad;
  index: number;
  feedIndex: number;
  onLinkClick?: Callback;
  onViewable?: (ad: Ad, data: ViewabilityData) => void;
  domProps?: HTMLAttributes<HTMLDivElement>;
}
