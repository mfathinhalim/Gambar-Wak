import {
  TabList,
  type TabListProps,
  TabSlot,
  TabTrigger,
  type TabTriggerSlotProps,
  Tabs,
} from 'expo-router/ui';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { ThemedText } from './themed-text';
import { ThemedView } from './themed-view';

export default function AppTabs() {
  return (
    <Tabs>
      <TabList asChild>
        <SimpleTabBar>
          <TabTrigger name="index" href="/" asChild>
            <TabButton icon={{ ios: 'scissors', web: 'content_cut' }}>Hapus BG</TabButton>
          </TabTrigger>
          <TabTrigger name="upscale" href="/upscale" asChild>
            <TabButton icon={{ ios: 'sparkles', web: 'auto_awesome' }}>Upscale</TabButton>
          </TabTrigger>
          <TabTrigger name="compress" href="/compress" asChild>
            <TabButton icon={{ ios: 'arrow.down.right.and.arrow.up.left', web: 'compress' }}>
              Kompres
            </TabButton>
          </TabTrigger>
          <TabTrigger name="editor" href="/editor" asChild>
            <TabButton icon={{ ios: 'slider.horizontal.3', web: 'tune' }}>Editor</TabButton>
          </TabTrigger>
        </SimpleTabBar>
      </TabList>
      <TabSlot style={styles.slot} />
    </Tabs>
  );
}

type TabButtonProps = Omit<TabTriggerSlotProps, 'ref'> &
  Pick<ComponentProps<typeof Pressable>, 'ref'> & {
    icon: SymbolViewProps['name'];
  };

function TabButton({ children, isFocused, icon, ...props }: TabButtonProps) {
  const theme = useTheme();
  const tint = isFocused ? theme.text : theme.textSecondary;

  return (
    <Pressable {...props} style={({ pressed }) => [styles.tab, pressed && styles.pressed]}>
      <ThemedView
        type={isFocused ? 'backgroundSelected' : 'background'}
        style={styles.tabInner}>
        <SymbolView name={icon} tintColor={tint} size={16} />
        <ThemedText type={isFocused ? 'smallBold' : 'small'} themeColor={isFocused ? 'text' : 'textSecondary'}>
          {children}
        </ThemedText>
      </ThemedView>
    </Pressable>
  );
}

function SimpleTabBar(props: TabListProps) {
  return (
    <View style={styles.barOuter}>
      <ThemedView {...props} type="backgroundElement" style={styles.barInner}>
        {props.children}
      </ThemedView>
    </View>
  );
}

const styles = StyleSheet.create({
  slot: { flex: 1 },
  barOuter: {
    width: '100%',
    alignItems: 'center',
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.three,
  },
  barInner: {
    width: '100%',
    maxWidth: MaxContentWidth,
    flexDirection: 'row',
    gap: Spacing.one,
    padding: Spacing.one,
    borderRadius: Spacing.two,
  },
  tab: { flex: 1 },
  tabInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.one,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.one,
    borderRadius: Spacing.one,
  },
  pressed: { opacity: 0.7 },
});
