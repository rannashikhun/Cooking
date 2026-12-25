# Site contact form → admin apps: the one change the site needs (2026-12-25)

## Why messages from the site don't show in the admin apps
The contact page script added in theme **v24** (`blogger/v24/v24-edits.js` on branch `blogger-theme`, live since
2026-12-24) saves each message to `contactMessages` in the **old website Firebase project**:

```js
var P = 'gen-lang-client-0377471276', D = 'ai-studio-4db24193-56bc-4d6e-aace-0daba88069a3', K = '<old project web key>';
```

The admin apps (Android and PC) read `contactMessages` from the **app project `ranna-shikhun-app`**. So every
message reaches the old project, and none reaches the admin apps. Nothing in the admin apps can fix this, because they
can't sign in to the old project as admin.

## The change (site only, one line)
In the live theme's contact form script, replace that line with:

```js
var P = 'ranna-shikhun-app', D = '(default)', K = '<app project web key>';
```

`<app project web key>` is the web `apiKey` of `ranna-shikhun-app`: the same value as `apiKey` in
`DEFAULT_CONNECTION` in `admin-app/src/lib/connection.ts` (a public web key, not a secret). Nothing else in the
script changes: it already builds `projects/P/databases/D/documents/contactMessages/<id>` from these three values.

## Checked
- The app project's key answers a Firestore request sent with the site's address (`www.rannashikhun.com`) as
  Referer/Origin: 200, so the key's website limits let the site use it.
- The site's exact save request (REST `commit` with `currentDocument.exists=false`) run against the app project's
  current rules on the emulator: new message saved (200); same id again refused (409); a message that tries to set
  `status: 'read'` refused (403). The admin apps then list it, mark it read/unread and delete it (rules test 16/16).
- No change to the app project's rules is needed.

## After the change
New messages from the site show in যোগাযোগ বার্তা in both admin apps. Messages already sent before the change stay in
the old project (the old website desktop software's বার্তা page can still show them).
