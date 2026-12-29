import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { useAppTheme } from '../hooks/useAppTheme';

/** The app icon. Same shapes as res/drawable/ic_launcher_foreground.xml. */
export function BrandIcon({ size }: { size: number }) {
  const { colors: { hero } } = useAppTheme();
  return (
    <Svg width={size} height={size} viewBox="18 18 72 72" accessibilityElementsHidden importantForAccessibility="no">
      <Rect x={18} y={18} width={72} height={72} rx={22} fill="#0A3A33" />
      <Path
        fill="#FFFFFF"
        d="M54 26C41.8 26 34.5 34.9 34.5 46.5V65L29.5 72a1.2 1.2 0 0 0 1 1.900H77.500a1.2 1.2 0 0 0 1-1.900L73.5 65V46.500C73.5 34.9 66.2 26 54 26zM46.8 78.500h14.400a7.2 7.2 0 0 1-14.4 0z"
      />
      <Path d="M44.5 54l6.8 6.800L63.5 47.5" fill="none" stroke="#0B7462" strokeWidth={5.2} strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx={71.5} cy={31.5} r={11} fill="#0A3A33" />
      <Circle cx={71.5} cy={31.5} r={7.6} fill={hero.soon} />
    </Svg>
  );
}
