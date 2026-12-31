import React from 'react';
import { Alert } from 'react-native';
import CheckoutCompleteScreen from '../../src/screens/CheckoutCompleteScreen';
import CheckoutInfoScreen from '../../src/screens/CheckoutInfoScreen';
import CheckoutPaymentScreen from '../../src/screens/CheckoutPaymentScreen';
import LoginScreen from '../../src/screens/LoginScreen';
import PlaceOrderScreen from '../../src/screens/PlaceOrderScreen';
import { navigation, route } from '../support/navigation';
import {
  add,
  alerts,
  close,
  isShown,
  press,
  show,
  state,
  testIDs,
  text,
  turn,
  type,
} from '../support/screen';

jest.mock('@react-navigation/native', () => require('../support/navigation'));

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
});
afterEach(close);

const shippingInfo = {
  fullName: 'Ada Lovelace',
  address1: '1 Main St',
  city: 'London',
  state: 'LN',
  zip: '12345',
  country: 'England',
};

describe('login', () => {
  beforeEach(() => show(<LoginScreen />));

  test('asks for both fields', async () => {
    await press('login-button');
    expect(text('username-error')).toBe('Username is required');
    expect(text('password-error')).toBe('Password is required');
    expect(state().isLoggedIn).toBe(false);
  });

  test.each([
    ['nobody@example.com', 'password123'],
    ['bob@example.com', 'wrong'],
  ])('refuses %s with %s', async (email, password) => {
    await type('username-input', email);
    await type('password-input', password);
    await press('login-button');
    expect(alerts()).toEqual([
      ['Login Failed', 'Invalid credentials. Please try again.'],
    ]);
    expect(state().isLoggedIn).toBe(false);
  });

  test('refuses the locked account', async () => {
    await press('test-user-2');
    await press('login-button');
    expect(alerts()[0][0]).toBe('Account Locked');
    expect(state().isLoggedIn).toBe(false);
  });

  test('goes to the catalog with an empty cart', async () => {
    await press('test-user-1');
    await press('login-button');
    expect(state().currentUser).toBe('bob@example.com');
    expect(navigation.popTo).toHaveBeenCalledWith('Catalog');
  });

  test('goes on to shipping with something in the cart', async () => {
    await add(1);
    await press('test-user-1');
    await press('login-button');
    expect(navigation.navigate).toHaveBeenCalledWith('CheckoutInfo');
  });
});

describe('shipping', () => {
  beforeEach(() => show(<CheckoutInfoScreen />));

  test('names every missing field, but not the optional one', async () => {
    await press('to-payment-button');
    expect(testIDs('').filter(id => id.endsWith('-error'))).toHaveLength(6);
    expect(isShown('address2-input-error')).toBe(false);
    expect(navigation.navigate).not.toHaveBeenCalled();
  });

  test('passes the address on to payment', async () => {
    await type('full-name-input', shippingInfo.fullName);
    await type('address1-input', shippingInfo.address1);
    await type('city-input', shippingInfo.city);
    await type('state-input', shippingInfo.state);
    await type('zip-input', shippingInfo.zip);
    await press('to-payment-button');
    expect(text('country-input-error')).toBe('Country is required');
    await type('country-input', shippingInfo.country);
    expect(isShown('country-input-error')).toBe(false);
    await press('to-payment-button');
    expect(navigation.navigate).toHaveBeenCalledWith('CheckoutPayment', {
      shippingInfo,
    });
  });
});

describe('payment', () => {
  beforeEach(async () => {
    route.params = { shippingInfo };
    await show(<CheckoutPaymentScreen />);
  });

  const fillCard = async () => {
    await type('card-holder-input', 'Ada');
    await type('card-number-input', '4111 1111 1111 1111');
    await type('exp-date-input', '12/30');
    await type('cvv-input', '123');
  };

  test('asks for the card, and for all of its digits', async () => {
    await press('review-order-button');
    expect(text('card-holder-input-error')).toBe('Required');
    await fillCard();
    expect(isShown('card-holder-input-error')).toBe(false);
    await type('card-number-input', '4111');
    await press('review-order-button');
    expect(text('card-number-input-error')).toBe(
      'Card number must be 16 digits',
    );
    expect(navigation.navigate).not.toHaveBeenCalled();
  });

  test('passes the card on to the review', async () => {
    await fillCard();
    await press('review-order-button');
    expect(navigation.navigate).toHaveBeenCalledWith('PlaceOrder', {
      shippingInfo,
      paymentInfo: {
        cardHolder: 'Ada',
        cardNumber: '4111 1111 1111 1111',
        expDate: '12/30',
        cvv: '123',
      },
      sameAsShipping: true,
    });
  });

  test('asks for another billing address only when it is different', async () => {
    await fillCard();
    expect(isShown('billing-address-section')).toBe(false);
    await turn('same-as-shipping-switch', false);
    await press('review-order-button');
    expect(testIDs('billing-').filter(id => id.endsWith('-error'))).toEqual([
      'billing-name-input-error',
      'billing-address-input-error',
      'billing-city-input-error',
      'billing-zip-input-error',
    ]);
    for (const field of ['name', 'address', 'city', 'zip']) {
      await type(`billing-${field}-input`, 'x');
    }
    await press('review-order-button');
    expect(navigation.navigate.mock.lastCall[1].sameAsShipping).toBe(false);
  });
});

describe('review', () => {
  beforeEach(async () => {
    route.params = {
      shippingInfo,
      paymentInfo: {
        cardHolder: 'Ada',
        cardNumber: '4111111111111234',
        expDate: '12/30',
      },
    };
    await show(<PlaceOrderScreen />);
    await add(1, 2);
    await add(2);
  });

  test('shows the order, the address and only the end of the card', () => {
    expect(testIDs('order-item-')).toEqual([
      'order-item-1',
      'order-item-2',
      'order-item-count',
    ]);
    expect(text('order-item-count')).toBe('Items (3)');
    expect(text('grand-total')).toBe('$69.97');
    expect(text('shipping-city')).toBe('London, LN 12345');
    expect(text('card-number-masked')).toBe('**** **** **** 1234');
    expect(text('card-expiry')).toBe('Exp: 12/30');
  });

  test('placing the order empties the cart', async () => {
    await press('place-order-button');
    expect(state().cart).toEqual([]);
    expect(navigation.navigate).toHaveBeenCalledWith('CheckoutComplete');
  });
});

test('the last screen gives an order number and starts over', async () => {
  await show(<CheckoutCompleteScreen />);
  expect(text('order-id')).toMatch(/^Order #RDR-\d{5}$/);
  await press('continue-shopping-button');
  expect(navigation.reset).toHaveBeenCalledWith({
    index: 0,
    routes: [{ name: 'Catalog' }],
  });
});
