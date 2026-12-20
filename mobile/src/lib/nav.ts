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

// Look the method up at call time: expo-router's router only works once the
// first render has finished, so a copy taken when this file loads always throws.
const wrapped = {
  push: withLoader((...a: Parameters<typeof base.push>) => base.push(...a)),
  navigate: withLoader((...a: Parameters<typeof base.navigate>) => base.navigate(...a)),
  replace: withLoader((...a: Parameters<typeof base.replace>) => base.replace(...a)),
};

export const router: typeof base = new Proxy(base, {
  get(target, prop, receiver) {
    if (prop in wrapped) return wrapped[prop as keyof typeof wrapped];
    return Reflect.get(target, prop, receiver);
  },
});
