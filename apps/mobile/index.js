/**
 * @format
 */

import { AppRegistry } from 'react-native';
import { App } from './src/app/App';
import { name as appName } from './app.json';
import { registerNotificationHandlers } from './src/services/notifications/NotificationScheduler';

registerNotificationHandlers();
AppRegistry.registerComponent(appName, () => App);
