type ShopScreen = 'Catalog' | 'About' | 'Login' | 'CheckoutInfo';

// Opens a screen of the Shop tab's stack from another tab. React Navigation
// only finds screens of the current navigator and its parents by name, so the
// tab has to be named too. `pop` returns to the screen if it is already open.
export function openShopScreen(
  navigation: { navigate: (name: string, params: object) => void },
  screen: ShopScreen,
) {
  navigation.navigate('Shop', { screen, pop: true });
}
