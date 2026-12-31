import { Platform } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import appConfig from '../../../app.json';
import { isNewerVersion } from '../../domain/version';

const RELEASES = 'https://github.com/alicowestern/ApplyAlert/releases/latest';
export const DOWNLOAD_URL = `${RELEASES}/download/ApplyAlert.apk`;

/** GitHub redirects "latest" to the tag's page. Its API would limit phones that share an internet address. */
async function latestVersion(): Promise<string | null> {
  const response = await fetch(RELEASES, { method: 'HEAD' });
  return /\/releases\/tag\/([^/?#]+)/.exec(response.url)?.[1] ?? null;
}

/**
 * True when GitHub has a newer test version than this app.
 * Only test versions ("-beta") check: Google Play updates its own apps and forbids this.
 */
export function useAppUpdate(current: string = appConfig.version): boolean {
  const { data } = useQuery({
    queryKey: ['latest-version'],
    queryFn: latestVersion,
    enabled: Platform.OS === 'android' && current.includes('-beta.'),
    staleTime: 6 * 60 * 60 * 1000,
    retry: false,
  });
  return !!data && isNewerVersion(data, current);
}
