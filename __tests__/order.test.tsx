import React from 'react';
import { Alert } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import AppNavigator from '../src/navigation/AppNavigator';
import {
  alerts,
  answerAlert,
  close,
  isShown,
  press,
  show,
  state,
  text,
  turn,
  type,
} from './support/screen';

beforeEach(async () => {
  jest.spyOn(Alert, 'alert').mockReset();
  await show(
    <NavigationContainer>
      <AppNavigator />
    </NavigationContainer>,
  );
});
afterEach(close);

async function logIn(user = 1) {
  await press(`test-user-${user}`);
  await press('login-button');
}

test('an order from the catalog to the confirmation', async () => {
  await press('sort-button');
  await press('sort-price_desc');
  await press('product-item-4');
  await press('plus-button');
  await press('add-to-cart-button');
  await press('back-to-catalog');
  await press('product-item-2');
  await press('add-to-cart-button');
  await press('back-to-catalog');
  expect(text('cart-count')).toBe('3');

  await press('cart-badge');
  await press('cart-minus-4');
  await press('cart-plus-2');
  expect(text('total-price')).toBe('$69.97');
  await press('proceed-to-checkout');
  await logIn();

  await press('to-payment-button');
  expect(text('zip-input-error')).toBe('Zip Code is required');
  for (const field of ['full-name', 'address1', 'city', 'state', 'zip']) {
    await type(`${field}-input`, `My ${field}`);
  }
  await type('country-input', 'Denmark');
  await press('to-payment-button');

  await turn('same-as-shipping-switch', false);
  await press('review-order-button');
  expect(text('billing-zip-input-error')).toBe('Required');
  await turn('same-as-shipping-switch', true);
  await type('card-holder-input', 'Ada');
  await type('card-number-input', '4111111111111234');
  await type('exp-date-input', '12/30');
  await type('cvv-input', '123');
  await press('review-order-button');

  expect(text('shipping-name')).toBe('My full-name');
  expect(text('card-number-masked')).toBe('**** **** **** 1234');
  expect(text('grand-total')).toBe('$69.97');
  await press('place-order-button');
  expect(text('order-id')).toMatch(/^Order #RDR-\d{5}$/);
  expect(state().cart).toEqual([]);
});

test('the locked account stays on the login screen', async () => {
  await press('tab-menu');
  await press('menu-login');
  await logIn(2);
  expect(alerts()[0][0]).toBe('Account Locked');
  expect(isShown('login-screen')).toBe(true);
});

test('a reset empties the cart everywhere', async () => {
  await press('product-item-1');
  await press('add-to-cart-button');
  await press('back-to-catalog');
  await press('tab-menu');
  await press('menu-reset');
  await answerAlert('Reset');
  await press('tab-cart');
  expect(isShown('cart-screen-empty')).toBe(true);
  expect(isShown('cart-count')).toBe(false);
});
