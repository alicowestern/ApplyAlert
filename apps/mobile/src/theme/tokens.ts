/**
 * Design tokens for ApplyAlert.
 *
 * All visual constants are defined here. No raw color/spacing values
 * should appear in component files.
 */

import { Platform } from 'react-native';

const ink = '#10231F';
const coral = '#FF9179';
const yellow = '#FFC23C';
const mint = '#7FE0C8';

/** Deadline card, timeline and processing screen: dark in both themes. */
const hero = {
  text: '#FFFFFF',
  muted: '#C4DAD4',
  tick: '#5E8980',
  tickMajor: '#DCE9E5',
  track: '#2B6A5E',
  button: 'rgba(255, 255, 255, 0.12)',
  urgent: coral,
  soon: yellow,
  later: mint,
  /** On yellow, coral and mint. */
  ink,
};

export const lightColors = {
  /** 500 and 600 carry `textInverse`; 50 carries 700. */
  primary: {
    50: '#DDF3ED',
    100: '#C5E8DF',
    300: '#7FBFB0',
    500: '#0B7462',
    600: '#0B7462',
    700: '#0B6657',
  },

  /**
   * How close a deadline is. `bg`/`text` are for tiles and badges, `label` for
   * text on a card, and the others for the details header.
   */
  deadline: {
    urgent: { bg: '#FFE6DF', text: '#A83218', label: '#A83218', header: '#FFDCD0', headerMuted: '#6B392C', tile: '#A83218', onTile: '#FFFFFF' },
    soon: { bg: '#FFF0CC', text: '#7D4B00', label: '#7D4B00', header: '#FFE7AE', headerMuted: '#5F4210', tile: '#7D4B00', onTile: '#FFFFFF' },
    later: { bg: '#DDF3ED', text: '#0B6657', label: '#0B6657', header: '#C9EBE1', headerMuted: '#2F5148', tile: '#0B6657', onTile: '#FFFFFF' },
    neutral: { bg: '#E3EBE8', text: '#3F5650', label: '#48605A', header: '#D9E5E1', headerMuted: '#3F5650', tile: '#48605A', onTile: '#FFFFFF' },
  },

  hero: { ...hero, bg: '#0A3A33' },
  highlight: '#FFD98A',
  /** Chosen chips. */
  selected: '#0A3A33',
  onSelected: '#FFFFFF',

  success: '#0B7462',
  error: '#A83218',
  errorSurface: '#FFE6DF',

  background: '#EDF3F1',
  /** A quiet box inside a card. */
  surface: '#F5F8F7',
  surfaceElevated: '#FFFFFF',
  border: '#E1EAE7',
  /** Unfinished progress. */
  track: '#C9D8D3',
  control: '#7B938C',

  textPrimary: ink,
  textSecondary: '#48605A',
  textTertiary: '#566E67',
  /** On primary 500 and 600. */
  textInverse: '#FFFFFF',
};

export type Colors = typeof lightColors;

const darkHeader = { header: '#0F4A40', headerMuted: '#C4DAD4', onTile: ink };

export const darkColors: Colors = {
  primary: {
    50: '#1A4740',
    100: '#25574E',
    300: '#4FA594',
    500: mint,
    600: mint,
    700: '#A5EBD9',
  },

  deadline: {
    urgent: { bg: coral, text: ink, label: coral, tile: coral, ...darkHeader },
    soon: { bg: yellow, text: ink, label: yellow, tile: yellow, ...darkHeader },
    later: { bg: mint, text: ink, label: mint, tile: mint, ...darkHeader },
    neutral: { bg: '#2A4A44', text: '#E3EDEA', label: '#A9C2BB', tile: '#C4DAD4', ...darkHeader, header: '#13302B' },
  },

  hero: { ...hero, bg: '#0F4A40' },
  highlight: yellow,
  selected: mint,
  onSelected: ink,

  success: mint,
  error: coral,
  errorSurface: '#43241D',

  background: '#061A17',
  surface: '#0C2521',
  surfaceElevated: '#13302B',
  border: '#28463F',
  track: '#2A4A44',
  control: '#7F9C94',

  textPrimary: '#F2F7F5',
  textSecondary: '#A9C2BB',
  textTertiary: '#90ABA3',
  textInverse: ink,
};

export const spacing = {
  /** 2px */
  xxs: 2,
  /** 4px */
  xs: 4,
  /** 8px */
  sm: 8,
  /** 12px */
  md: 12,
  /** 16px */
  lg: 16,
  /** 20px */
  xl: 20,
  /** 24px */
  xxl: 24,
  /** 32px */
  xxxl: 32,
} as const;

export const radius = {
  sm: 10,
  md: 16,
  lg: 24,
  xl: 32,
} as const;

/**
 * Each weight is its own font file (android/app/src/main/assets/fonts), so text
 * must never set `fontWeight` as well: Android would fall back to its own font.
 * iOS uses the system font until the files are added to its project.
 */
const font = (family: string, weight: '400' | '500' | '600' | '700' | '800') =>
  Platform.OS === 'android' ? { fontFamily: family } : { fontWeight: weight };

export const fonts = {
  regular: font('Figtree-Regular', '400'),
  medium: font('Figtree-Medium', '500'),
  semiBold: font('Figtree-SemiBold', '600'),
  bold: font('Figtree-Bold', '700'),
  heading: font('BricolageGrotesque-Bold', '700'),
  headingHeavy: font('BricolageGrotesque-ExtraBold', '800'),
};

export const typography = {
  display: { ...fonts.headingHeavy, fontSize: 40, lineHeight: 46, letterSpacing: -1 },
  heading1: { ...fonts.headingHeavy, fontSize: 32, lineHeight: 38, letterSpacing: -0.8 },
  heading2: { ...fonts.heading, fontSize: 24, lineHeight: 30, letterSpacing: -0.4 },
  heading3: { ...fonts.heading, fontSize: 20, lineHeight: 26, letterSpacing: -0.2 },
  subtitle: { ...fonts.bold, fontSize: 16, lineHeight: 21 },
  button: { ...fonts.bold, fontSize: 16, lineHeight: 22 },
  body: { ...fonts.regular, fontSize: 15, lineHeight: 21 },
  bodySmall: { ...fonts.regular, fontSize: 14, lineHeight: 19 },
  label: { ...fonts.semiBold, fontSize: 14, lineHeight: 19 },
  caption: { ...fonts.medium, fontSize: 12, lineHeight: 16 },
};
