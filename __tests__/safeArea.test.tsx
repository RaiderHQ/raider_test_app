import React from 'react';
import { StyleSheet } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import ReactTestRenderer, {
  ReactTestInstance,
  ReactTestRenderer as Renderer,
} from 'react-test-renderer';
import { AppProvider, useApp } from '../src/context/AppContext';
import { products } from '../src/data/products';
import AppNavigator from '../src/navigation/AppNavigator';
import CartScreen from '../src/screens/CartScreen';
import DrawingScreen from '../src/screens/DrawingScreen';
import MenuScreen from '../src/screens/MenuScreen';
import ProductCatalogScreen from '../src/screens/ProductCatalogScreen';
import WebViewScreen from '../src/screens/WebViewScreen';

const TOP = 62;
const NOTCH = { top: TOP, left: 0, right: 0, bottom: 34 };
const NO_INSETS = { top: 0, left: 0, right: 0, bottom: 0 };

let renderer: Renderer;

async function render(element: React.ReactElement, insets = NOTCH) {
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(
      <SafeAreaProvider
        initialMetrics={{
          frame: { x: 0, y: 0, width: 402, height: 874 },
          insets,
        }}
      >
        <AppProvider>
          <NavigationContainer>{element}</NavigationContainer>
        </AppProvider>
      </SafeAreaProvider>,
    );
  });
}

afterEach(async () => {
  await ReactTestRenderer.act(async () => renderer.unmount());
});

function byTestID(testID: string) {
  return renderer.root.findAll(
    node => node.props.testID === testID && typeof node.type === 'string',
  )[0];
}

// Top padding of the closest ancestor (or the node itself) that sets one.
function paddingTopAround(node: ReactTestInstance | null) {
  for (let n = node; n; n = n.parent) {
    const padding = StyleSheet.flatten(n.props.style)?.paddingTop;
    if (padding !== undefined) {
      return padding;
    }
  }
  return undefined;
}

function headerTitle(title: string) {
  return renderer.root.findAll(
    node => node.props.children === title && (node.type as any) === 'Text',
  )[0];
}

function CartWithItem(props: { underStatusBar?: boolean }) {
  const { dispatch } = useApp();
  React.useEffect(() => {
    dispatch({
      type: 'ADD_TO_CART',
      product: products[0],
      quantity: 1,
      color: products[0].colors[0],
    });
  }, [dispatch]);
  return <CartScreen {...props} />;
}

describe.each([
  ['with a notch', NOTCH],
  ['without insets', NO_INSETS],
])('%s', (_name, insets) => {
  test('catalog header starts below the status bar', async () => {
    await render(<ProductCatalogScreen />, insets);
    expect(paddingTopAround(byTestID('catalog-title'))).toBe(16 + insets.top);
    expect(paddingTopAround(byTestID('sort-button'))).toBe(16 + insets.top);
  });

  test('menu header starts below the status bar', async () => {
    await render(<MenuScreen />, insets);
    expect(paddingTopAround(headerTitle('Menu'))).toBe(24 + insets.top);
  });

  test('drawing and web screens start below the status bar', async () => {
    await render(
      <>
        <DrawingScreen />
        <WebViewScreen />
      </>,
      insets,
    );
    expect(paddingTopAround(byTestID('drawing-screen'))).toBe(20 + insets.top);
    expect(paddingTopAround(byTestID('webview-screen'))).toBe(20 + insets.top);
  });

  test('cart header clears the status bar only without a navigation header', async () => {
    await render(<CartWithItem underStatusBar />, insets);
    expect(paddingTopAround(headerTitle('Cart'))).toBe(16 + insets.top);
    await ReactTestRenderer.act(async () => renderer.unmount());

    await render(<CartWithItem />, insets);
    expect(paddingTopAround(headerTitle('Cart'))).toBe(16);
  });
});

test('the cart opened from the catalog is the one under the status bar', async () => {
  await render(<AppNavigator />);
  await ReactTestRenderer.act(async () => {
    renderer.root
      .findAll(n => n.props.testID === 'cart-badge' && n.props.onPress)[0]
      .props.onPress();
  });
  const carts = renderer.root.findAllByType(CartScreen);
  expect(carts.map(cart => cart.props.underStatusBar)).toEqual([true]);
});

test('the cart tab leaves the status bar to its navigation header', async () => {
  await render(<AppNavigator />);
  await ReactTestRenderer.act(async () => {
    renderer.root
      .findAll(n => n.props.testID === 'tab-cart' && n.props.onPress)[0]
      .props.onPress({ defaultPrevented: false, preventDefault() {} });
  });
  const carts = renderer.root.findAllByType(CartScreen);
  expect(carts).toHaveLength(1);
  expect(carts[0].props.underStatusBar ?? false).toBe(false);
});

test.each([
  ['above the home indicator', NOTCH, 34],
  ['at its normal padding without insets', NO_INSETS, 20],
])('the sort sheet ends %s', async (_name, insets, expected) => {
  await render(<ProductCatalogScreen />, insets);
  await ReactTestRenderer.act(async () => {
    renderer.root
      .findAll(n => n.props.testID === 'sort-button' && n.props.onPress)[0]
      .props.onPress();
  });
  const sheet = byTestID('sort-modal');
  expect(StyleSheet.flatten(sheet.props.style).paddingBottom).toBe(expected);
});
