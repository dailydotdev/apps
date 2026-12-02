import type { ReactElement, ReactNode } from 'react';
import React, {
  useContext,
  useEffect,
  useRef,
  useState,
  createContext,
  useCallback,
} from 'react';
import { useMutation } from '@tanstack/react-query';
import type {
  Context,
  GrowthBookContextValue,
} from '@growthbook/growthbook-react';
import {
  GrowthBook,
  GrowthBookContext,
  GrowthBookProvider as Provider,
} from '@growthbook/growthbook-react';
import type { WidenPrimitives, JSONValue } from '@growthbook/growthbook';
import dynamic from 'next/dynamic';
import { isGBDevMode, isProduction } from '../lib/constants';
import type { BootApp, BootCacheData } from '../lib/boot';
import { apiUrl } from '../lib/config';
import { useRequestProtocol } from '../hooks/useRequestProtocol';
import type { Feature } from '../lib/featureManagement';
import { feature as localFeature } from '../lib/featureManagement';
import { useViewSize, ViewSize } from '../hooks/useViewSize';

const ServerError = dynamic(
  () => import(/* webpackChunkName: "serverError" */ './errors/ServerError'),
);
type GetFeatureValue = <T extends JSONValue>(
  feature: Feature<T>,
) => WidenPrimitives<T> | undefined;

export type FeaturesReadyContextValue = {
  ready: boolean;
  /** Ready, or the boot answered or failed with no features to wait for. */
  settled: boolean;
  getFeatureValue: GetFeatureValue;
};

export const FeaturesReadyContext = createContext<FeaturesReadyContextValue>({
  ready: false,
  settled: false,
  getFeatureValue<T extends JSONValue>(feature: Feature<T>) {
    return feature.defaultValue as WidenPrimitives<T>;
  },
});

export const useFeaturesReadyContext = (): FeaturesReadyContextValue =>
  useContext(FeaturesReadyContext);

export type GrowthBookProviderProps = {
  app: BootApp;
  user?: BootCacheData['user'];
  deviceId: string;
  version?: string;
  experimentation?: BootCacheData['exp'];
  updateExperimentation?: (exp: BootCacheData['exp']) => unknown;
  /** The boot has answered, or failed, so no features are still on the way. */
  isBootSettled?: boolean;
  children?: ReactNode;
};

export const GrowthBookProvider = ({
  app,
  user,
  deviceId,
  version,
  experimentation,
  updateExperimentation,
  isBootSettled = false,
  children,
}: GrowthBookProviderProps): ReactElement => {
  const { fetchMethod } = useRequestProtocol();
  const [ready, setReady] = useState(false);
  const { mutateAsync: sendAllocation } = useMutation({
    mutationFn: async (data: { experimentId: string; variationId: string }) => {
      const res = await fetchMethod(`${apiUrl}/e/x`, {
        method: 'POST',
        body: JSON.stringify({
          event_timestamp: new Date(),
          user_id: user?.id,
          device_id: deviceId,
          experiment_id: data.experimentId,
          variation_id: data.variationId,
        }),
        credentials: 'include',
        headers: {
          'content-type': 'application/json',
        },
      });
      await res?.text();
    },
    retry: 3,
  });
  const isMobile = useViewSize(ViewSize.MobileL);

  const callback = useRef<Context['trackingCallback']>(undefined);
  const [gb] = useState<GrowthBook>(
    () =>
      new GrowthBook({
        enableDevMode: !isProduction || isGBDevMode,
        trackingCallback: (...args) => callback.current?.(...args),
      }),
  );

  useEffect(() => {
    if (gb && experimentation?.features) {
      const currentFeats = gb.getFeatures?.();
      // Do not update when the features are already set
      if (!currentFeats || !Object.keys(currentFeats).length) {
        gb.setFeatures?.(experimentation.features);
        setReady(true);
      }
    }
  }, [experimentation?.features, gb]);

  useEffect(() => {
    callback.current = async (experiment, result) => {
      const variationId = result.variationId.toString();
      const key = btoa(`${experiment.key}:${variationId}`);
      if (experimentation?.e?.includes(key)) {
        return;
      }
      await sendAllocation({
        experimentId: experiment.key,
        variationId,
      });
      updateExperimentation?.({
        // default values in case of experimentation missing
        a: [],
        ...experimentation,
        e: [...(experimentation?.e ?? []), key],
      });
    };
  }, [
    user,
    deviceId,
    experimentation?.e,
    sendAllocation,
    updateExperimentation,
    experimentation,
  ]);

  useEffect(() => {
    if (!gb || !user?.id) {
      return;
    }

    let atts: Record<string, unknown> = {
      userId: user.id,
      deviceId,
      version,
      platform: app,
      mobile: isMobile,
      ...experimentation?.a,
    };

    if (user && 'providers' in user) {
      // Logged-in user attributes
      atts = {
        ...atts,
        loggedIn: true,
        registrationDate: user.createdAt,
      };
    } else {
      // Anonymous user attributes
      atts = {
        ...atts,
        loggedIn: false,
        firstVisit: user.firstVisit,
      };
    }
    gb.setAttributes(atts);
  }, [app, user, deviceId, gb, version, experimentation?.a, isMobile]);

  const featuresReadyContext: FeaturesReadyContextValue = {
    ready,
    // Fails open: a boot that answered without features, or failed, has
    // nothing left to wait for.
    settled:
      ready ||
      ((isBootSettled || !!experimentation) && !experimentation?.features),
    getFeatureValue: useCallback(
      (feature) => gb.getFeatureValue(feature.id, feature.defaultValue),
      [gb],
    ),
  };

  const errorFeatureOn = gb.getFeatureValue(
    localFeature.showError.id,
    localFeature.showError.defaultValue,
  );
  if (errorFeatureOn) {
    return (
      <div className="mx-2 flex h-screen items-center justify-center">
        <ServerError />
      </div>
    );
  }

  return (
    <FeaturesReadyContext.Provider value={featuresReadyContext}>
      <Provider growthbook={gb}>{children}</Provider>
    </FeaturesReadyContext.Provider>
  );
};

export const useGrowthBookContext = (): GrowthBookContextValue =>
  useContext(GrowthBookContext);

export const useFeatureIsOn = (feature?: Feature<JSONValue>): boolean => {
  const { growthbook } = useGrowthBookContext();

  return !!feature && !!growthbook?.isOn(feature.id);
};

export const useFeature: GetFeatureValue = (feature) => {
  const { growthbook } = useGrowthBookContext();

  return growthbook
    ? growthbook.getFeatureValue(feature.id, feature.defaultValue)
    : (feature.defaultValue as WidenPrimitives<typeof feature.defaultValue>);
};

// Re-exported so harnesses (Storybook, tests) can pin an experiment arm without
// depending on the GrowthBook package directly.
export { GrowthBookContext };
