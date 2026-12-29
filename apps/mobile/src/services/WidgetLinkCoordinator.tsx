import { useEffect } from 'react';
import { Linking } from 'react-native';
import { useNavigation } from '@react-navigation/native';

/** The link that started the app must work once, not again after signing out and in. */
let initialHandled = false;

/** Opens what was tapped on a home screen widget. */
export function WidgetLinkCoordinator() {
  const navigation = useNavigation<any>();

  useEffect(() => {
    const open = (url: string | null | undefined) => {
      if (url === 'applyalert://home') navigation.navigate('Home', { screen: 'HomeMain' });
      // A new number each time, so a second tap opens the camera again
      if (url === 'applyalert://scan') navigation.navigate('AddOpportunity', { screen: 'AddMain', params: { scan: Date.now() } });
      const id = /^applyalert:\/\/opportunity\/([\w-]+)$/.exec(url ?? '')?.[1];
      if (id) navigation.navigate('Home', { screen: 'OpportunityDetail', params: { id }, initial: false });
    };

    if (!initialHandled) {
      initialHandled = true;
      Linking.getInitialURL().then(open, () => undefined);
    }
    const subscription = Linking.addEventListener('url', ({ url }) => open(url));
    return () => subscription.remove();
  }, [navigation]);

  return null;
}
