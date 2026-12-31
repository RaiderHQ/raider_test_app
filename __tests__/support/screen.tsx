import React from 'react';
import { Alert, AlertButton } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import ReactTestRenderer, {
  ReactTestInstance,
  ReactTestRenderer as Renderer,
} from 'react-test-renderer';
import { AppProvider, useApp } from '../../src/context/AppContext';
import { products } from '../../src/data/products';

const { act } = ReactTestRenderer;

let renderer: Renderer;
let app: ReturnType<typeof useApp>;

function Watch({ children }: { children: React.ReactNode }) {
  app = useApp();
  return children;
}

// Shows one element inside the shop's state, like the app does.
export async function show(element: React.ReactElement) {
  await act(async () => {
    renderer = ReactTestRenderer.create(
      <SafeAreaProvider
        initialMetrics={{
          frame: { x: 0, y: 0, width: 402, height: 874 },
          insets: { top: 0, left: 0, right: 0, bottom: 0 },
        }}
      >
        <AppProvider>
          <Watch>{element}</Watch>
        </AppProvider>
      </SafeAreaProvider>,
    );
  });
}

export async function close() {
  await act(async () => renderer.unmount());
}

export const state = () => app.state;

export async function dispatch(
  ...actions: Parameters<typeof app.dispatch>[0][]
) {
  await act(async () => actions.forEach(action => app.dispatch(action)));
}

export const add = (id: number, quantity = 1) => {
  const product = products.find(each => each.id === id)!;
  return dispatch({
    type: 'ADD_TO_CART',
    product,
    quantity,
    color: product.colors[0],
  });
};

// The topmost screen comes last in the tree.
function last(testID: string, handler?: string) {
  const found = renderer.root.findAll(
    node =>
      node.props.testID === testID &&
      (handler ? node.props[handler] : typeof node.type === 'string'),
  );
  return found[found.length - 1] as ReactTestInstance | undefined;
}

async function fire(testID: string, handler: string, value: unknown) {
  const node = last(testID, handler);
  if (!node) {
    throw new Error(`Nothing with the test ID ${testID} has ${handler}`);
  }
  await act(async () => node.props[handler](value));
}

export const press = (testID: string) =>
  fire(testID, 'onPress', { defaultPrevented: false, preventDefault() {} });
export const type = (testID: string, value: string) =>
  fire(testID, 'onChangeText', value);
export const turn = (testID: string, on: boolean) =>
  fire(testID, 'onValueChange', on);

export const find = (testID: string) => last(testID);
export const isShown = (testID: string) => last(testID) !== undefined;

export function text(testID: string) {
  const read = (node: ReactTestInstance | string): string =>
    typeof node === 'string' ? node : node.children.map(read).join('');
  const node = last(testID);
  return node && read(node);
}

// Every test ID on the screen that starts like this, in order.
export const testIDs = (start: string) =>
  renderer.root
    .findAll(
      node =>
        typeof node.type === 'string' && node.props.testID?.startsWith(start),
    )
    .map(node => node.props.testID as string);

// The messages the app showed: title and text.
export const alerts = () =>
  (Alert.alert as jest.Mock).mock.calls.map(([title, message]) => [
    title,
    message,
  ]);

export async function answerAlert(answer: string) {
  const [, , buttons] = (Alert.alert as jest.Mock).mock.lastCall as [
    string,
    string,
    AlertButton[],
  ];
  await act(async () =>
    buttons.find(button => button.text === answer)?.onPress?.(),
  );
}
