import { Platform } from 'react-native';

/**
 * Pusat konfigurasi In-App Purchase (expo-iap).
 *
 * Saat akun Google Play Console / App Store Connect sudah siap:
 * 1. Buat produk tipe Non-Consumable (sekali beli, selamanya).
 * 2. Samakan SKU / Product ID di bawah dengan yang kamu buat di store.
 * 3. Build ulang dev/production build (expo-iap tidak jalan di Expo Go).
 */
export const REMOVE_ADS_SKU = {
  android: 'remove_ads_lifetime',
  ios: 'remove_ads_lifetime',
} as const;

export const ADS_REMOVED_STORAGE_KEY = '@lowdominos/ads_removed_v1';

export function getRemoveAdsSku(): string {
  return Platform.OS === 'ios' ? REMOVE_ADS_SKU.ios : REMOVE_ADS_SKU.android;
}
