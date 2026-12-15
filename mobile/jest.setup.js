// Jest setup: react-native-safe-area-context's native provider can't deliver
// insets outside a device (the onInsets callback never fires), which starves
// useSafeAreaInsets and swallows children under the native view. Mock the
// hook with zero insets — tests assert layout logic, not device geometry.
jest.mock("react-native-safe-area-context", () => {
  const actual = jest.requireActual("react-native-safe-area-context");
  return {
    ...actual,
    SafeAreaProvider: ({ children }) => children,
    SafeAreaView: ({ children }) => children,
    useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
    useSafeAreaFrame: () => ({ x: 0, y: 0, width: 390, height: 844 }),
  };
});
