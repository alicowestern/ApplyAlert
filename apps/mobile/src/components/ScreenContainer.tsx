/**
 * ScreenContainer — standard wrapper for all screens.
 *
 * Provides consistent padding, safe area handling,
 * and background color.
 */

import React, { useContext } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BottomTabBarHeightContext } from '@react-navigation/bottom-tabs';
import { useAppTheme } from '../hooks/useAppTheme';

interface ScreenContainerProps {
  children: React.ReactNode;
  /** If true, uses edge-to-edge layout without padding. */
  noPadding?: boolean;
  /** Test ID for testing. */
  testID?: string;
}

export function ScreenContainer({ children, noPadding = false, testID }: ScreenContainerProps) {
  const theme = useAppTheme();
  // The tab bar already keeps clear of the phone's own bottom bar
  const aboveTabBar = useContext(BottomTabBarHeightContext) !== undefined;

  return (
    <SafeAreaView
      testID={testID}
      edges={aboveTabBar ? ['top', 'left', 'right'] : undefined}
      style={[
        styles.container,
        { backgroundColor: theme.colors.background },
      ]}
    >
      <View
        style={[
          styles.content,
          !noPadding && { paddingHorizontal: theme.spacing.lg },
        ]}
      >
        {children}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    flex: 1,
  },
});
