import { fn } from 'storybook/test';

// GrowthBook enables feature flagging and experimentation.
export class GrowthBook {
  constructor() {
    return this;
  }

  getFeatureValue = (_name: string, value: any) => value || 'control';

  isOn = fn().mockName('isOn').mockReturnValue(true);

  setAttributes = fn().mockName('setAttributes');

  getAttributes = fn().mockName('getAttributes').mockReturnValue({});

  setFeatures = fn().mockName('setFeatures');

  getFeatures = fn().mockName('getFeatures').mockReturnValue({});

  setRenderer = fn().mockName('setRenderer');
}

export const setPolyfills = fn();

export const configureCache = fn();

export const clearCache = fn();

export const setAttributes = fn();

export const getPolyfills = fn();

export const prefetchPayload = fn();

export const helpers = {};

export class StickyBucketService {}

export class BrowserCookieStickyBucketService extends StickyBucketService {}

export class ExpressCookieStickyBucketService extends StickyBucketService {}

export class LocalStorageStickyBucketService extends StickyBucketService {}

export class RedisStickyBucketService extends StickyBucketService {}
