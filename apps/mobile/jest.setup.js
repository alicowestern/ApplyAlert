// Mock react-native-mmkv for Jest environment
jest.mock('react-native-mmkv', () => {
  return {
    createMMKV: jest.fn(() => {
      let store: Record<string, string> = {};
      return {
        set: jest.fn((key: string, value: string) => {
          store[key] = value;
        }),
        getString: jest.fn((key: string) => {
          return store[key] || undefined;
        }),
        remove: jest.fn((key: string) => {
          delete store[key];
        }),
        clearAll: jest.fn(() => {
          store = {};
        }),
      };
    }),
  };
});

// In-memory stand-in for the device's notification scheduler
jest.mock('react-native-notify-kit', () => {
  const scheduled = new Map();
  return {
    __esModule: true,
    TriggerType: { TIMESTAMP: 0 },
    AlarmType: { SET_AND_ALLOW_WHILE_IDLE: 1 },
    AndroidImportance: { HIGH: 4 },
    AuthorizationStatus: { DENIED: 0, AUTHORIZED: 1 },
    AndroidStyle: { BIGTEXT: 1 },
    EventType: { PRESS: 1, ACTION_PRESS: 2 },
    default: {
      createChannel: jest.fn(async () => 'channel'),
      deleteChannel: jest.fn(async () => undefined),
      createTriggerNotification: jest.fn(async (notification, trigger) => {
        scheduled.set(notification.id, { notification, trigger });
        return notification.id;
      }),
      getTriggerNotifications: jest.fn(async () => [...scheduled.values()]),
      cancelTriggerNotifications: jest.fn(async (ids) => ids.forEach((id) => scheduled.delete(id))),
      cancelDisplayedNotification: jest.fn(async () => undefined),
      displayNotification: jest.fn(async () => 'shown'),
      isBatteryOptimizationEnabled: jest.fn(async () => false),
      getPowerManagerInfo: jest.fn(async () => ({ activity: null })),
      requestPermission: jest.fn(async () => ({ authorizationStatus: 1 })),
      getNotificationSettings: jest.fn(async () => ({ authorizationStatus: 1 })),
      getInitialNotification: jest.fn(async () => null),
      openNotificationSettings: jest.fn(),
      onForegroundEvent: jest.fn(),
      onBackgroundEvent: jest.fn(),
    },
  };
});

// Mock react-native-keychain for Jest environment
jest.mock('react-native-keychain', () => {
  let password = null;
  return {
    setGenericPassword: jest.fn(async (_user, value) => {
      password = value;
    }),
    getGenericPassword: jest.fn(async () => (password ? { username: 'session', password } : false)),
    resetGenericPassword: jest.fn(async () => {
      password = null;
    }),
  };
});
