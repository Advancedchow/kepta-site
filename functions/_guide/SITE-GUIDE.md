# kepta.kitchen Site Guide (short)

Read this before any change to this repo. It is written so a smaller model can make a site fix
without the long project notes. Draft of Dec 21, 2026.

**This repo is PUBLIC.** Anyone can read every file and every commit. Never put a key, password,
token, private note, private address, sales number or unreleased plan in it.

**Why this file sits in `functions/_guide/`:** Cloudflare Pages serves the whole repo root as the
website. A guide at the root would become a public page (kepta.kitchen/SITE-GUIDE.md). Pages
never serves the `functions/` folder as files, and a folder whose name starts with `_` holds no
routes, so this file stays out of the site. (Same pattern as `functions/_handoff/` on the invite
branch, which answers 404 on its preview.)

## The One Rule Above All

`main` IS the live site. Every push to `main` deploys to kepta.kitchen within a minute or two
(Cloudflare Pages, project `kepta-site`). So:

- Work on your own branch in your own worktree. Never commit to `main` yourself.
- A change goes to `main` only when John says the exact words for that change ("publish ...").
- Never force push. Never rewrite pushed history.
- **Every file you add outside `functions/` goes live with the site.** Review screenshots, notes
  and scratch files never go on `main`. Keep them on their own branch or outside the repo.

## Paths That Must Never Move

These are used by the Kepta app, the App Store listing, old link previews or search engines:

- `/support` and `/privacy` (the app and the App Store listing link both)
- `/` (the home page)
- `/api/contact` (the Write to Us form, `functions/api/contact.js`)
- `/kepta-share-card-2026-10.png` (the link preview picture; old shares point at it)
- `/kepta-logo.png`, `/apple-touch-icon.png`, `/favicon.ico`, `/favicon-32.png`
- `/robots.txt`, `/sitemap.xml`
- every address in `sitemap.xml`, including `/thanksgiving-leftovers` and the six `/blog/...` posts

Waiting addresses (used only by Kepta versions or switches that are not live yet): `/reset`,
`/r/<code>`, `/join`. They answer 404 today on purpose. Do not publish them without John's word
and the Kepta chat's OK.

Kepta has no app link file on this site today. Adding one needs an app change and an Apple
setting first: John's call.

## Page Map

Pages serves `name.html` at `/name` (no `.html` in links).

| Address | File |
| --- | --- |
| `/` | `index.html` |
| `/support` | `support.html` |
| `/privacy` | `privacy.html` |
| `/kepta-vs-eatvora` | `kepta-vs-eatvora.html` |
| `/cozzo-alternative` | `cozzo-alternative.html` |
| `/thanksgiving-leftovers` | `thanksgiving-leftovers.html` |
| `/recycling` | `recycling.html` |
| `/blog` | `blog.html` |
| `/blog/<post>` | `blog/<post>.html` (spoiled-sauce-jar, food-in-the-trash, biodegradable-vs-compostable, pizza-box, plastic-bags, composting-without-a-yard) |
| any missing page | `404.html` |
| `/api/contact` | `functions/api/contact.js` (a Pages Function) |
| shared scripts | `site.js` (motion), `contact.js` (Write to Us sheet), `email.js` (copy address fallback) |
| app pictures | `shots/` |
| safety headers | `_headers` (HSTS, X-Frame-Options DENY, Permissions-Policy; Pages applies it and does not serve it) |

Each page carries its own styles inside the page. There is no build step: what is in the repo
is what is served.

## Rules That Bite

- **The `?v=` rule:** browsers keep kepta.kitchen pictures and scripts for 4 hours. When you
  change a picture or script in place, bump its `?v=` on EVERY page that uses it (for example
  `contact.js?v=5` becomes `?v=6` on all pages; `shots/kitchen.png?v=1215` changes with the next
  screenshot set). A file with no `?v=` today (`site.js`, `kepta-logo.png`) gets one added, or a
  new file name. Otherwise visitors see the old file for hours.
- **New page:** add it to `sitemap.xml` with today's date, give it a title, description, share
  tags, the Smart App Banner line (`apple-itunes-app`, app id 6805635396), the footer links,
  and the Write to Us sheet if it shows an email address.
- **New outside address** (picture, font, script): avoid it. The pages link to many outside
  sources, but load nothing from other hosts in the visitor's browser today. Self-host the
  file instead. If one is truly needed, say so to John first.
- **Secrets:** the form's mail key is the Pages secret `RESEND_API_KEY` (Production). Only
  deployments made after a secret is added can read it. Never put a key in code, a commit, a
  screenshot or a chat.
- **Contact form testing:** never send a real, valid post as a check. Check it with a plain visit
  (expect 405), a post with an outside Origin (403), the wrong content type (415) or missing
  fields (422).
- **Dashboard settings, not code:** Cloudflare Email Address Obfuscation is OFF for this site on
  purpose (it rewrote every email address on the site). Leave it off.

## Words on the Site

- Plain words. No em dashes or en dashes. Straight quotes in the page source are fine; no
  trademark symbols.
- Never write: "only app", "more accurate than", or any claim another app lacks something
  unless it was checked that day with the date on the page.
- **Kepta claims must match the Kepta version live on the App Store,** not a TestFlight build or
  a branch. Examples of facts already burned in: fridge leftovers count down to EAT ("eat in N
  days"); only raw meat and seafood count down to COOK; the cook day is day 1; a skipped price is
  "a plain typical price you can change". Never imply the app gives recycling tips.
- Food keeping times come only from USDA sources (FoodKeeper records, FSIS, FoodSafety.gov),
  with the source named on the page and a "Last checked" date. Never round or guess a time.
- Never state a Kepta Plus price without checking the live App Store listing that day.
- Comparison pages (Eatvora, CozZo) carry the date they were checked. Recheck before editing.
- **Whose OK:** every Kepta claim, food time and price goes past the Kepta chat ("Kepta chat to
  check"), then John approves the words before any publish.

## How to Check

1. Open the changed page from a local copy in a browser at phone width (390) and computer width
   (1280). No sideways scroll, no console errors.
2. Push your branch: Pages builds a preview at
   `https://<branch-name-with-dashes>.kepta-site.pages.dev` (slashes become dashes, for example
   `claude-site-guide-dec21`). Check the preview. Note that previews do not get the production
   form secret.
3. If the Site Check tool is on this PC (Desktop\Site Check Dec 21, a draft), run it after any
   publish. It is read only.

## How to Publish (only on John's word)

1. Fetch first. Your branch must contain today's `main`, and its head must be the one you
   tested on its preview.
2. Fast-forward `main` to that head and push. Wait a minute or two.
3. Check with curl, not an open browser tab: the changed pages answer 200, every sitemap
   address answers 200, a bumped `?v=` file answers 200, `/api/contact` answers 405 to a plain
   visit, `/_headers` answers 404.
4. Write what you published and the head into the project notes.

If a publish breaks something: push a revert commit (never a force push).

## The Sister Site encue.app (Different Repo)

If you ever touch encue.app (repo encue-launchpad-hub), two paths there must never move: the
app link file `/.well-known/apple-app-site-association` and the `/__l5e/` picture files. Its own
guide is `SITE-GUIDE.md` in that repo.
