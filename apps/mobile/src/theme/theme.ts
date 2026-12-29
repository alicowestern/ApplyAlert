import { darkColors, fonts, lightColors, radius, spacing, typography } from './tokens';
import type { AppTheme } from './types';

const shared = { spacing, radius, fonts, typography };

export const lightTheme: AppTheme = { ...shared, colors: lightColors, isDark: false };
export const darkTheme: AppTheme = { ...shared, colors: darkColors, isDark: true };
