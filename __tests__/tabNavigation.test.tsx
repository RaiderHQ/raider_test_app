import React from 'react';
import {
  createNavigationContainerRef,
  NavigationContainerRefWithCurrent,
  ParamListBase,
  NavigationContainer,
} from '@react-navigation/native';
import { ScreenStackHeaderConfig } from 'react-native-screens';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import ReactTestRenderer, {
  ReactTestRenderer as Renderer,
} from 'react-test-renderer';
import { AppProvider } from '../src/context/AppContext';
import AppNavigator from '../src/navigation/AppNavigator';

let renderer: Renderer;
let navigationRef: NavigationContainerRefWithCurrent<ParamListBase>;

beforeEach(async () => {
  navigationRef = createNavigationContainerRef<ParamListBase>();
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(
      <SafeAreaProvider
        initialMetrics={{
          frame: { x: 0, y: 0, width: 402, height: 874 },
          insets: { top: 0, left: 0, right: 0, bottom: 0 },
        }}
      >
        <AppProvider>
          <NavigationContainer ref={navigationRef}>
            <AppNavigator />
          </NavigationContainer>
        </AppProvider>
      </SafeAreaProvider>,
    );
  });
});

afterEach(async () => {
  await ReactTestRenderer.act(async () => renderer.unmount());
});

// Presses the last match: the topmost screen comes last in the tree.
async function press(testID: string) {
  const targets = renderer.root.findAll(
    node => node.props.testID === testID && node.props.onPress,
  );
  expect(targets.length).toBeGreaterThan(0);
  await ReactTestRenderer.act(async () => {
    targets[targets.length - 1].props.onPress({
      defaultPrevented: false,
      preventDefault() {},
    });
  });
}

function currentScreen() {
  return navigationRef.getCurrentRoute()?.name;
}

function shopScreens() {
  const shop = navigationRef.getRootState().routes[0];
  return shop.state?.routes.map(route => route.name);
}

function isRendered(testID: string) {
  return renderer.root.findAll(node => node.props.testID === testID).length > 0;
}

async function addBackpackToCart() {
  await press('product-item-1');
  await press('add-to-cart-button');
  await press('back-to-catalog');
}

async function logIn() {
  await press('test-user-1');
  await press('login-button');
}

describe('cart tab', () => {
  test('Go Shopping opens the catalog', async () => {
    await press('tab-cart');
    await press('go-shopping-button');
    expect(currentScreen()).toBe('Catalog');
    expect(shopScreens()).toEqual(['Catalog']);
  });

  test('Go Shopping returns to the catalog from an open product', async () => {
    await press('product-item-1');
    await press('tab-cart');
    await press('go-shopping-button');
    expect(currentScreen()).toBe('Catalog');
    expect(shopScreens()).toEqual(['Catalog']);
  });

  test('Proceed to Checkout asks for login, then for shipping', async () => {
    await addBackpackToCart();
    await press('tab-cart');
    await press('proceed-to-checkout');
    expect(currentScreen()).toBe('Login');
    expect(isRendered('login-screen')).toBe(true);

    await logIn();
    expect(currentScreen()).toBe('CheckoutInfo');

    await press('tab-cart');
    await press('proceed-to-checkout');
    expect(currentScreen()).toBe('CheckoutInfo');
    expect(isRendered('checkout-info-screen')).toBe(true);
  });
});

describe('cart opened from the catalog', () => {
  test('Go Shopping opens the catalog', async () => {
    await press('cart-badge');
    await press('go-shopping-button');
    expect(currentScreen()).toBe('Catalog');
    expect(shopScreens()).toEqual(['Catalog', 'Cart', 'Catalog']);
  });

  test('Proceed to Checkout keeps the cart behind the next screens', async () => {
    await addBackpackToCart();
    await press('cart-badge');
    await press('proceed-to-checkout');
    expect(shopScreens()).toEqual(['Catalog', 'Cart', 'Login']);

    await logIn();
    expect(shopScreens()).toEqual(['Catalog', 'Cart', 'Login', 'CheckoutInfo']);
  });
});

describe('menu', () => {
  test.each([
    ['menu-catalog', 'Catalog', 'product-catalog-screen'],
    ['menu-about', 'About', 'about-screen'],
    ['menu-login', 'Login', 'login-screen'],
    ['menu-webview', 'WebView', 'webview-screen'],
    ['menu-drawing', 'Drawing', 'drawing-screen'],
  ])('%s opens %s', async (item, screen, screenTestID) => {
    await press('tab-menu');
    await press(item);
    expect(currentScreen()).toBe(screen);
    expect(isRendered(screenTestID)).toBe(true);
  });

  test('Catalog returns to the catalog from an open product', async () => {
    await press('product-item-1');
    await press('tab-menu');
    await press('menu-catalog');
    expect(shopScreens()).toEqual(['Catalog']);
  });

  test('About can be opened again after going back', async () => {
    for (let i = 0; i < 2; i++) {
      await press('tab-menu');
      await press('menu-about');
      expect(shopScreens()).toEqual(['Catalog', 'About']);
      await ReactTestRenderer.act(async () => navigationRef.goBack());
      expect(currentScreen()).toBe('Catalog');
    }
  });
});

async function type(testID: string, text: string) {
  const input = renderer.root.findAll(
    node => node.props.testID === testID && node.props.onChangeText,
  );
  await ReactTestRenderer.act(async () => {
    input[input.length - 1].props.onChangeText(text);
  });
}

function valueOf(testID: string) {
  const input = renderer.root.findAll(
    node => node.props.testID === testID && node.props.onChangeText,
  );
  return input[input.length - 1].props.value;
}

async function placeOrder() {
  for (const field of ['full-name', 'address1', 'city', 'state', 'zip']) {
    await type(`${field}-input`, 'Old order');
  }
  await type('country-input', 'Old order');
  await press('to-payment-button');
  await type('card-holder-input', 'Test User');
  await type('card-number-input', '4111111111111111');
  await type('exp-date-input', '12/30');
  await type('cvv-input', '123');
  await press('review-order-button');
  await press('place-order-button');
  expect(currentScreen()).toBe('CheckoutComplete');
}

describe('login', () => {
  test('with an empty cart returns to the catalog', async () => {
    await press('tab-menu');
    await press('menu-login');
    await logIn();
    expect(shopScreens()).toEqual(['Catalog']);
  });

  test('from the menu with items in the cart leads to shipping', async () => {
    await addBackpackToCart();
    await press('tab-menu');
    await press('menu-login');
    await logIn();
    expect(currentScreen()).toBe('CheckoutInfo');
  });
});

describe('after an order', () => {
  test('Continue Shopping opens a catalog with nothing behind it', async () => {
    await addBackpackToCart();
    await press('cart-badge');
    await press('proceed-to-checkout');
    await logIn();
    await placeOrder();
    await press('continue-shopping-button');
    expect(currentScreen()).toBe('Catalog');
    expect(isRendered('product-catalog-screen')).toBe(true);
    expect(shopScreens()).toEqual(['Catalog']);
  });

  test.each(['tab-cart', 'cart-badge'])(
    'a second order through %s starts with an empty shipping form',
    async cart => {
      await addBackpackToCart();
      await press(cart);
      await press('proceed-to-checkout');
      await logIn();
      await placeOrder();
      await press('continue-shopping-button');

      await addBackpackToCart();
      await press(cart);
      await press('proceed-to-checkout');
      expect(currentScreen()).toBe('CheckoutInfo');
      expect(valueOf('full-name-input')).toBe('');
    },
  );
});

test('About shows its navigation header', async () => {
  await press('tab-menu');
  await press('menu-about');
  const headers = renderer.root
    .findAllByType(ScreenStackHeaderConfig)
    .filter(header => header.props.title === 'About');
  expect(headers).toHaveLength(1);
  expect(headers[0].props.hidden).toBe(false);
});
