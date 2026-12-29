import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

interface IconProps {
  focused: boolean;
  color: string;
}

const line = { fill: 'none', strokeWidth: 1.9, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

export function HomeIcon({ focused, color }: IconProps) {
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24">
      <Path
        {...line}
        stroke={focused ? undefined : color}
        fill={focused ? color : 'none'}
        d="M12 3l9 7.500V20a1.5 1.5 0 0 1-1.5 1.500H15v-6.500H9v6.500H4.500A1.5 1.5 0 0 1 3 20v-9.500z"
      />
    </Svg>
  );
}

export function AddIcon({ color }: IconProps) {
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24">
      <Rect {...line} stroke={color} x={3} y={3} width={18} height={18} rx={6} />
      <Path {...line} stroke={color} d="M12 8v8M8 12h8" />
    </Svg>
  );
}

export function ApplicationsIcon({ color }: IconProps) {
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24">
      <Path {...line} stroke={color} d="M3 13l3-8h12l3 8v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM3 13h5l1.5 3h5l1.5-3h5" />
    </Svg>
  );
}

export function SettingsIcon({ color }: IconProps) {
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24">
      <Path {...line} stroke={color} d="M3 7h9M18 7h3M3 17h3M12 17h9" />
      <Circle {...line} stroke={color} cx={15} cy={7} r={3} />
      <Circle {...line} stroke={color} cx={9} cy={17} r={3} />
    </Svg>
  );
}
