/**
 * Theme type definitions for ApplyAlert.
 */

import type { Colors, fonts, radius, spacing, typography } from './tokens';

export interface AppTheme {
  colors: Colors;
  spacing: typeof spacing;
  radius: typeof radius;
  fonts: typeof fonts;
  typography: typeof typography;
  isDark: boolean;
}
