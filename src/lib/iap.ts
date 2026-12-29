import Constants, { ExecutionEnvironment } from 'expo-constants';
import { requireOptionalNativeModule } from 'expo-modules-core';

import { getRemoveAdsSku } from './iap-config';

type ExpoIapModule = typeof import('expo-iap');

let cachedIap: ExpoIapModule | null | undefined;
let connected = false;

function getIapModule(): ExpoIapModule | null {
  if (cachedIap !== undefined) return cachedIap;

  // expo-iap tidak tersedia di Expo Go atau dev build yang belum di-rebuild.
  if (
    Constants.executionEnvironment === ExecutionEnvironment.StoreClient ||
    requireOptionalNativeModule('ExpoIap') == null
  ) {
    cachedIap = null;
    return null;
  }

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    cachedIap = require('expo-iap') as ExpoIapModule;
  } catch {
    cachedIap = null;
  }
  return cachedIap;
}

export function isIapAvailable(): boolean {
  return getIapModule() !== null;
}

export async function initIapConnection(): Promise<boolean> {
  const iap = getIapModule();
  if (!iap) return false;
  if (connected) return true;
  try {
    connected = await iap.initConnection();
    return connected;
  } catch {
    connected = false;
    return false;
  }
}

export async function getRemoveAdsProductPrice(): Promise<string | null> {
  const iap = getIapModule();
  if (!iap) return null;
  const ok = await initIapConnection();
  if (!ok) return null;
  try {
    const sku = getRemoveAdsSku();
    const products = await iap.fetchProducts({ skus: [sku], type: 'in-app' });
    const match = Array.isArray(products)
      ? products.find((p) => p.id === sku)
      : undefined;
    return match?.displayPrice ?? null;
  } catch {
    return null;
  }
}

export async function checkOwnedRemoveAds(): Promise<boolean> {
  const iap = getIapModule();
  if (!iap) return false;
  const ok = await initIapConnection();
  if (!ok) return false;
  try {
    const sku = getRemoveAdsSku();
    const purchases = await iap.getAvailablePurchases();
    return purchases.some((p) => p.productId === sku);
  } catch {
    return false;
  }
}

export async function restoreRemoveAdsPurchases(): Promise<boolean> {
  const iap = getIapModule();
  if (!iap) return false;
  const ok = await initIapConnection();
  if (!ok) return false;
  try {
    await iap.restorePurchases();
    return await checkOwnedRemoveAds();
  } catch {
    return false;
  }
}

export function subscribePurchaseEvents(
  onPurchased: () => void,
  onError: (message: string, cancelled: boolean) => void
): () => void {
  const iap = getIapModule();
  if (!iap) return () => {};

  const sku = getRemoveAdsSku();

  const updatedSub = iap.purchaseUpdatedListener(async (purchase) => {
    if (purchase.productId !== sku) return;
    try {
      await iap.finishTransaction({ purchase, isConsumable: false });
    } catch {
      // Tetap buka fitur agar user tidak dirugikan; store akan replay jika belum selesai.
    }
    onPurchased();
  });

  const errorSub = iap.purchaseErrorListener((error) => {
    const cancelled = iap.isUserCancelledError(error);
    const msg = iap.getUserFriendlyErrorMessage(error) || 'Pembelian gagal.';
    onError(msg, cancelled);
  });

  return () => {
    updatedSub.remove();
    errorSub.remove();
  };
}

export async function buyRemoveAdsProduct(): Promise<void> {
  const iap = getIapModule();
  if (!iap) {
    throw new Error(
      'Pembelian dalam aplikasi membutuhkan Development Build atau Production Build (tidak tersedia di Expo Go).'
    );
  }
  const ok = await initIapConnection();
  if (!ok) {
    throw new Error('Gagal terhubung ke layanan toko aplikasi.');
  }
  const sku = getRemoveAdsSku();
  await iap.requestPurchase({
    type: 'in-app',
    request: {
      apple: { sku },
      google: { skus: [sku] },
    },
  });
}
