import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';

/** Small app-wide UI state: the side menu and the bottom category strip. */
interface UiState {
  menuOpen: boolean;
  openMenu: () => void;
  closeMenu: () => void;
  /** Filter chosen in the bottom strip or the menu: 'সব', 'প্রিমিয়াম', 'বিনামূল্যে' or a category name. */
  filter: string;
  setFilter: (f: string) => void;
  /** Bumped when interest signals change, so the strip re-sorts. */
  interestVersion: number;
  bumpInterest: () => void;
  /** The recipes page hides the bottom menu while the person scrolls down. */
  tabBarHidden: boolean;
  setTabBarHidden: (v: boolean) => void;
  /** The floating bottom menu shrinks to icons while the person scrolls down. */
  tabBarCompact: boolean;
  setTabBarCompact: (v: boolean) => void;
}

const UiContext = createContext<UiState | null>(null);

export function UiProvider({ children }: { children: React.ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [filter, setFilter] = useState('সব');
  const [interestVersion, setInterestVersion] = useState(0);
  const [tabBarHidden, setTabBarHidden] = useState(false);
  const [tabBarCompact, setTabBarCompact] = useState(false);
  const openMenu = useCallback(() => setMenuOpen(true), []);
  const closeMenu = useCallback(() => setMenuOpen(false), []);
  const bumpInterest = useCallback(() => setInterestVersion((v) => v + 1), []);
  const value = useMemo(
    () => ({ menuOpen, openMenu, closeMenu, filter, setFilter, interestVersion, bumpInterest, tabBarHidden, setTabBarHidden, tabBarCompact, setTabBarCompact }),
    [menuOpen, openMenu, closeMenu, filter, interestVersion, bumpInterest, tabBarHidden, tabBarCompact]
  );
  return <UiContext.Provider value={value}>{children}</UiContext.Provider>;
}

export function useUi(): UiState {
  const ctx = useContext(UiContext);
  if (!ctx) throw new Error('useUi must be used inside UiProvider');
  return ctx;
}
