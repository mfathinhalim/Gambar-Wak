export function isIapAvailable(): boolean {
  return false;
}

export async function initIapConnection(): Promise<boolean> {
  return false;
}

export async function getRemoveAdsProductPrice(): Promise<string | null> {
  return null;
}

export async function checkOwnedRemoveAds(): Promise<boolean> {
  return false;
}

export async function restoreRemoveAdsPurchases(): Promise<boolean> {
  return false;
}

export function subscribePurchaseEvents(): () => void {
  return () => {};
}

export async function buyRemoveAdsProduct(): Promise<void> {
  throw new Error('Pembelian dalam aplikasi hanya tersedia di aplikasi Android/iOS.');
}
