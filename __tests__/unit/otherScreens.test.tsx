import React from 'react';
import { Alert, Linking, StyleSheet } from 'react-native';
import AboutScreen from '../../src/screens/AboutScreen';
import DrawingScreen from '../../src/screens/DrawingScreen';
import MenuScreen from '../../src/screens/MenuScreen';
import WebViewScreen from '../../src/screens/WebViewScreen';
import { navigation } from '../support/navigation';
import {
  add,
  alerts,
  answerAlert,
  close,
  dispatch,
  find,
  isShown,
  press,
  show,
  state,
  testIDs,
  text,
  type,
} from '../support/screen';
import ReactTestRenderer from 'react-test-renderer';

jest.mock('@react-navigation/native', () => require('../support/navigation'));

let opened: jest.SpyInstance;
beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  opened = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
});
afterEach(close);

describe('drawing', () => {
  beforeEach(() => show(<DrawingScreen />));

  // What the phone sends to a view when a finger touches it.
  const touch = (x: number, y: number, time: number) => ({
    nativeEvent: { locationX: x, locationY: y },
    touchHistory: {
      touchBank: [{ touchActive: true, currentTimeStamp: time }],
      numberActiveTouches: 1,
      indexOfSingleActiveTouch: 0,
      mostRecentTimeStamp: time,
    },
  });
  const draw = (...points: [number, number][]) =>
    ReactTestRenderer.act(async () => {
      const canvas = find('drawing-canvas')!.props;
      expect(canvas.onStartShouldSetResponder(touch(0, 0, 0))).toBe(true);
      canvas.onResponderGrant(touch(...points[0], 0));
      points.slice(1).forEach(([x, y], i) => {
        canvas.onMoveShouldSetResponder(touch(x, y, i + 1));
        canvas.onResponderMove(touch(x, y, i + 1));
      });
      canvas.onResponderRelease(touch(0, 0, points.length));
    });
  const dots = () =>
    find('drawing-canvas')!.children.map(dot => {
      const { left, top, backgroundColor } = StyleSheet.flatten(
        (dot as any).props.style,
      );
      return [left, top, backgroundColor];
    });

  test('draws where the finger was', async () => {
    await draw([10, 20], [30, 40]);
    expect(dots()).toEqual([
      [7, 17, '#000000'],
      [27, 37, '#000000'],
    ]);
  });

  // A bug in the app: the stroke after choosing a color is empty, because its
  // points are cleared before React reads them. Make this a normal test with the fix.
  test.failing('draws in the chosen color', async () => {
    await press('color-picker-E2231A');
    await draw([10, 20]);
    expect(dots()).toEqual([[7, 17, '#E2231A']]);
  });

  test('saves a drawing, but not an empty one', async () => {
    await press('save-button');
    await draw([1, 1]);
    await press('save-button');
    await press('clear-button');
    expect(dots()).toEqual([]);
    await press('save-button');
    expect(alerts().map(([title]) => title)).toEqual([
      'Empty Canvas',
      'Saved',
      'Empty Canvas',
    ]);
  });
});

describe('web', () => {
  beforeEach(() => show(<WebViewScreen />));

  test('opens an address and remembers it, newest first', async () => {
    expect(text('no-history')).toBe('No URLs visited yet');
    await type('url-input', 'example.com');
    await press('go-button');
    await type('url-input', 'http://other.example');
    await press('go-button');
    expect(opened.mock.calls).toEqual([
      ['https://example.com'],
      ['http://other.example'],
    ]);
    expect(testIDs('history-item-').map(text)).toEqual([
      'http://other.example',
      'https://example.com',
    ]);
    await press('history-item-1');
    expect(opened).toHaveBeenLastCalledWith('https://example.com');
    expect(find('url-input')!.props.value).toBe('https://example.com');
  });

  test('does nothing without an address', async () => {
    await type('url-input', '  ');
    await press('go-button');
    expect(opened).not.toHaveBeenCalled();
  });
});

test('about links to both projects', async () => {
  await show(<AboutScreen />);
  expect(text('app-name')).toBe('Raider Test App');
  await press('github-link');
  await press('ruby-raider-link');
  expect(opened.mock.calls).toEqual([
    ['https://github.com/RaiderHQ/raider_test_app'],
    ['https://github.com/RaiderHQ/ruby_raider'],
  ]);
});

describe('menu', () => {
  beforeEach(() => show(<MenuScreen />));

  test('shows who is logged in, and logs out', async () => {
    expect(isShown('logged-in-user')).toBe(false);
    await dispatch({ type: 'LOGIN', email: 'bob@example.com' });
    expect(text('logged-in-user')).toBe('bob@example.com');
    await press('menu-logout');
    expect(state().isLoggedIn).toBe(false);
    expect(alerts()).toEqual([['Logged Out', 'You have been logged out.']]);
    expect(isShown('menu-login')).toBe(true);
  });

  test('resets the app only after a yes', async () => {
    await add(1);
    await dispatch({ type: 'LOGIN', email: 'bob@example.com' });
    await press('menu-reset');
    await answerAlert('Cancel');
    expect(state().cart).toHaveLength(1);
    await answerAlert('Reset');
    expect(state()).toEqual({ cart: [], isLoggedIn: false, currentUser: null });
  });

  test('opens tabs and screens of the shop', async () => {
    await press('menu-drawing');
    expect(navigation.navigate).toHaveBeenLastCalledWith('Drawing');
    await press('menu-about');
    expect(navigation.navigate).toHaveBeenLastCalledWith('Shop', {
      screen: 'About',
      pop: true,
    });
  });
});
