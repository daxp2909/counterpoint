import { Hono } from 'hono';
import type { OnAppInstallRequest, TriggerResponse } from '@devvit/web/shared';
import { createPost } from '../core/post.js';

export const triggers = new Hono();

triggers.post('/on-app-install', async (c) => {
  try {
    const post = await createPost();
    const input = await c.req.json<OnAppInstallRequest>();
    return c.json<TriggerResponse>(
      {
        status: 'success',
        message: `Counterpoint post created: ${post.id} (trigger: ${input.type})`,
      },
      200
    );
  } catch (error) {
    console.error('Failed to create initial Counterpoint post:', error);
    return c.json<TriggerResponse>(
      {
        status: 'error',
        message: 'Failed to create the initial Counterpoint post.',
      },
      400
    );
  }
});
