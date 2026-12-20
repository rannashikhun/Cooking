import { router as base } from 'expo-router';

/**
 * expo-router's router, with the app's page loader. push, navigate and replace
 * show the loader first, wait one frame so it is on screen, then open the page;
 * the loader hides once the new page has drawn (see components/RouteLoader).
 */
type Listener = (on: boolean) => void;
let listener: Listener | null = null;

export function setRouteLoaderListener(fn: Listener | null) {
  listener = fn;
}

function withLoader<A extends unknown[]>(fn: (...args: A) => void) {
  return (...args: A) => {
    if (!listener) {
      fn(...args);
      return;
    }
    listener(true);
    // Two frames: the loader paints before the new page starts building.
    requestAnimationFrame(() => requestAnimationFrame(() => fn(...args)));
  };
}

const wrapped = {
  push: withLoader(base.push.bind(base)),
  navigate: withLoader(base.navigate.bind(base)),
  replace: withLoader(base.replace.bind(base)),
};

export const router: typeof base = new Proxy(base, {
  get(target, prop, receiver) {
    if (prop in wrapped) return wrapped[prop as keyof typeof wrapped];
    return Reflect.get(target, prop, receiver);
  },
});
