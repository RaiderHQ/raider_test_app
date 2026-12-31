import React from 'react';
import { Alert } from 'react-native';
import { products } from '../../src/data/products';
import CartScreen from '../../src/screens/CartScreen';
import ProductCatalogScreen from '../../src/screens/ProductCatalogScreen';
import ProductDetailScreen from '../../src/screens/ProductDetailScreen';
import { navigation, route } from '../support/navigation';
import {
  add,
  alerts,
  close,
  dispatch,
  isShown,
  press,
  show,
  state,
  testIDs,
  text,
} from '../support/screen';

jest.mock('@react-navigation/native', () => require('../support/navigation'));

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
});
afterEach(close);

describe('catalog', () => {
  beforeEach(() => show(<ProductCatalogScreen />));

  const ids = () =>
    testIDs('product-item-').map(id => Number(id.split('-').pop()));
  const sorted = (by: (a: any, b: any) => number) =>
    [...products].sort(by).map(({ id }) => id);

  test.each([
    ['sort-name_asc', (a: any, b: any) => a.name.localeCompare(b.name)],
    ['sort-name_desc', (a: any, b: any) => b.name.localeCompare(a.name)],
    ['sort-price_asc', (a: any, b: any) => a.price - b.price],
    ['sort-price_desc', (a: any, b: any) => b.price - a.price],
  ])('%s orders the products', async (option, by) => {
    await press('sort-button');
    await press(option);
    expect(ids()).toEqual(sorted(by));
    expect(isShown('sort-modal')).toBe(false);
  });

  test('cancelling the sort sheet keeps the order', async () => {
    const before = ids();
    await press('sort-button');
    expect(isShown('sort-modal')).toBe(true);
    await press('sort-cancel');
    expect(isShown('sort-modal')).toBe(false);
    expect(ids()).toEqual(before);
  });

  test('shows price and rating, and opens the product', async () => {
    expect(text('product-price-1')).toBe('$29.99');
    expect(text('product-rating-1')).toBe('★★★★☆');
    await press('product-item-1');
    expect(navigation.navigate).toHaveBeenCalledWith('ProductDetail', {
      productId: 1,
    });
  });

  test('the badge counts what is in the cart, and opens it', async () => {
    expect(isShown('cart-count')).toBe(false);
    await add(1, 2);
    await add(2);
    expect(text('cart-count')).toBe('3');
    await press('cart-badge');
    expect(navigation.navigate).toHaveBeenCalledWith('Cart');
  });
});

describe('product', () => {
  const product = products[0];

  beforeEach(async () => {
    route.params = { productId: product.id };
    await show(<ProductDetailScreen />);
  });

  test('shows the product', () => {
    expect(text('product-name')).toBe(product.name);
    expect(text('product-price')).toBe('$29.99');
    expect(text('product-rating')).toBe('★★★★☆');
    expect(text('product-description')).toBe(product.description);
  });

  test('the quantity never goes below one', async () => {
    await press('minus-button');
    expect(text('quantity-value')).toBe('1');
    await press('plus-button');
    await press('plus-button');
    await press('minus-button');
    expect(text('quantity-value')).toBe('2');
  });

  test('adds the chosen color and quantity to the cart', async () => {
    const color = product.colors[product.colors.length - 1];
    await press(`color-${color.replace('#', '')}`);
    await press('plus-button');
    await press('add-to-cart-button');
    expect(state().cart).toEqual([{ product, quantity: 2, color }]);
    expect(alerts()).toEqual([
      ['Added to Cart', `${product.name} x2 added to cart`],
    ]);
  });

  test('goes back to the catalog', async () => {
    await press('back-to-catalog');
    expect(navigation.goBack).toHaveBeenCalled();
  });
});

describe('cart', () => {
  test('is empty at first', async () => {
    await show(<CartScreen inShopStack />);
    expect(text('no-items-title')).toBe('No Items');
    await press('go-shopping-button');
    expect(navigation.navigate).toHaveBeenCalledWith('Catalog');
  });

  test('opens screens of the shop from its own tab', async () => {
    await show(<CartScreen />);
    await press('go-shopping-button');
    expect(navigation.navigate).toHaveBeenCalledWith('Shop', {
      screen: 'Catalog',
      pop: true,
    });
  });

  test('changes quantities and adds up the total', async () => {
    await show(<CartScreen inShopStack />);
    await add(1);
    expect(text('items-count')).toBe('1 item');
    await press('cart-plus-1');
    await add(2);
    expect(text('cart-qty-1')).toBe('2');
    expect(text('items-count')).toBe('3 items');
    expect(text('total-price')).toBe('$69.97');
    await press('cart-minus-1');
    expect(text('cart-qty-1')).toBe('1');
    await press('cart-minus-1');
    expect(isShown('cart-item-1')).toBe(false);
    await press('remove-item-2');
    expect(isShown('cart-screen-empty')).toBe(true);
  });

  test('checkout needs a login', async () => {
    await show(<CartScreen inShopStack />);
    await add(1);
    await press('proceed-to-checkout');
    expect(navigation.navigate).toHaveBeenLastCalledWith('Login');
    await dispatch({ type: 'LOGIN', email: 'bob@example.com' });
    await press('proceed-to-checkout');
    expect(navigation.navigate).toHaveBeenLastCalledWith('CheckoutInfo');
  });
});
