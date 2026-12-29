import { createMMKV } from 'react-native-mmkv';
import { create } from 'zustand';

const KEY = 'pending-import';
const storage = createMMKV({ id: 'applyalert-imports' });

/** The import the user left running in the background. Kept when the app closes. */
export const usePendingImportStore = create<{ importId: string | null }>(() => ({
  importId: storage.getString(KEY) ?? null,
}));

export function setPendingImport(importId: string | null): void {
  if (importId) storage.set(KEY, importId);
  else storage.remove(KEY);
  usePendingImportStore.setState({ importId });
}
