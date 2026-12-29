/**
 * The process of the app (posteulen.service). For development `POSTEULEN_ENV=development` runs
 * the panels in the same process.
 */
import { VERSION } from '@posteulen/shared/version.ts';
import {
  createApp,
  createUserPart,
  listen,
  listenUser,
  startUserWorkers,
  startWorkers,
} from './app.ts';
import { loadConfig } from './config.ts';
import { run } from './run.ts';

run('PostEulen', async () => {
  const config = loadConfig();
  if (config.env !== 'production') {
    const app = await createApp(config);
    await listen(app);
    startWorkers(app);
    app.userApi.log.info({ version: VERSION }, 'PostEulen gestartet (mit Verwaltung)');
    return app;
  }
  const part = await createUserPart(config);
  await listenUser(part);
  startUserWorkers(part);
  part.userApi.log.info({ version: VERSION }, 'PostEulen gestartet');
  return part;
});
