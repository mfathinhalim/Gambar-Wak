import { Platform } from 'react-native';

/**
 * Pusat konfigurasi AdMob.
 * Saat akun AdMob kamu sudah siap:
 * 1. Ganti androidAppId & iosAppId di app.json (plugin react-native-google-mobile-ads).
 * 2. Isi REAL_AD_UNITS di bawah dengan Ad Unit ID asli dari dashboard AdMob.
 * 3. Ubah FORCE_TEST_ADS ke false untuk build produksi.
 *
 * Catatan: Selama development (__DEV__ = true), aplikasi otomatis memakai Test ID resmi Google
 * agar akun AdMob tidak terkena banned invalid traffic.
 */
export const FORCE_TEST_ADS = true;

export const TEST_AD_UNITS = {
  banner: 'ca-app-pub-3940256099942544/6300978111',
  interstitial: 'ca-app-pub-3940256099942544/1033173712',
  rewarded: 'ca-app-pub-3940256099942544/5224354917',
} as const;

export type AdPlacement =
  | 'bannerRemoveBg'
  | 'bannerUpscale'
  | 'bannerCompress'
  | 'bannerEditor'
  | 'interstitialAfterAction'
  | 'rewardedBonus';

export const REAL_AD_UNITS: Record<AdPlacement, { android: string; ios: string }> = {
  bannerRemoveBg: {
    android: 'ca-app-pub-xxxxxxxxxxxxxxxx/xxxxxxxxxx',
    ios: 'ca-app-pub-xxxxxxxxxxxxxxxx/xxxxxxxxxx',
  },
  bannerUpscale: {
    android: 'ca-app-pub-xxxxxxxxxxxxxxxx/xxxxxxxxxx',
    ios: 'ca-app-pub-xxxxxxxxxxxxxxxx/xxxxxxxxxx',
  },
  bannerCompress: {
    android: 'ca-app-pub-xxxxxxxxxxxxxxxx/xxxxxxxxxx',
    ios: 'ca-app-pub-xxxxxxxxxxxxxxxx/xxxxxxxxxx',
  },
  bannerEditor: {
    android: 'ca-app-pub-xxxxxxxxxxxxxxxx/xxxxxxxxxx',
    ios: 'ca-app-pub-xxxxxxxxxxxxxxxx/xxxxxxxxxx',
  },
  interstitialAfterAction: {
    android: 'ca-app-pub-xxxxxxxxxxxxxxxx/xxxxxxxxxx',
    ios: 'ca-app-pub-xxxxxxxxxxxxxxxx/xxxxxxxxxx',
  },
  rewardedBonus: {
    android: 'ca-app-pub-xxxxxxxxxxxxxxxx/xxxxxxxxxx',
    ios: 'ca-app-pub-xxxxxxxxxxxxxxxx/xxxxxxxxxx',
  },
};

export function getAdUnitId(placement: AdPlacement): string {
  const isTest = __DEV__ || FORCE_TEST_ADS;
  if (isTest) {
    if (placement === 'interstitialAfterAction') return TEST_AD_UNITS.interstitial;
    if (placement === 'rewardedBonus') return TEST_AD_UNITS.rewarded;
    return TEST_AD_UNITS.banner;
  }
  const unit = REAL_AD_UNITS[placement];
  return Platform.OS === 'ios' ? unit.ios : unit.android;
}
