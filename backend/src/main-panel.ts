/** The process of the admin panel and the bots control centre (posteulen-panel.service). */
import { VERSION } from '@posteulen/shared/version.ts';
import { createPanelPart, listenPanel, startPanelWorkers } from './app.ts';
import { loadConfig } from './config.ts';
import { run } from './run.ts';

run('PostEulen (Verwaltung)', async () => {
  const part = await createPanelPart(loadConfig());
  await listenPanel(part);
  startPanelWorkers(part);
  part.adminApi.log.info({ version: VERSION }, 'PostEulen (Verwaltung) gestartet');
  return part;
});
