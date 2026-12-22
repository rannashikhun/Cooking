import React from 'react';
import { EdgeInsets, SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';

/**
 * A Modal on Android is its own window, so the app's safe-area numbers can be
 * wrong inside it and bottom buttons can end up under the phone's back/home
 * buttons. This measures the insets again inside the Modal and gives the
 * larger of the two, so content always clears the system bars.
 */
export function ModalInsets({ children }: { children: (insets: EdgeInsets) => React.ReactNode }) {
  const outer = useSafeAreaInsets();
  return (
    <SafeAreaProvider style={{ flex: 1, backgroundColor: 'transparent' }}>
      <Inner outer={outer}>{children}</Inner>
    </SafeAreaProvider>
  );
}

function Inner({ outer, children }: { outer: EdgeInsets; children: (insets: EdgeInsets) => React.ReactNode }) {
  const inner = useSafeAreaInsets();
  const merged = {
    top: Math.max(inner.top, outer.top),
    bottom: Math.max(inner.bottom, outer.bottom),
    left: Math.max(inner.left, outer.left),
    right: Math.max(inner.right, outer.right),
  };
  return <>{children(merged)}</>;
}
