import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useAppTheme } from '../hooks/useAppTheme';

interface CardProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function Card({ children, style, testID }: CardProps) {
  const { colors, radius } = useAppTheme();
  return (
    <View testID={testID} style={[styles.card, { backgroundColor: colors.surfaceElevated, borderRadius: radius.lg }, style]}>
      {children}
    </View>
  );
}

/** Rows in one card, with a line between them. */
export function CardList({ children, testID }: { children: React.ReactNode; testID?: string }) {
  const { colors } = useAppTheme();
  return (
    <Card style={styles.list} testID={testID}>
      {React.Children.toArray(children).map((child, index) => (
        <View key={index} style={index > 0 && { borderTopWidth: 1, borderTopColor: colors.border }}>{child}</View>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { padding: 18 },
  list: { paddingVertical: 4, paddingHorizontal: 16 },
});
