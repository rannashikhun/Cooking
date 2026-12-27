# Home notices with designs, pictures, buttons and links (for the main app)

From 2026-12-27 the admin apps' "হোমের নোটিস" page writes richer notices into the same place as before:
`appConfig/main` → `notices` (a list of at most 5). Old fields stay as they were, so today's app builds keep
showing every notice as the plain card they draw now. To show the new designs the main app needs the three
small changes below. No database rules change is needed: the rules check only that `notices` is a list of
at most 5 and do not look inside a notice.

## Fields of one notice

| Field | Type | Since | What it is |
|---|---|---|---|
| `id` | string ≤ 40 | old | Stable id (used for "dismissed" on the phone). |
| `show` | bool | old | Admin's on/off switch. |
| `title` | string ≤ 80 | old | Title. |
| `text` | string ≤ 300 | old | **Plain** text, made from `rich` by the admin app: links become `লেখা (https://…)`, bold marks removed. Old builds show this. |
| `tone` | `info` \| `offer` \| `warning` | old | Kind; picks the icon (megaphone / pricetag / alert-circle). |
| `design` | `classic` \| `soft` \| `bold` \| `banner` \| `imageTop` \| `imageSide` | new | Card design. Unknown or missing → `classic` (today's look). |
| `color` | `green` \| `gold` \| `red` \| `blue` \| `purple` \| `pink` \| `dark` \| `''` | new | Colour. Empty → from tone (info green, offer gold, warning red). |
| `imageUrl` | string ≤ 115000 | new | Picture for `banner`, `imageTop`, `imageSide`: a `data:image/jpeg;base64,…` (Spark plan, no Storage) or an https address. A picture design with no picture is drawn as `classic`. |
| `rich` | string ≤ 600 | new | Text with links and bold: `[লেখা](https://…)` is a link, `**লেখা**` is bold, a bare `https://…` is a link too. Only https links. Missing → use `text`. |
| `buttonLabel` | string ≤ 30 | new | Button text; the button shows only when this is set and `linkType` is not `none`. |
| `linkType` | `none` \| `recipe` \| `category` \| `premium` \| `tips` \| `blog` \| `url` | new | Where the button goes, the same values as home banners. |
| `linkValue` | string ≤ 400 | new | Recipe id (`recipe`), category name (`category`) or https address (`url`); empty for the rest. |
| `endsAt` | `YYYY-MM-DD` or `''` | new | Last day it shows (Bangladesh date). After that day the app hides it. Empty = no end. |

## 1. `mobile/src/lib/appConfig.ts`

Add the new optional fields to `AppNotice`:

```ts
export interface AppNotice {
  id: string;
  show: boolean;
  title: string;
  text: string;
  tone: NoticeTone;
  design?: string;
  color?: string;
  imageUrl?: string;
  rich?: string;
  buttonLabel?: string;
  linkType?: AppLinkType;
  linkValue?: string;
  endsAt?: string;
}
```

and keep them in `normalize` (today it drops them). Replace the `notices` map with:

```ts
const NOTICE_DESIGN_KEYS = ['classic', 'soft', 'bold', 'banner', 'imageTop', 'imageSide'];
const NOTICE_COLOR_KEYS = ['green', 'gold', 'red', 'blue', 'purple', 'pink', 'dark'];

    ? r.notices.slice(0, MAX_NOTICES).map((n: any, i: number) => ({
        id: str(n?.id, 40) || `ntc_${i}`,
        show: bool(n?.show, true),
        title: str(n?.title, 80),
        text: str(n?.text, 300),
        tone: tones.includes(n?.tone) ? n.tone : 'info',
        design: NOTICE_DESIGN_KEYS.includes(n?.design) ? n.design : 'classic',
        color: NOTICE_COLOR_KEYS.includes(n?.color) ? n.color : '',
        imageUrl:
          typeof n?.imageUrl === 'string' && n.imageUrl.length <= 115000 &&
          /^(https:\/\/|data:image\/(jpeg|png|webp);base64,)/i.test(n.imageUrl) ? n.imageUrl : '',
        rich: str(n?.rich, 600),
        buttonLabel: str(n?.buttonLabel, 30),
        linkType: linkTypes.includes(n?.linkType) ? n.linkType : 'none',
        linkValue: str(n?.linkValue, 400),
        endsAt: /^\d{4}-\d{2}-\d{2}$/.test(str(n?.endsAt, 10)) ? str(n?.endsAt, 10) : '',
      }))
```

(`linkTypes` is the list the banner code above already builds.)

## 2. New file `mobile/src/components/NoticeCard.tsx`

Copy `admin-app/handoff/mobile-NoticeCard.tsx` as it is. It has no new packages (react-native + Ionicons)
and exports `NoticeCard` and `isExpired`. Adjust the `AppNotice` import path if components live elsewhere.

## 3. `mobile/src/app/(tabs)/index.tsx`

Filter out notices past their last day:

```ts
import { NoticeCard, isExpired } from '../../components/NoticeCard';
import { Linking } from 'react-native';
import { openBannerLink } from '../../lib/links';

const notices = theme.notices.filter(
  (n) => n.show && (n.title || n.text || n.rich || n.imageUrl) && !isExpired(n) && !dismissed.includes(n.id)
);
```

and replace the notice `<View>…</View>` block with:

```tsx
{notices.map((nt) => (
  <View key={nt.id} style={{ marginHorizontal: 16, marginTop: 14 }}>
    <NoticeCard
      n={nt}
      onClose={() => dismiss(nt.id)}
      onButton={() => nt.linkType && nt.linkType !== 'none' && openBannerLink(nt.linkType, nt.linkValue || '')}
      onLink={(url) => /^https:\/\//i.test(url) && void Linking.openURL(url).catch(() => undefined)}
    />
  </View>
))}
```

`openBannerLink` already handles recipe / category / premium / tips / blog / url (https only).

## Checks after the change

- A notice saved by an old admin build (no `design`) looks exactly like today.
- Banner: the picture fills the card width at 16:9, the title, text and button sit on the picture in white.
- A link in the text is underlined and opens the browser; the button opens the right page in the app.
- A notice whose `endsAt` is yesterday no longer shows; ✕ still hides a notice on that phone for good.
