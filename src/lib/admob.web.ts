export function setAdsSuppressed(): void {
  // No-op di web.
}

export function isAdMobAvailable(): boolean {
  return false;
}

export async function initAdMob(): Promise<void> {
  // AdMob tidak tersedia di web.
}

export function loadInterstitial(): void {
  // No-op di web.
}

export async function showInterstitial(): Promise<boolean> {
  return false;
}

export function loadRewarded(): void {
  // No-op di web.
}

export async function showRewarded(): Promise<boolean> {
  return false;
}
