import Constants, { ExecutionEnvironment } from 'expo-constants';
import { TurboModuleRegistry } from 'react-native';

import { getAdUnitId } from './admob-config';

type GoogleMobileAdsModule = typeof import('react-native-google-mobile-ads');

let cachedAds: GoogleMobileAdsModule | null | undefined;
let initialized = false;
let adsSuppressed = false;
let interstitialAd: ReturnType<GoogleMobileAdsModule['InterstitialAd']['createForAdRequest']> | null =
  null;
let interstitialLoaded = false;
let rewardedAd: ReturnType<GoogleMobileAdsModule['RewardedAd']['createForAdRequest']> | null = null;
let rewardedLoaded = false;

export function setAdsSuppressed(suppressed: boolean): void {
  adsSuppressed = suppressed;
}

export function getAdsModule(): GoogleMobileAdsModule | null {
  if (cachedAds !== undefined) return cachedAds;

  // Cek non-enforcing dulu supaya Metro/RN tidak memunculkan error LogBox
  // saat aplikasi berjalan di Expo Go atau dev build yang belum di-rebuild.
  if (
    Constants.executionEnvironment === ExecutionEnvironment.StoreClient ||
    TurboModuleRegistry.get('RNGoogleMobileAdsModule') == null
  ) {
    cachedAds = null;
    return null;
  }

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    cachedAds = require('react-native-google-mobile-ads') as GoogleMobileAdsModule;
  } catch {
    cachedAds = null;
  }
  return cachedAds;
}

export function isAdMobAvailable(): boolean {
  return !adsSuppressed && getAdsModule() !== null;
}

export async function initAdMob(): Promise<void> {
  if (adsSuppressed) return;
  const ads = getAdsModule();
  if (!ads || initialized) return;
  initialized = true;
  try {
    await ads.default().initialize();
    loadInterstitial();
    loadRewarded();
  } catch {
    initialized = false;
  }
}

export function loadInterstitial(): void {
  if (adsSuppressed) return;
  const ads = getAdsModule();
  if (!ads) return;
  try {
    if (!interstitialAd) {
      interstitialAd = ads.InterstitialAd.createForAdRequest(
        getAdUnitId('interstitialAfterAction'),
        { requestNonPersonalizedAdsOnly: true }
      );
      interstitialAd.addAdEventListener(ads.AdEventType.LOADED, () => {
        interstitialLoaded = true;
      });
      interstitialAd.addAdEventListener(ads.AdEventType.CLOSED, () => {
        interstitialLoaded = false;
        if (!adsSuppressed) interstitialAd?.load();
      });
      interstitialAd.addAdEventListener(ads.AdEventType.ERROR, () => {
        interstitialLoaded = false;
      });
    }
    if (!interstitialLoaded) {
      interstitialAd.load();
    }
  } catch {
    interstitialLoaded = false;
  }
}

export async function showInterstitial(): Promise<boolean> {
  if (adsSuppressed) return false;
  if (!interstitialAd || !interstitialLoaded) {
    loadInterstitial();
    return false;
  }
  try {
    await interstitialAd.show();
    return true;
  } catch {
    interstitialLoaded = false;
    loadInterstitial();
    return false;
  }
}

export function loadRewarded(): void {
  if (adsSuppressed) return;
  const ads = getAdsModule();
  if (!ads) return;
  try {
    if (!rewardedAd) {
      rewardedAd = ads.RewardedAd.createForAdRequest(getAdUnitId('rewardedBonus'), {
        requestNonPersonalizedAdsOnly: true,
      });
      rewardedAd.addAdEventListener(ads.RewardedAdEventType.LOADED, () => {
        rewardedLoaded = true;
      });
      rewardedAd.addAdEventListener(ads.AdEventType.CLOSED, () => {
        rewardedLoaded = false;
        if (!adsSuppressed) rewardedAd?.load();
      });
      rewardedAd.addAdEventListener(ads.AdEventType.ERROR, () => {
        rewardedLoaded = false;
      });
    }
    if (!rewardedLoaded) {
      rewardedAd.load();
    }
  } catch {
    rewardedLoaded = false;
  }
}

export async function showRewarded(onEarned?: () => void): Promise<boolean> {
  if (adsSuppressed) return false;
  const ads = getAdsModule();
  if (!ads || !rewardedAd || !rewardedLoaded) {
    loadRewarded();
    return false;
  }
  try {
    const unsubscribe = onEarned
      ? rewardedAd.addAdEventListener(ads.RewardedAdEventType.EARNED_REWARD, () => {
          onEarned();
          unsubscribe?.();
        })
      : undefined;
    await rewardedAd.show();
    return true;
  } catch {
    rewardedLoaded = false;
    loadRewarded();
    return false;
  }
}
