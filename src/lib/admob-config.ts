import { Platform } from "react-native";

/**
 * Pusat konfigurasi AdMob Gambar Wak.
 *
 * Semua REAL Ad Unit ID dibaca dari .env.
 *
 * Selama development (__DEV__ = true), aplikasi
 * otomatis menggunakan Google Test Ads.
 *
 * FORCE_TEST_ADS juga bisa digunakan untuk memaksa
 * penggunaan Test Ads pada build release.
 */

export const FORCE_TEST_ADS = false;

// ==================================
// GOOGLE TEST AD UNITS
// ==================================

export const TEST_AD_UNITS = {
  banner: "ca-app-pub-3940256099942544/6300978111",
  interstitial: "ca-app-pub-3940256099942544/1033173712",
  rewarded: "ca-app-pub-3940256099942544/5224354917",
} as const;

// ==================================
// AD PLACEMENTS
// ==================================

export type AdPlacement =
  | "bannerRemoveBg"
  | "bannerUpscale"
  | "bannerCompress"
  | "bannerEditor"
  | "interstitialAfterAction"
  | "rewardedBonus";

// ==================================
// REAL AD UNIT CONFIGURATION
// ==================================

export const REAL_AD_UNITS: Record<
  AdPlacement,
  { android: string; ios: string }
> = {
  bannerRemoveBg: {
    android: process.env.EXPO_PUBLIC_ADMOB_BANNER_BG_ANDROID ?? "",
    ios: process.env.EXPO_PUBLIC_ADMOB_BANNER_BG_IOS ?? "",
  },

  bannerUpscale: {
    android: process.env.EXPO_PUBLIC_ADMOB_BANNER_UPSCALE_ANDROID ?? "",
    ios: process.env.EXPO_PUBLIC_ADMOB_BANNER_UPSCALE_IOS ?? "",
  },

  bannerCompress: {
    android: process.env.EXPO_PUBLIC_ADMOB_BANNER_COMPRESS_ANDROID ?? "",
    ios: process.env.EXPO_PUBLIC_ADMOB_BANNER_COMPRESS_IOS ?? "",
  },

  bannerEditor: {
    android: process.env.EXPO_PUBLIC_ADMOB_BANNER_EDITOR_ANDROID ?? "",
    ios: process.env.EXPO_PUBLIC_ADMOB_BANNER_EDITOR_IOS ?? "",
  },

  interstitialAfterAction: {
    android: process.env.EXPO_PUBLIC_ADMOB_INTERSTITIAL_ANDROID ?? "",
    ios: process.env.EXPO_PUBLIC_ADMOB_INTERSTITIAL_IOS ?? "",
  },

  rewardedBonus: {
    android: process.env.EXPO_PUBLIC_ADMOB_REWARDED_ANDROID ?? "",
    ios: process.env.EXPO_PUBLIC_ADMOB_REWARDED_IOS ?? "",
  },
};

// ==================================
// GET AD UNIT ID
// ==================================

export function getAdUnitId(placement: AdPlacement): string {
  // Always use test ads during development
  const isTest = __DEV__ || FORCE_TEST_ADS;

  if (isTest) {
    if (placement === "interstitialAfterAction") {
      return TEST_AD_UNITS.interstitial;
    }

    if (placement === "rewardedBonus") {
      return TEST_AD_UNITS.rewarded;
    }

    return TEST_AD_UNITS.banner;
  }

  // Get real ad unit based on platform
  const unit = REAL_AD_UNITS[placement];

  const adUnitId = Platform.OS === "ios" ? unit.ios : unit.android;

  if (!adUnitId) {
    throw new Error(
      `Missing AdMob Ad Unit ID for placement: ${placement} (${Platform.OS})`,
    );
  }

  return adUnitId;
}
