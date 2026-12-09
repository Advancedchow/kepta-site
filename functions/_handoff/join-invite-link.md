# Handoff: kepta.kitchen/join, the family kitchen invite link (Dec 9, 2026)

Branch `invite-link-dec9` on Advancedchow/kepta-site. NOT on main and NOT live. Publishing waits for John's word.

## Where this doc lives, and why it is not served

kepta.kitchen serves the repo root, and branch previews serve everything in it. The old `docs/review/...`
screenshot folders only "404" on production because those commits were never merged to main; on a branch
preview they return 200 (checked Dec 9: claude-recycling preview serves docs/review/... as 200). The one
folder Cloudflare Pages never uploads as static files is `functions/` (production returns 404 for
/functions/api/contact.js), and the Functions build only reads .js/.ts files there. So this note sits in
`functions/_handoff/`, which 404s on the preview AND would stay unserved even if the branch were merged whole.

## What the page does

- URL format: `https://kepta.kitchen/join#QX2M4P`. The code rides in the fragment (after `#`), which
  browsers never send to any server, not in requests and not in the Referer header.
- join.js reads `location.hash`, drops `#`, spaces and hyphens, uppercases, and accepts exactly 6 characters
  from `ABCDEFGHJKMNPQRSTUVWXYZ23456789`. So `#qx2-m4p` and `#QX2%20M4P` also work. It re-reads on hashchange.
- No network requests from join.js, no cookies, no localStorage, no analytics. Text from the address is only
  written with textContent. (The page also loads the site's usual email.js and contact.js for the footer's
  Write to us link; the contact form only sends what the visitor types, never the page address.)
- Valid code: heading, the code grouped (QX2-M4P) with Copy Code (Clipboard API, textarea fallback, reads
  "Copied" for 2 s, announced to VoiceOver), "Open the Invite in Kepta" = `kepta://join/QX2M4P` (tap only,
  nothing opens on load), App Store badge that on iPhone copies the code (ungrouped, `QX2M4P`) inside the tap
  and then goes to the App Store, two numbered steps, and the "only open invites from people you know" line.
- Computers and Android: the code stays visible and copyable, the Open button is replaced by how to join on an
  iPhone (by link or by hand), and on desktop pointers the site's existing App Store QR shows beside the badge.
  iPad counts as iPhone (iPadOS Safari reports a Mac with touch).
- Missing or invalid code: "This Invite Link Is Missing Its Code" or "This Invite Code Doesn't Look Right",
  ask the inviter to resend or for their six-character code, then Settings, Join a Household. Get Kepta below.
- noscript: a line saying to ask for the code and enter it in Settings, Join a Household, plus the badge.
- Search engines: `<meta name="robots" content="noindex">` plus `X-Robots-Tag: noindex` for /join and
  /join.html in `_headers`. Not in sitemap.xml. og/twitter tags are generic ("Join a Family Kitchen on Kepta",
  the existing kepta-share-card-2026-10.png) and never carry a code.
- No Smart App Banner on this page on purpose: its Open button would launch Kepta WITHOUT the code and compete
  with the real button.

## Files changed on the branch

- `join.html` (new) served at /join (Pages serves join.html at /join; /join.html 308s to /join and the
  browser keeps the #code through that redirect).
- `join.js` (new), loaded as `/join.js?v=1`. Next change to it: bump to ?v=2 in join.html.
- `_headers`: three rules added (X-Robots-Tag for /join and /join.html; Content-Type application/json for
  the AASA). The existing /* security headers are untouched and still apply.
- `.well-known/apple-app-site-association` (new, no extension): applinks for `/join` and `/r/*`,
  appID `4C9WMRJW9F.com.keptaapp.ios`.
- `functions/_handoff/join-invite-link.md` (this note).
- Unchanged: email.js?v=5, contact.js?v=5, sitemap.xml, every other page.

## Preview

- Branch preview: https://invite-link-dec9.kepta-site.pages.dev/join#QX2M4P
- Checked there: /join 200, /join.html 308 to /join, join.js?v=1 200, AASA 200 with Content-Type
  application/json, no redirect, body byte-identical to the file; /api/contact still 405 on GET (the Functions
  build is healthy with this note inside functions/); this note 404.
- Caveat: Cloudflare adds `x-robots-tag: noindex` to EVERY page on *.pages.dev previews, so the preview
  cannot prove the /join rule. Prove it on production after publishing (below).

## How to publish (only when John says so)

1. Timing (decided by the app side, kepta-app branch `invite-link-dec9`): publish BEFORE or ON THE SAME DAY
   the first TestFlight build from that branch goes out, because that build's Share Invite sends
   kepta.kitchen/join links (Flags.inviteWebLink) and they must not 404. Publishing early is harmless: no
   message links here until that build exists, the page is noindex and not in the sitemap, and Kepta
   1.2.17 and later already register `kepta://`, so on an older Kepta the Open button opens Kepta without the
   sheet (the page says to update Kepta if that happens). Only people with no Kepta at all see Safari's
   "address is invalid" alert if they tap it anyway; the button sits under "Already have Kepta?" and the
   App Store badge under "New to Kepta?" right beside it.
2. Fast-forward or merge `invite-link-dec9` into main (or cherry-pick its commits). Pages auto-deploys main.
3. Check production with curl:
   - `curl -sI https://kepta.kitchen/join` is 200 and shows `x-robots-tag: noindex`
   - `curl -sI https://kepta.kitchen/support` shows NO x-robots-tag (the rule is scoped to /join)
   - `curl -sI https://kepta.kitchen/.well-known/apple-app-site-association` is 200,
     `content-type: application/json`, no redirect
   - /join is absent from https://kepta.kitchen/sitemap.xml
   - open https://kepta.kitchen/join#QX2M4P on an iPhone with Kepta installed and tap Open the Invite in Kepta.

## Later upgrades

- Custom product page: when one exists in App Store Connect, point the App Store links on this page at it
  (`https://apps.apple.com/app/id6805635396?ppid=<page id>`) so invite traffic lands on a sharing-first page
  and shows up separately in App Analytics. No custom product page exists yet.
- Universal links: once the app ships the Associated Domains entitlement `applinks:kepta.kitchen` (in the
  entitlements file AND registered on the App ID in the Apple Developer portal, both places), tapping a
  kepta.kitchen/join link opens Kepta directly and this page becomes the fallback for people without the app.
  The AASA above already lists /join (and /r/* for shared recipes). The app reads the code from the URL
  fragment it receives. Apple's CDN caches the AASA, so publishing it early is harmless and lets the cache warm.
- A desktop QR of the invite link itself (scan to open this invite on your iPhone) would need a QR generator
  in the page; deliberately not added.

## Visible copy, valid code on an iPhone (for the app side to match)

- Heading: You're Invited to a Family Kitchen
- Lede: Someone shared their kitchen on Kepta with you. Joining shows you the same fridge, freezer, and
  pantry, and the same shopping list. Sharing is free.
- Label: INVITE CODE, code shown as QX2-M4P, button: Copy Code (then Copied)
- Already have Kepta? / Kepta opens with your code already filled in. If it doesn't, update Kepta from the
  App Store, then tap this button again. / button: Open the Invite in Kepta
- New to Kepta? / Kepta is free on the App Store for iPhone, and sharing a kitchen is free too. / badge /
  We'll copy your code when you tap the badge, so it's ready to paste.
  1. Install Kepta and create your account.
  2. Come back to this page and tap Open the Invite in Kepta. Or in Kepta, tap Join a Household on the
     Kitchen tab or in Settings, then tap Paste.

## The app side (kepta-app, Dec 9)

- Branch `invite-link-dec9` (from app-1.2.18): kepta://join/CODE and kepta.kitchen/join#CODE open Join a
  Household with the code filled in (it waits on the phone for 24 hours through install and sign up), a
  system Paste button on that sheet (accepts the link, the whole message, QX2M4P, QX2-M4P, lowercase), a Join
  a Household button on the empty Kitchen tab, and Share Invite sends one line with this page's link plus the
  code. Its handoff: docs/invite-link.md.
- Branch `invite-ul-dec9` (on top of claude/use-soon-widget): Associated Domains `applinks:kepta.kitchen`, so
  this page's links open Kepta directly. Needs John's portal step first: docs/invite-universal-links.md.
- Anyone with this code can join the kitchen and see what's in it, so only open invites from people you know.

The page copies the code WITHOUT the hyphen (QX2M4P). The app's Paste should accept QX2M4P, QX2-M4P and
lowercase.
