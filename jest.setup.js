/**
 * Native modules the tests never exercise but the imports drag in.
 *
 * `api/client.ts` reaches for AsyncStorage and SecureStore at module scope to read the bearer
 * token, so anything importing it — which is most of the app — needs them stubbed. AsyncStorage
 * ships an official mock; SecureStore is small enough to stand in for, and an in-memory map is
 * closer to the real behaviour than a jest.fn() that returns undefined.
 */
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

jest.mock('expo-secure-store', () => {
  const store = new Map();
  return {
    getItemAsync: jest.fn(async (k) => (store.has(k) ? store.get(k) : null)),
    setItemAsync: jest.fn(async (k, v) => void store.set(k, v)),
    deleteItemAsync: jest.fn(async (k) => void store.delete(k)),
  };
});
