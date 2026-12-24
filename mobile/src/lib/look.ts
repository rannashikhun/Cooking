/**
 * The warm colours of the new website (Blogger theme v15), used by the home
 * page, the recipe lists and the page numbers so the app and the site look
 * like one family. Brand colours (green, accent) still come from the admin
 * software through useAppTheme().
 */
export const LOOK = {
  /** Page background behind cards (site --v-bg). */
  cream: '#FFF9F1',
  /** Site orange (--v-orange) and its soft tint. */
  orange: '#E8590C',
  orange2: '#F76707',
  orangeSoft: '#FFF0E3',
  /** Card border (--v-line). */
  line: '#F1E4D1',
  /** Text colours (--v-ink, --v-muted). */
  ink: '#2B2118',
  muted: '#7C6A55',
  /** Site green (--v-green) and its soft tint. */
  green: '#1B4D24',
  greenSoft: '#EAF4EA',
  /** Premium gold. */
  gold: '#B7791F',
  goldSoft: '#FFF6DF',
  goldLine: '#F1DDA4',
  /** Display font for headings (the site's Noto Serif Bengali, loaded at start-up). */
  display: 'NotoSerifBengali_700Bold',
} as const;

/** Soft shadow used by the cards. */
export const CARD_SHADOW = {
  shadowColor: '#7A5020',
  shadowOpacity: 0.08,
  shadowRadius: 12,
  shadowOffset: { width: 0, height: 4 },
  elevation: 3,
} as const;

/** Soft backgrounds for category circles, picked by position. */
export const SOFT_TINTS = ['#FFF0E3', '#EAF4EA', '#FFF6DF', '#E8F1FB', '#FBE8EF', '#F3EAF8', '#E6F6F4'];

/**
 * Page background: the site's cream while the admin software keeps its
 * default background, otherwise the colour chosen there.
 */
export function pageBg(background: string): string {
  return !background || background.toUpperCase() === '#FAFAF8' ? LOOK.cream : background;
}
