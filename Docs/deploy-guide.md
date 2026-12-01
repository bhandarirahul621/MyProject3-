# Deploy Guide: Putting the Blackjack Strategy Lab on Netlify

_Written by Max Rivera, Netlify Deployment Engineer. "Checklists are how calm people stay calm."_

This guide walks you through publishing the Blackjack Strategy Lab yourself, by hand, step by step.
You don't need any command-line skills for the deploy itself. Read Part 1 once, then pick
**Option A** (quickest) or **Option B** (best long term).

---

## Part 1: A few words first

| Term | Plain meaning |
|---|---|
| **Netlify** | A company that hosts websites. You give it your files; it gives you a public web address. |
| **Static site** | A website made only of files (HTML, CSS, JavaScript, images). No server code, no database. Ours is one. |
| **Deploy** | One upload of your site. Every deploy is saved as a snapshot, so you can always go back to an older one. |
| **Publish directory** | The folder Netlify serves to visitors. For us it is `site/`. |
| **Build command** | A command that compiles code before publishing. **We have none**, so this stays empty. |
| **Production** | The "real" live version at your main web address, e.g. `https://your-name.netlify.app`. |
| **Deploy preview** | A private-ish "test copy" of the site at its own unique address, made for one change, so you can try it before it goes live. |
| **Rollback** | Switching the live site back to an earlier deploy. One click on Netlify. |
| **`netlify.toml`** | A small settings file at the top of the repository. It tells Netlify "publish `site/`, no build, add these security headers". It's already written for you. |

### Which option should I choose?

| | **Option A: Drag and drop** | **Option B: Import from Git** |
|---|---|---|
| Effort | 2 minutes | About 10 minutes, once |
| Updating later | Drag the folder again every time | Automatic: every push to `main` redeploys |
| Deploy previews for pull requests | No | Yes |
| Uses `netlify.toml` (security headers) | No (the file is outside `site/`) | Yes |
| Best for | A first look, a quick demo | The real, ongoing site |

You can do A today to see it live, and switch to B later. They create **two separate Netlify sites**;
you can delete the A site afterwards (Site configuration → scroll down → Delete).

> Netlify sometimes renames buttons (for example "Site" is now called "Project" in some menus).
> If a label doesn't match exactly, look for the closest one; the steps are the same.

---

## Part 2: Before you deploy (5 minutes)

1. **Make sure the site exists.** In the repository there must be a `site/` folder with
   `site/index.html` inside it. (The developer, Jordan, is building it. If it isn't there yet, wait.)
2. **Test it on your own computer first.** The site uses JavaScript "modules", which browsers
   refuse to run if you just double-click `index.html` (the address would start with `file://`).
   Instead, start a tiny local web server:
   - Open a terminal in the repository folder and run **one** of these:
     - `python3 -m http.server 8000 --directory site` (Python is on most computers), or
     - `npx serve site` (needs Node.js).
   - Open `http://localhost:8000` (or the address `npx serve` prints) in your browser.
   - Deal a hand. If it works here, it will work on Netlify.
   - Press `Ctrl + C` in the terminal to stop the server.
3. **Create a free Netlify account** at <https://app.netlify.com/signup>. Signing up with
   **GitHub** is easiest, because Option B needs GitHub access anyway.
4. **Fill in the Deploy Checklist** in Part 6 as far as you can.

---

## Part 3: Option A, drag and drop

The quickest way to get a live web address.

1. **Log in first** at <https://app.netlify.com>. (If you drop files while logged out, Netlify
   makes a temporary site that disappears unless you claim it. Logging in avoids that.)
2. Go to <https://app.netlify.com/drop>.
3. On your computer, open the repository folder and find the **`site`** folder.
   Drag **the `site` folder itself** (not the whole repository, and not the files inside it one by one)
   onto the box that says something like "Drag and drop your site output folder here".
4. Wait a few seconds. Netlify uploads the files and shows a page for your new site with
   a random address such as `https://jolly-unicorn-12ab34.netlify.app`.
5. Click that address. The game should open. Now run the **Smoke Test** in Part 5.
6. _Optional, nicer name:_ **Site configuration → Change site name** (or "Project name"), type
   something like `blackjack-strategy-lab`, and save. Your address becomes
   `https://blackjack-strategy-lab.netlify.app` if the name is free.

**Updating an Option A site later:** open the site in Netlify → **Deploys** tab → drag the new
`site` folder onto the drop area at the bottom of that page. Each drag is a new deploy, and it goes live immediately (no preview step), so test locally first (Part 2, step 2).

---

## Part 4: Option B, Import from Git (auto-deploys)

Netlify watches the GitHub repository `bhandarirahul621/MyProject3-`. Every time something is pushed
or merged to the `main` branch, Netlify publishes it automatically.

### Before you start: is the code on `main`?
Netlify publishes the **`main`** branch. The team does its work on other branches, so the `site/`
folder and `netlify.toml` must be **merged into `main`** first (usually by merging a pull request on
GitHub). Check on GitHub: open the repository, make sure the branch selector says `main`, and confirm
you can see both a `site` folder and a `netlify.toml` file. If not, merge first, or the deploy will
fail with "publish directory not found".

### Steps
1. Go to <https://app.netlify.com> and log in.
2. Click **Add new site** (or **Add new project**) → **Import an existing project**.
3. Choose **GitHub** as the Git provider.
4. A GitHub window asks you to authorize Netlify. Click **Authorize**. If it asks which
   repositories Netlify may see, you can choose **Only select repositories** and pick
   `MyProject3-`. (That's the safer choice.)
5. Back on Netlify, pick the repository **`bhandarirahul621/MyProject3-`**.
   (Don't see it? Click "Configure the Netlify app on GitHub" and give access to that repository.)
6. Fill in the settings exactly like this:

   | Setting | Value |
   |---|---|
   | Branch to deploy | `main` |
   | Base directory | _(leave empty)_ |
   | Build command | _(leave empty)_ |
   | Publish directory | `site` |
   | Functions directory | _(leave as is; we have none)_ |
   | Environment variables | _(none needed)_ |

   Because `netlify.toml` already says `publish = "site"` with no build command, Netlify may fill
   these in for you or grey them out. That's fine.
7. Click **Deploy** (the button may say "Deploy MyProject3-" or "Deploy site").
8. You'll see the deploy log. With no build step it should say **Published** within a minute.
9. Click the address at the top (something like `https://random-name-123.netlify.app`) and run
   the **Smoke Test** in Part 5.
10. _Optional:_ rename it under **Site configuration → Change site name**, as in Option A step 6.

### What happens from now on
- **Push or merge to `main`** → Netlify deploys automatically → the live site updates in about a minute.
- **Open a pull request** on GitHub → Netlify builds a **deploy preview** (see below) and posts its
  link on the pull request.
- If a deploy fails, the live site **stays on the last good version**. Nothing breaks for visitors.

### What is a deploy preview?
Think of it as a **test copy** of the website for one proposed change. When someone opens a pull
request, Netlify publishes that version at its own address, such as
`https://deploy-preview-7--your-site.netlify.app`. You can click around, deal hands and run
simulations there, while the real site stays untouched. If you like it, merge the pull request and
the change goes live. If not, close it; nothing on the real site changed.

You'll find the link in two places: on the GitHub pull request (a comment or a check called
"netlify/…/deploy-preview"), and in Netlify under **Deploys**.

### How to roll back (undo a bad deploy)
Every deploy is a saved snapshot, so going back takes one click:

1. Open your site in Netlify → **Deploys** tab.
2. You'll see a list of deploys, newest at the top. The live one is marked **Published**.
3. Click the last deploy that worked.
4. Click **Publish deploy**. The live site switches back within seconds.

Tips:
- With Option B, the next push to `main` will deploy again and replace your rollback. To pause that
  while you fix things, use **Lock to stop auto publishing** on the Deploys page, and unlock it when ready.
- Netlify keeps old deploys, so before any big change, note the ID of the current good deploy
  (it's in the deploy's page address). That's checklist item 9.

---

## Part 5: Smoke Test (after every deploy, about 3 minutes)

A "smoke test" is a quick check that nothing is obviously on fire. Do it on the live address
(or the deploy-preview address). Tip: open the browser's **Developer Tools** first (`F12`, or
right-click → Inspect → **Console** tab) so you can see any red error messages.

| # | Do this | You should see | OK? |
|---|---|---|---|
| 1 | Open the site address | The Blackjack Strategy Lab page loads, styled (not plain black-on-white text) | ☐ |
| 2 | Look at the Console tab | No red errors | ☐ |
| 3 | Deal a hand | Two cards for you and two for the dealer | ☐ |
| 4 | Look at the cards | Real card pictures (loaded from deckofcardsapi.com); the dealer's hidden card shows a card back | ☐ |
| 5 | Play it out (Hit / Stand) | Buttons respond, the dealer plays, a result appears | ☐ |
| 6 | If shown: hint and count | The hint and the Hi-Lo count update as cards appear | ☐ |
| 7 | Run a small simulation (e.g. 10,000 hands) | It finishes within a few seconds and shows results (win/loss, house edge); the page stays responsive | ☐ |
| 8 | Reload the page (`Ctrl + Shift + R`) | It still loads correctly | ☐ |
| 9 | _Optional:_ open it on your phone | Page is usable on a small screen | ☐ |

**If something fails:**
- **"Page not found" on the whole site:** the publish directory is wrong, or `site/` isn't on `main`. Check Part 4.
- **Page loads but nothing works, and the Console mentions a module or a `.js` file "404":**
  a filename's capital letters don't match (Netlify's servers are case-sensitive, unlike Windows and
  macOS), or an `import` is missing the `.js` ending. Tell Jordan (the developer).
- **No card pictures:** check the Console. If deckofcardsapi.com is down, it's their side; try later.
  Our settings deliberately don't block that site.
- **Something else:** roll back (Part 4) so visitors see the good version, then ask the team.

---

## Part 6: Deploy Checklist (tick before every production deploy)

This is the team's standard pre-deploy checklist. Mark each row **Pass**, **Fail** or **Skipped**
and add a short reason. **Any Fail means: don't publish to production yet.**

| # | Check | How | Pass / Fail / Skipped | Note |
|---|---|---|---|---|
| 1 | Unit tests pass | `node --test tests/` → 0 failures | | |
| 2 | Strategy table verified | latest `strategy-table-verification` report shows 0 mismatches | | |
| 3 | Browser test passes | latest `browser-testing` report | | |
| 4 | No secrets in repo | `git grep -iE "token\|secret\|password\|api[_-]?key"` reviewed | | |
| 5 | `netlify.toml` publishes `site/` | file inspected | | |
| 6 | Works from http (modules) | local server smoke test | | |
| 7 | Changes are committed and pushed | `git status` clean | | |
| 8 | Owner approval for production | stated explicitly in the brief | | |
| 9 | Rollback known | previous deploy ID noted (Netlify can restore it in one click) | | |

What each row means for you:
1. **Unit tests:** run the command in a terminal at the repository root. If there's no `tests/`
   folder yet, mark it Skipped and say why. Rita (QA) can run rows 1–3 for you; just ask the Professor.
2. **Strategy table:** Rita's report saying the hint chart matches Vic's chart cell by cell.
3. **Browser test:** Rita's automated click-through of the real page.
4. **No secrets:** the command lists lines containing words like "token" or "password". Some hits are
   harmless (documentation talking about secrets). You're checking that no real password or key is there.
   This project needs no keys at all.
5. **`netlify.toml`:** open it and confirm it says `publish = "site"`. (It does today.)
6. **Works from http:** Part 2, step 2.
7. **Committed and pushed:** `git status` says "nothing to commit, working tree clean", and for
   Option B the changes are merged into `main`.
8. **Approval:** you are the owner, so this is you saying "yes, publish it." Write the date.
9. **Rollback known:** for the very first deploy write "first deploy, nothing to roll back to".
   Afterwards, note the ID of the current live deploy from the Deploys tab.

---

## Part 7: After a successful deploy

- Write your site's address and name into a new file in `knowledge/netlify-engineer/`
  (for example `site-info.md`) so the team knows where the site lives.
  **Never** write passwords or tokens there; that folder is committed to Git.
- Tell the Professor the address. The team can then check deploy previews and run the checklist for you next time.

_Max's rule of thumb: test locally, preview before production, and always know which deploy you'd roll back to._
