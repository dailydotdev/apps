import { useQueryClient } from '@tanstack/react-query';
import { useAuthContext } from '../contexts/AuthContext';
import { BOOT_QUERY_KEY } from '../contexts/common';
import type { Squad } from '../graphql/sources';
import type { Boot } from '../lib/boot';
import { isMarketingCtaTarget } from '../components/marketing/cta/common';
import type {
  MarketingCta,
  MarketingCtaVariant,
} from '../components/marketing/cta/common';
import { CLEAR_MARKETING_CTA_MUTATION } from '../graphql/users';
import { gqlClient } from '../graphql/common';

type UseBoot = {
  addSquad: (squad: Squad) => void;
  deleteSquad: (squadId: string) => void;
  updateSquad: (squad: Squad) => void;
  getMarketingCta: (variant: MarketingCtaVariant) => MarketingCta | null;
  clearMarketingCta: (campaignId: string) => void;
};

const sortSquads = (squads: Squad[]): Squad[] =>
  [...squads].sort((a, b) => {
    const aFav = !!a.favoritedAt;
    const bFav = !!b.favoritedAt;
    if (aFav !== bFav) {
      return aFav ? -1 : 1;
    }
    if (aFav && bFav) {
      const aTime = new Date(a.favoritedAt as string).getTime();
      const bTime = new Date(b.favoritedAt as string).getTime();
      if (aTime !== bTime) {
        return bTime - aTime;
      }
    }
    return a.name.toLocaleLowerCase().localeCompare(b.name.toLocaleLowerCase());
  });

export const useBoot = (): UseBoot => {
  const client = useQueryClient();
  const { isAndroidApp } = useAuthContext();
  const getBootData = () => client.getQueryData<Boot>(BOOT_QUERY_KEY);

  const addSquad = (squad: Squad) => {
    const bootData = getBootData();
    const currentSquads = bootData?.squads || [];
    const squadExists = currentSquads.some((item) => item.id === squad.id);

    if (squadExists) {
      return;
    }

    const squads = sortSquads([...currentSquads, squad]);
    client.setQueryData<Boot>(BOOT_QUERY_KEY, { ...bootData, squads });
  };

  const deleteSquad = (squadId: string) => {
    const bootData = getBootData();
    const squads = bootData.squads?.filter((squad) => squad.id !== squadId);
    client.setQueryData<Boot>(BOOT_QUERY_KEY, { ...bootData, squads });
  };

  const updateSquad = (squad: Squad) => {
    const bootData = getBootData();
    const squads = bootData.squads?.map((bootSquad) =>
      squad.id !== bootSquad.id ? bootSquad : squad,
    );
    client.setQueryData<Boot>(BOOT_QUERY_KEY, {
      ...bootData,
      squads: sortSquads(squads ?? []),
    });
  };

  const getMarketingCta = (
    variant: MarketingCtaVariant,
  ): MarketingCta | null => {
    const bootData = getBootData();

    if (
      !bootData?.marketingCta ||
      bootData?.marketingCta?.variant !== variant
    ) {
      return null;
    }

    if (
      isMarketingCtaTarget(bootData?.marketingCta?.targets, isAndroidApp) ===
      false
    ) {
      return null;
    }

    return bootData?.marketingCta;
  };

  const clearMarketingCta = (campaignId: string) => {
    const bootData = getBootData();
    gqlClient.request(CLEAR_MARKETING_CTA_MUTATION, {
      campaignId,
    });

    client.setQueryData<Boot>(BOOT_QUERY_KEY, {
      ...bootData,
      marketingCta: null,
    });
  };

  return {
    addSquad,
    deleteSquad,
    updateSquad,
    getMarketingCta,
    clearMarketingCta,
  };
};
