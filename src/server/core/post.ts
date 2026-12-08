import { context, EntrypointHeight, redis, reddit } from '@devvit/web/server';
import { LIBRARY_VERSION } from '../../shared/game.js';
import { getPuzzleForDate, utcDateString } from '../../shared/puzzles.js';

const DAILY_POST_PREFIX = 'cp:v1:daily-post';

export const createPost = async () => {
  const date = utcDateString();
  const puzzle = getPuzzleForDate(date);
  const dedupeKey = `${DAILY_POST_PREFIX}:${date}`;
  const existingPostId = await redis.get(dedupeKey);

  if (existingPostId) {
    console.log(
      `Counterpoint post already exists for ${date}: ${existingPostId}`
    );
    return reddit.getPostById(
      existingPostId as Parameters<typeof reddit.getPostById>[0]
    );
  }

  const post = await reddit.submitCustomPost({
    subredditName: context.subredditName,
    title: `Counterpoint #${puzzle.number}: ${date}`,
    entry: 'default',
    postData: {
      puzzleDate: date,
      libraryVersion: LIBRARY_VERSION,
    },
    textFallback: {
      text: `Counterpoint #${puzzle.number} — today’s daily rule-discovery puzzle. Open this post on Reddit to play.`,
    },
    styles: {
      backgroundColor: '#0B1020FF',
      backgroundColorDark: '#0B1020FF',
      height: EntrypointHeight.TALL,
    },
  });

  await redis.set(dedupeKey, post.id);
  console.log(`Created Counterpoint post for ${date}: ${post.id}`);
  return post;
};
