# Counterpoint

A Reddit game about discovering hidden rules, with both a shared daily puzzle and a 12-level campaign.

Players build a structured hypothesis, test it, and receive a crafted counterexample whenever the theory is wrong. The goal is to find the hidden rule in as few hypotheses as possible.

Built with **Devvit Web**, **React**, **TypeScript**, **Vite**, **Hono**, and **Redis**. No external server, database, or Supabase project is required.

## Game loop

1. One shared puzzle per day, resetting at **00:00 UTC**.
2. The player sees three starting evidence cards.
3. They build a one- or two-condition rule.
4. The server checks the hypothesis against a finite 36-card universe.
5. A wrong hypothesis returns a counterexample card and a plain-language explanation.
6. The player revises the rule.
7. After five hypotheses, the round ends.
8. The result card reveals the rule and provides a spoiler-free share line.
9. Logged-in finishes update the global, community, and friends rankings.

## Campaign

The Campaign mode adds 12 finite, hand-validated cases in the same post:

- **Levels 1–4:** Foundations — one color, shape, count, or exclusion rule.
- **Levels 5–8:** Intermediate — parity and comparison rules.
- **Levels 9–12:** Advanced — two-condition AND rules with only two starting evidence cards.

Progress is saved in Redis and unlocks the next case. Completed cases retain the player’s best hypothesis count, and unsolved cases can be retried. Campaign progress does not affect daily streaks or daily leaderboards.

Difficulty is intentionally capped by the finite 36-card universe and structured rule grammar. Every campaign rule is tested for valid evidence, parser support, and non-equivalence, so later levels become more complex without becoming random or impossible.

## Leaderboards

Counterpoint includes three ranking views:

- **Global:** all-time solves, with fewer total attempts as the tie-breaker. This uses Reddit Global Redis when the app has been approved for it. If Global Redis is unavailable, the UI clearly falls back to this community’s all-time rankings.
- **Community:** today’s puzzle in the current subreddit. Solved runs rank above unsolved runs, then fewer attempts win, then earlier completion wins.
- **Friends:** today’s puzzle among the signed-in player and up to 25 saved rivals.

Reddit does not expose a user’s Reddit friends/follows list to Devvit apps. The Friends board therefore lets players add rivals by public Reddit username. Rival lists are private to that player’s app data, and adding a rival does not follow or message anyone.

Logged-out players can still play the full game and view the Global/Community boards, but only signed-in finishes are ranked.

## Requirements

- **Node.js 24.18+**
- npm
- A Reddit account
- A Reddit developer account
- A test subreddit you moderate

The included `.nvmrc` specifies Node `24.18.0`.

## Local setup

```bash
cd counterpoint
npm install
npm run check
```

`npm run check` runs:

- TypeScript type checks
- ESLint
- Unit tests for the rule engine, daily puzzle generator, and leaderboard scoring
- Production build

## Register the Devvit app

The project is ready to run, but the app name must be registered with Reddit.

1. Open <https://developers.reddit.com/new>.
2. Choose the **React** template.
3. Choose a unique app name, such as `counterpoint` or `counterpoint-daily`.
4. Copy the initialization code.
5. In this project folder, run:

```bash
npx devvit init <YOUR_CODE>
```

If the wizard updates the `name` field in `devvit.json`, keep that name. It must be 3–20 characters, lowercase, and contain only letters, numbers, and hyphens.

Then log in:

```bash
npm run login
```

## Run on Reddit with playtest

```bash
npm run dev
```

This starts Devvit playtest and prints a Reddit URL. Open that URL in your browser.

Backend calls do not work in a normal `localhost` browser. Always test through the Reddit playtest URL.

### Create today’s post

In your test subreddit, open the moderator menu and choose:

**Post today’s Counterpoint**

The app also creates an initial post on installation and schedules a new post every day at **00:05 UTC**.

### How daily automation works

- The puzzle itself changes at **00:00 UTC**.
- The declared scheduler task runs at **00:05 UTC** and creates the new Reddit post.
- Redis stores a dedupe key for each date, so retries do not create duplicate posts.
- The scheduler becomes active after the app is installed/deployed on Reddit; local playtest is only for development.
- Moderators can always create or recover the current day’s post with **Post today’s Counterpoint**.

The in-game guide includes a live countdown to the next 00:00 UTC reset.

## Manual test checklist

- The post loads the game inline without a login wall.
- The first screen shows three evidence cards.
- The How to play panel opens and explains the three-step loop.
- The next-puzzle countdown reaches 00:00 UTC.
- Daily/Campaign mode switching works.
- Campaign Level 1 is unlocked and later levels start locked.
- Completing a campaign level unlocks the next one.
- An unsolved campaign case can be retried.
- A valid hypothesis returns either a counterexample or a solved state.
- A wrong hypothesis shows a card and explanation.
- The evidence trail updates after each attempt.
- The attempt counter decreases.
- The fifth attempt ends the round if unsolved.
- The result card reveals the hidden rule.
- A signed-in finish appears on the Community leaderboard.
- Global falls back cleanly if Global Redis is not approved.
- A rival can be added by Reddit username and appears on the Friends board after finishing.
- The share line does not reveal the rule.
- Copy/share works.
- Logged-out users can finish the game.
- Logged-in users receive streak credit after finishing.
- Refreshing preserves the current session through Redis.
- The layout works on mobile and desktop without inline scrolling.
- Expand mode works from the header.

## Build and upload

```bash
npm run deploy
```

This runs all checks and uploads a new version to Reddit.

For the hackathon, keep the app private/unpublished. Judging uses the demo post, so you do not need to complete public App Review before submission.

## Publish later

Only after the hackathon, if you want the app publicly installable:

```bash
npm run launch
```

This uploads and submits the app for Reddit review.

## Git

```bash
git init
git add .
git commit -m "Initial Counterpoint build"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/counterpoint.git
git push -u origin main
```

Do not commit `node_modules`, `dist`, `.env`, or Devvit login tokens. The included `.gitignore` covers the first three; Devvit stores its token outside the project.

## Project structure

```text
src/
  client/
    components/
      CampaignMap.tsx
      EvidenceTrail.tsx
      GameCard.tsx
      GuidePanel.tsx
      LeaderboardPanel.tsx
      ResultCard.tsx
      RuleBuilder.tsx
    game.tsx
    index.css
  server/
    core/
      leaderboard.ts
      post.ts
      runtime.ts
      store.ts
    routes/
      api.ts
      leaderboard.ts
      menu.ts
      scheduler.ts
      triggers.ts
    index.ts
  shared/
    api.ts
    campaign.ts
    campaign.test.ts
    game.ts
    game.test.ts
    leaderboard.ts
    leaderboard.test.ts
    puzzles.ts
    puzzles.test.ts
devvit.json
```

## Rule content

The launch library contains 16 validated daily rules in `src/shared/puzzles.ts` and 12 validated campaign levels in `src/shared/campaign.ts`.

When adding a rule:

1. Use the structured grammar in `src/shared/game.ts`.
2. Run `npm run test:unit`.
3. Confirm the rule is not equivalent to another rule.
4. Confirm it has enough valid and invalid cards.
5. Playtest the generated daily puzzle on Reddit.

## Platform limitations

- Server endpoints are short-lived; no websockets or streaming.
- The server cannot use `fs` or native packages.
- The client cannot make external requests; all assets are bundled.
- `localStorage` clears on app updates, so persistent state lives in Redis.
- Requests are limited to 30 seconds and 4 MB; responses to 10 MB.
- Unpublished apps have 100 MB of Redis storage.
- Inline webviews should not scroll.
- Logged-out users can play, but streaks and ranked finishes require a Reddit login.
- True worldwide rankings require Reddit Global Redis approval; the app falls back to community all-time rankings until then.
- Reddit does not expose friends/follows lists to apps, so Friends uses privately saved rival usernames.
- Community stats may be empty for the first players; the UI handles this without fake data.

## Security note

The official Devvit 0.15.4 starter currently reports npm audit advisories, mostly in CLI/build tooling and transitive packages. Do not run `npm audit fix --force` before the hackathon without testing, because it proposes major-version upgrades that may break Devvit integration.

## Hackathon submission checklist

- App listing link
- Public Reddit demo-post link
- Project description
- README in the repository root
- Optional demo video under one minute
- Confirm the demo post works for a logged-out judge
- Ask a few friends to play so real stats are available
