import React, { useEffect, useRef } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, View } from 'react-native';
import { CalendarCheck, ScanSearch } from 'lucide-react-native';
import { Typography } from '../../../components/Typography';
import { useAppTheme } from '../../../hooks/useAppTheme';

const PAPER_HEIGHT = 330;
const LINES = [['60%', 16], ['86%', 8], ['81%', 8], ['52%', 8], null, ['86%', 8], ['76%', 8], ['82%', 8], ['34%', 8]] as const;

/** A page being read. The band moves over it and stops on the date once that is really known. */
export function ScanningPaper({ foundDate }: { foundDate: string | null }) {
  const { colors: { hero } } = useAppTheme();
  const position = useRef(new Animated.Value(0.5)).current;

  useEffect(() => {
    if (foundDate) {
      Animated.timing(position, { toValue: 0.5, duration: 250, useNativeDriver: true }).start();
      return;
    }
    let loop: Animated.CompositeAnimation | undefined;
    let stopped = false;
    AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (reduce || stopped) return;
      const move = (toValue: number) =>
        Animated.timing(position, { toValue, duration: 1300, easing: Easing.inOut(Easing.quad), useNativeDriver: true });
      loop = Animated.loop(Animated.sequence([move(1), move(0)]));
      loop.start();
    }, () => undefined);
    return () => {
      stopped = true;
      loop?.stop();
    };
  }, [foundDate, position]);

  const Icon = foundDate ? CalendarCheck : ScanSearch;
  return (
    <View style={styles.area} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <View style={[styles.paper, styles.behind, { backgroundColor: hero.track }]} />
      <View style={[styles.paper, styles.front]}>
        {LINES.map((line, index) =>
          line ? (
            <View key={index} style={[styles.line, index === 0 && styles.titleLine, { width: line[0], height: line[1] }]} />
          ) : (
            <View key={index} style={styles.space} />
          ))}
        <Animated.View
          style={[
            styles.band,
            {
              backgroundColor: hero.soon,
              transform: [{ translateY: position.interpolate({ inputRange: [0, 1], outputRange: [-(PAPER_HEIGHT / 2 - 40), PAPER_HEIGHT / 2 - 40] }) }],
            },
          ]}
        >
          <Icon size={26} color={hero.ink} />
          <Typography variant="heading3" color={hero.ink} numberOfLines={1} style={styles.bandText} maxFontSizeMultiplier={1.2}>
            {foundDate ?? 'Looking for the date…'}
          </Typography>
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  area: { height: PAPER_HEIGHT + 30, alignItems: 'center', justifyContent: 'center' },
  paper: { position: 'absolute', width: '76%', maxWidth: 290, height: PAPER_HEIGHT, borderRadius: 20 },
  behind: { transform: [{ rotate: '-6deg' }] },
  front: { backgroundColor: '#FFFFFF', padding: 26, gap: 13, transform: [{ rotate: '2deg' }] },
  line: { borderRadius: 4, backgroundColor: '#E1EAE7' },
  titleLine: { backgroundColor: '#B9CCC7', borderRadius: 5 },
  space: { height: 66 },
  band: {
    position: 'absolute',
    left: -18,
    right: -14,
    top: PAPER_HEIGHT / 2 - 28,
    height: 56,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 20,
  },
  bandText: { flex: 1 },
});
