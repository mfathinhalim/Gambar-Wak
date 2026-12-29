import { Pressable, StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useAdsRemoved } from '@/hooks/use-ads-removed';
import { getAdsModule } from '@/lib/admob';
import { type AdPlacement, getAdUnitId } from '@/lib/admob-config';

import { ThemedText } from './themed-text';

export function AdBanner({ placement }: { placement: AdPlacement }) {
  const { adsRemoved, ready, priceLabel, purchasing, restoring, buyRemoveAds, restoreRemoveAds } =
    useAdsRemoved();

  if (!ready || adsRemoved) return null;

  const ads = getAdsModule();

  return (
    <View style={styles.wrapper}>
      {ads ? (
        <View style={styles.container}>
          <ads.BannerAd
            unitId={getAdUnitId(placement)}
            size={ads.BannerAdSize.ANCHORED_ADAPTIVE_BANNER}
            requestOptions={{ requestNonPersonalizedAdsOnly: true }}
          />
        </View>
      ) : __DEV__ ? (
        <View style={styles.placeholder}>
          <ThemedText type="small" themeColor="textSecondary">
            Slot Iklan AdMob ({placement}) — aktif di Dev/Production Build
          </ThemedText>
        </View>
      ) : null}

      <View style={styles.linksRow}>
        <Pressable disabled={purchasing} onPress={() => void buyRemoveAds()}>
          <ThemedText type="small" themeColor="textSecondary" style={styles.linkText}>
            {purchasing
              ? 'Memproses…'
              : priceLabel
                ? `Hapus iklan (${priceLabel})`
                : 'Hapus iklan'}
          </ThemedText>
        </Pressable>
        <ThemedText type="small" themeColor="textSecondary">
          ·
        </ThemedText>
        <Pressable disabled={restoring} onPress={() => void restoreRemoveAds()}>
          <ThemedText type="small" themeColor="textSecondary" style={styles.linkText}>
            {restoring ? 'Memulihkan…' : 'Pulihkan pembelian'}
          </ThemedText>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { width: '100%', gap: Spacing.one },
  container: {
    width: '100%',
    alignItems: 'center',
  },
  placeholder: {
    width: '100%',
    minHeight: 50,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'rgba(127,127,127,0.35)',
    borderRadius: Spacing.two,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.two,
  },
  linksRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: Spacing.two,
  },
  linkText: { textDecorationLine: 'underline' },
});
