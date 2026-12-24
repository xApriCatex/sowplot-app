/* global jest -- used inside tests only */
// Expo Router as the screens meet it, for tests that draw real screens: what they push is recorded, and a page wrapped in
// <Page on={...}> gains and loses focus as on the phone (an effect given to useFocusEffect runs while the page is showing
// and is undone when it is left). Plain JavaScript, loaded by jest.
const React = require('react');

const Focus = React.createContext({ on: true, params: {} });

const router = { push: jest.fn(), replace: jest.fn(), back: jest.fn(), navigate: jest.fn(), dismissTo: jest.fn() };

/** @param {{ on: boolean, params?: Record<string, string>, children?: any }} props */
function Page({ on, params, children }) {
  const value = React.useMemo(() => ({ on, params: params ?? {} }), [on, params]);
  return React.createElement(Focus.Provider, { value }, children);
}

function useFocusEffect(run) {
  const { on } = React.useContext(Focus);
  React.useEffect(() => (on ? run() : undefined), [on, run]);
}

module.exports = {
  router,
  Page,
  useFocusEffect,
  useLocalSearchParams: () => React.useContext(Focus).params,
  Stack: Object.assign(() => null, { Screen: () => null }),
  ThemeProvider: ({ children }) => children,
  DarkTheme: { colors: {} },
  DefaultTheme: { colors: {} },
  Redirect: () => null,
  /** Every call so far, in order: [['replace', '/'], ['push', {...}]]. */
  went: () => Object.entries(router).flatMap(([name, f]) => f.mock.calls.map((c, i) => [f.mock.invocationCallOrder[i], name, c[0]]))
    .sort((a, b) => a[0] - b[0]).map(([, name, to]) => [name, to]),
  resetRouter: () => Object.values(router).forEach(f => f.mockClear()),
};
