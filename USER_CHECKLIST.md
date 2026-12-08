# Counterpoint — your PC, Git, Reddit, and submission checklist

This is the part you need to do on your own machine. The code is already built and checked.

## 1. Install the required tools

Install **Node.js 24.18 or newer** from <https://nodejs.org/>.

Verify:

```bash
node --version
npm --version
```

If you use `nvm`, run:

```bash
nvm install 24.18.0
nvm use 24.18.0
```

## 2. Open the project and install dependencies

```bash
cd counterpoint
npm install
```

## 3. Run all checks

```bash
npm run check
```

Expected result:

- Type checks pass
- Lint passes
- 21 unit tests pass
- Production build completes

If this fails, send me the terminal output before changing dependencies.

## 4. Register the app on Reddit

1. Go to <https://developers.reddit.com/new>.
2. Choose the **React** template.
3. Pick a unique app name:
   - `counterpoint`, or
   - `counterpoint-daily`, or
   - another lowercase 3–20 character name
4. Copy the initialization code.
5. Back in the project folder, run:

```bash
npx devvit init <YOUR_CODE>
```

If the wizard updates `devvit.json`, keep the registered name it writes there.

Then log in:

```bash
npm run login
```

## 5. Start Reddit playtest

```bash
npm run dev
```

Wait for the terminal to print a `Playtest ready` URL.

Open that URL. It will look like:

```text
https://www.reddit.com/r/YOUR_TEST_SUBREDDIT/?playtest=YOUR_APP
```

Do not test backend functionality through `localhost`. Use the Reddit playtest URL.

## 6. Create today’s Reddit post

In the test subreddit, open the moderator menu and select:

**Post today’s Counterpoint**

Open the created post and complete the manual test checklist in `README.md`.

The puzzle resets at **00:00 UTC**. After the app is installed/deployed, Reddit’s scheduler is configured to create the next day’s post at **00:05 UTC**. Redis prevents duplicate posts for the same date, and the moderator menu can recreate today’s post if needed.

Important tests:

- Logged-out play works
- How to play panel opens and explains the loop
- Next-puzzle countdown is visible
- Daily/Campaign switch works
- Campaign starts with only Level 1 unlocked
- Completing a campaign level unlocks the next
- Failed campaign case can be retried
- Wrong hypothesis returns a counterexample
- Attempts decrease
- Fifth attempt ends the round
- Result card reveals the rule
- Signed-in finish appears on the Community leaderboard
- Global tab works or clearly shows the community fallback
- Friends tab can add a rival by Reddit username
- Share line is spoiler-free
- Refresh preserves progress
- Mobile layout has no inline scrolling
- Expand mode works

## 7. Fix any Reddit-only issues

If the game works in the build but not in Reddit playtest, send me:

- The playtest URL
- The terminal output from `npm run dev`
- A screenshot of the issue
- Whether you were logged in or logged out

## 8. Upload the hackathon build

When playtest passes:

```bash
npm run deploy
```

This runs all checks and uploads the app to Reddit.

For the hackathon, **do not publish the app yet**. Keep it private/unpublished.

The Global leaderboard works immediately with a clear community fallback. To enable true worldwide rankings across subreddit installations, request **Global Redis** access from Reddit through `r/Devvit` modmail and mention the `counterpoint-daily` app.

## 9. Create the Git repository

Create a new GitHub repository named `counterpoint`.

Then run:

```bash
git init
git add .
git commit -m "Initial Counterpoint build"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/counterpoint.git
git push -u origin main
```

If the workspace already has Git history from the starter template, use your new repository as the remote and force-push only if you are sure it is your repository:

```bash
git remote -v
git push -u origin main
```

Do not commit:

- `node_modules`
- `dist`
- `.env`
- Devvit tokens

## 10. Prepare the Devpost submission

You need:

- App listing link from `developers.reddit.com`
- Public Reddit demo-post link
- Project description
- GitHub link
- README in the repository root
- Optional demo video under one minute

Suggested description outline:

1. One-sentence pitch
2. Core loop
3. Why counterexamples are the signature mechanic
4. Reddit-native comment loop
5. Daily content system
6. Tech stack
7. What was deliberately left out

## 11. Before judges arrive

- Ask 3–5 friends to complete real runs.
- Make sure community stats show real numbers.
- Test the demo post while logged out.
- Test on a phone.
- Confirm the share line does not reveal the rule.
- Confirm the app is uploaded, not merely running in local playtest.

## 12. After the hackathon

Only when you are ready for public release:

```bash
npm run launch
```

That submits the app for Reddit review. Hosting still remains on Reddit.

## If something goes wrong

### Windows: `EPERM` when creating `node_modules`

This is a Windows folder-permission or drive-policy issue, not a code issue. The later `'tsc' is not recognized` error happens because `npm install` never completed.

Fastest fix: move the project to your user folder on `C:` and install there.

```powershell
New-Item -ItemType Directory -Force C:\dev | Out-Null
robocopy D:\counterpoint C:\dev\counterpoint /E /XD node_modules dist .git
cd C:\dev\counterpoint
npm install
npm run check
```

If you must keep the project on `D:`, close editors and terminals, then run PowerShell as Administrator:

```powershell
attrib -R "D:\counterpoint" /S /D
takeown /F "D:\counterpoint" /R /D Y
icacls "D:\counterpoint" /grant "${env:USERNAME}:(OI)(CI)F" /T
cd D:\counterpoint
npm install
npm run check
```

Also check whether `D:` is a company-managed, network, or OneDrive-synced location. Those locations can block `node_modules` even when normal files can be created.

### “Your app doesn’t exist yet”

The app name has not been registered. Repeat step 4 with a unique name.

### “We could not find the newly created playtest subreddit”

The app uploaded, but the CLI could not resolve its default test subreddit. Create or choose a subreddit you moderate, then run:

```powershell
npx devvit playtest YOUR_SUBREDDIT
```

Use the subreddit name only, without `r/`.

### Backend calls fail in the browser

You are probably opening a local Vite URL. Use the Reddit playtest URL from `npm run dev`.

### Redis state seems missing after an update

This is expected for `localStorage`, but Redis state should persist. Confirm you are using the same app installation and post.

### App name is taken

Change only the `name` field in `devvit.json` to a unique lowercase name, then repeat registration/initialization.

### npm audit warnings

The official Devvit starter has transitive audit advisories. Do not force a major upgrade before the hackathon unless the build and playtest have been re-validated.
