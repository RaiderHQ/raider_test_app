// Stands in for React Navigation, to test a screen alone.
export const navigation = {
  navigate: jest.fn(),
  goBack: jest.fn(),
  popTo: jest.fn(),
  reset: jest.fn(),
};
export const route: { params: Record<string, unknown> } = { params: {} };
export const useNavigation = () => navigation;
export const useRoute = () => route;
