import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import { Alert } from 'react-native';

import { initAdMob, setAdsSuppressed } from '@/lib/admob';
import {
  buyRemoveAdsProduct,
  checkOwnedRemoveAds,
  getRemoveAdsProductPrice,
  isIapAvailable,
  restoreRemoveAdsPurchases,
  subscribePurchaseEvents,
} from '@/lib/iap';
import { ADS_REMOVED_STORAGE_KEY } from '@/lib/iap-config';

type AdsRemovedContextValue = {
  adsRemoved: boolean;
  ready: boolean;
  priceLabel: string | null;
  purchasing: boolean;
  restoring: boolean;
  iapAvailable: boolean;
  buyRemoveAds: () => Promise<void>;
  restoreRemoveAds: () => Promise<void>;
};

const AdsRemovedContext = createContext<AdsRemovedContextValue>({
  adsRemoved: false,
  ready: false,
  priceLabel: null,
  purchasing: false,
  restoring: false,
  iapAvailable: false,
  buyRemoveAds: async () => {},
  restoreRemoveAds: async () => {},
});

export function AdsRemovedProvider({ children }: { children: ReactNode }) {
  const [adsRemoved, setAdsRemoved] = useState(false);
  const [ready, setReady] = useState(false);
  const [priceLabel, setPriceLabel] = useState<string | null>(null);
  const [purchasing, setPurchasing] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const iapAvailable = isIapAvailable();

  const persistRemoved = useCallback(async (value: boolean) => {
    setAdsRemoved(value);
    setAdsSuppressed(value);
    try {
      await AsyncStorage.setItem(ADS_REMOVED_STORAGE_KEY, value ? '1' : '0');
    } catch {
      // Ignore storage error
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function bootstrap() {
      let cached = false;
      try {
        cached = (await AsyncStorage.getItem(ADS_REMOVED_STORAGE_KEY)) === '1';
      } catch {
        cached = false;
      }

      if (!active) return;
      setAdsRemoved(cached);
      setAdsSuppressed(cached);
      setReady(true);

      if (iapAvailable) {
        const [owned, price] = await Promise.all([
          checkOwnedRemoveAds(),
          getRemoveAdsProductPrice(),
        ]);
        if (!active) return;
        if (price) setPriceLabel(price);
        if (owned && !cached) {
          await persistRemoved(true);
          return;
        }
        if (!owned && !cached) {
          void initAdMob();
        }
      } else if (!cached) {
        void initAdMob();
      }
    }

    void bootstrap();

    const unsubscribe = subscribePurchaseEvents(
      () => {
        setPurchasing(false);
        void persistRemoved(true);
        Alert.alert('Terima kasih!', 'Iklan sudah dihapus selamanya.');
      },
      (message, cancelled) => {
        setPurchasing(false);
        if (!cancelled) {
          Alert.alert('Pembelian gagal', message);
        }
      }
    );

    return () => {
      active = false;
      unsubscribe();
    };
  }, [iapAvailable, persistRemoved]);

  const buyRemoveAds = useCallback(async () => {
    if (adsRemoved || purchasing) return;
    if (!iapAvailable) {
      if (__DEV__) {
        Alert.alert(
          'Mode Expo Go / Web',
          'Pembelian asli aktif setelah Development / Production Build dengan expo-iap. Mau simulasi status bebas iklan?',
          [
            { text: 'Batal', style: 'cancel' },
            {
              text: 'Simulasikan',
              onPress: () => void persistRemoved(true),
            },
          ]
        );
      } else {
        Alert.alert(
          'Belum tersedia',
          'Pembelian dalam aplikasi hanya tersedia di aplikasi Android/iOS.'
        );
      }
      return;
    }

    setPurchasing(true);
    try {
      await buyRemoveAdsProduct();
    } catch (e) {
      setPurchasing(false);
      Alert.alert(
        'Pembelian gagal',
        e instanceof Error ? e.message : 'Coba lagi nanti.'
      );
    }
  }, [adsRemoved, purchasing, iapAvailable, persistRemoved]);

  const restoreRemoveAds = useCallback(async () => {
    if (restoring) return;
    if (!iapAvailable) {
      Alert.alert(
        'Belum tersedia',
        'Pemulihan pembelian aktif di aplikasi Android/iOS (Development / Production Build).'
      );
      return;
    }

    setRestoring(true);
    try {
      const owned = await restoreRemoveAdsPurchases();
      if (owned) {
        await persistRemoved(true);
        Alert.alert('Berhasil dipulihkan', 'Status bebas iklan kamu sudah aktif.');
      } else {
        Alert.alert('Tidak ditemukan', 'Belum ada pembelian Hapus Iklan di akun ini.');
      }
    } catch {
      Alert.alert('Gagal memulihkan', 'Coba lagi nanti.');
    } finally {
      setRestoring(false);
    }
  }, [restoring, iapAvailable, persistRemoved]);

  return (
    <AdsRemovedContext.Provider
      value={{
        adsRemoved,
        ready,
        priceLabel,
        purchasing,
        restoring,
        iapAvailable,
        buyRemoveAds,
        restoreRemoveAds,
      }}>
      {children}
    </AdsRemovedContext.Provider>
  );
}

export function useAdsRemoved(): AdsRemovedContextValue {
  return useContext(AdsRemovedContext);
}
