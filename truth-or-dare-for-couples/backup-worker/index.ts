/// <reference types="@cloudflare/workers-types" />

import { createCatalogBackup, mirrorAccountImages, pruneBackups } from '../functions/_shared/backup';
import { ensureCoupleSchema } from '../functions/_shared/coupleSchema';
import { pruneGuards } from '../functions/_shared/loginGuard';
import { pruneSessions } from '../functions/_shared/sessions';
import type { CloudflareEnv } from '../functions/_shared/types';

/** Daily: wrong-PIN counters older than a day, and sign-ins that ended over 180 days ago. */
const pruneAccountData = async (env: CloudflareEnv, now: number): Promise<void> => {
  await ensureCoupleSchema(env.DB);
  await env.DB.batch([...pruneGuards(env.DB, now), pruneSessions(env.DB, now)]);
};

const scheduledId = (scheduledTime: number): string =>
  `scheduled-${new Date(scheduledTime).toISOString().slice(0, 10)}`;

export default {
  async fetch(): Promise<Response> {
    return new Response('Not Found', { status: 404 });
  },
  async scheduled(controller: ScheduledController, env: CloudflareEnv): Promise<void> {
    const id = scheduledId(controller.scheduledTime);
    const existing = await env.DB.prepare('SELECT id FROM backup_runs WHERE id = ?').bind(id).first();
    if (existing) {
      controller.noRetry();
      return;
    }
    const date = new Date(controller.scheduledTime);
    const kind = date.getUTCDay() === 0 ? 'weekly' : 'daily';
    await createCatalogBackup(env, kind, id);
    // Private images of couple accounts: a limited number per run, the rest on the next days.
    await mirrorAccountImages(env);
    await pruneBackups(env, controller.scheduledTime);
    await pruneAccountData(env, controller.scheduledTime);
  },
} satisfies ExportedHandler<CloudflareEnv>;

