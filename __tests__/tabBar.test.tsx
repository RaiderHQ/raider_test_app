import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import ReactTestRenderer, {
  ReactTestRenderer as Renderer,
} from 'react-test-renderer';
import { AppProvider } from '../src/context/AppContext';
import AppNavigator from '../src/navigation/AppNavigator';

test('every tab has a test ID and keeps its accessibility label', async () => {
  let renderer!: Renderer;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(
      <SafeAreaProvider
        initialMetrics={{
          frame: { x: 0, y: 0, width: 402, height: 874 },
          insets: { top: 0, left: 0, right: 0, bottom: 0 },
        }}
      >
        <AppProvider>
          <NavigationContainer>
            <AppNavigator />
          </NavigationContainer>
        </AppProvider>
      </SafeAreaProvider>,
    );
  });

  const tabs = renderer.root.findAll(
    node =>
      typeof node.type === 'string' &&
      /^tab-/.test(String(node.props.testID ?? '')),
  );
  expect(
    tabs.map(tab => [tab.props.testID, tab.props.accessibilityLabel]),
  ).toEqual([
    ['tab-shop', 'Shop, tab, 1 of 5'],
    ['tab-cart', 'Cart, tab, 2 of 5'],
    ['tab-drawing', 'Drawing, tab, 3 of 5'],
    ['tab-webview', 'WebView, tab, 4 of 5'],
    ['tab-menu', 'Menu, tab, 5 of 5'],
  ]);

  await ReactTestRenderer.act(async () => renderer.unmount());
});
