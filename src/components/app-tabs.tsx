import { NativeTabs } from 'expo-router/native-tabs';
import { useColorScheme } from 'react-native';

import { Colors } from '@/constants/theme';

export default function AppTabs() {
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];

  return (
    <NativeTabs
      backgroundColor={colors.background}
      indicatorColor={colors.backgroundElement}
      labelStyle={{ selected: { color: colors.text } }}>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>Hapus BG</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="scissors" md="content_cut" />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="upscale">
        <NativeTabs.Trigger.Label>Upscale</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="sparkles" md="auto_awesome" />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="compress">
        <NativeTabs.Trigger.Label>Kompres</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf="arrow.down.right.and.arrow.up.left"
          md="compress"
        />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="editor">
        <NativeTabs.Trigger.Label>Editor</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="slider.horizontal.3" md="tune" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
