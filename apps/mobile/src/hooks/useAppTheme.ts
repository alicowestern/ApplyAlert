import { useColorScheme } from 'react-native';
import { darkTheme, lightTheme } from '../theme/theme';
import type { AppTheme } from '../theme/types';

/** The app's colours, fonts and sizes, following the phone's light or dark mode. */
export function useAppTheme(): AppTheme {
  return useColorScheme() === 'dark' ? darkTheme : lightTheme;
}
