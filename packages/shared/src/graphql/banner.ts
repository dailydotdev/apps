import { gql } from 'graphql-request';
import type { Theme } from '../components/utilities';

export enum BannerCustomTheme {
  CabbageOnion = 'cabbage-onion',
  WhitePepper = 'white-pepper',
  CheeseBun = 'cheese-bun',
  BunBacon = 'bun-bacon',
  BaconCabbage = 'bacon-cabbage',
  WaterOnion = 'water-onion',
  AvocadoBlueCheese = 'avocado-blue-cheese',
  LettuceCheese = 'lettuce-cheese',
}

export type BannerTheme = Theme | BannerCustomTheme;

export type Banner = {
  timestamp: string;
  cta: string;
  subtitle: string;
  theme: BannerTheme;
  title: string;
  url: string;
};

export const BANNER_QUERY = gql`
  query Banner($lastSeen: DateTime) {
    banner(lastSeen: $lastSeen) {
      timestamp
      cta
      subtitle
      theme
      title
      url
    }
  }
`;
