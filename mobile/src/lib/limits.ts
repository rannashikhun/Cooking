/**
 * Limits the admin can change in Firestore appConfig/main (guestFreeLimit,
 * adUnlocksPerDay) without a new app release. ThemeProvider copies the current
 * values here so code outside React (ad unlock, counters) reads the same numbers.
 * Screens should read them from useAppTheme().theme so they redraw on change.
 */
export const DEFAULT_GUEST_FREE_LIMIT = 10;
export const DEFAULT_AD_UNLOCKS_PER_DAY = 3;

let guestFreeLimit = DEFAULT_GUEST_FREE_LIMIT;
let adUnlocksPerDay = DEFAULT_AD_UNLOCKS_PER_DAY;

export function setLimits(l: { guestFreeLimit: number; adUnlocksPerDay: number }) {
  guestFreeLimit = l.guestFreeLimit;
  adUnlocksPerDay = l.adUnlocksPerDay;
}

export const getGuestFreeLimit = () => guestFreeLimit;
export const getAdUnlocksPerDay = () => adUnlocksPerDay;
