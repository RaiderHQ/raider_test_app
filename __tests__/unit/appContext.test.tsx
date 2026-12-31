import React from 'react';
import { products } from '../../src/data/products';
import { add, close, dispatch, show, state } from '../support/screen';

beforeEach(() => show(<></>));
afterEach(close);

const quantities = () =>
  state().cart.map(({ product, quantity }) => [product.id, quantity]);

test('starts logged out with an empty cart', () => {
  expect(state()).toEqual({ cart: [], isLoggedIn: false, currentUser: null });
});

test('adding a product twice adds up its quantity', async () => {
  await add(1, 2);
  await add(2);
  await add(1);
  expect(quantities()).toEqual([
    [1, 3],
    [2, 1],
  ]);
});

test('a quantity can be set, for that product only', async () => {
  await add(1);
  await add(2);
  await dispatch({ type: 'UPDATE_QUANTITY', productId: 2, quantity: 5 });
  expect(quantities()).toEqual([
    [1, 1],
    [2, 5],
  ]);
});

test('products can be removed one by one or all together', async () => {
  await add(1);
  await add(2);
  await add(3);
  await dispatch({ type: 'REMOVE_FROM_CART', productId: 2 });
  expect(quantities()).toEqual([
    [1, 1],
    [3, 1],
  ]);
  await dispatch({ type: 'CLEAR_CART' });
  expect(quantities()).toEqual([]);
});

test('logging in and out keeps the cart', async () => {
  await add(1);
  await dispatch({ type: 'LOGIN', email: 'bob@example.com' });
  expect(state()).toMatchObject({
    isLoggedIn: true,
    currentUser: 'bob@example.com',
  });
  await dispatch({ type: 'LOGOUT' });
  expect(state()).toMatchObject({ isLoggedIn: false, currentUser: null });
  expect(quantities()).toEqual([[1, 1]]);
});

test('an unknown action changes nothing', async () => {
  const before = state();
  await dispatch({ type: 'NOTHING' } as never);
  expect(state()).toBe(before);
});

test('every product has its own id, a price and a color to choose', () => {
  expect(new Set(products.map(({ id }) => id)).size).toBe(products.length);
  for (const { price, rating, colors } of products) {
    expect(price).toBeGreaterThan(0);
    expect(rating).toBeLessThanOrEqual(5);
    expect(colors.length).toBeGreaterThan(0);
  }
});
