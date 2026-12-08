import { Hono } from 'hono';
import type { TaskRequest, TaskResponse } from '@devvit/web/server';
import { createPost } from '../core/post.js';

export const scheduler = new Hono();

scheduler.post('/daily-post', async (c) => {
  try {
    await c.req.json<TaskRequest>();
    const post = await createPost();
    return c.json<TaskResponse>(
      {
        status: 'ok',
        body: `Counterpoint daily post ready: ${post.id}`,
      },
      200
    );
  } catch (error) {
    console.error('Failed to create daily Counterpoint post:', error);
    return c.json<TaskResponse>(
      {
        status: 'error',
        body: 'Failed to create daily Counterpoint post.',
      },
      400
    );
  }
});
