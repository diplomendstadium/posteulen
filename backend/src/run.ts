/** Start and orderly end of a server process (`main.ts`, `main-panel.ts`). */
import { StartupError } from './app.ts';
import { SecretsError } from './secrets.ts';

export function run(name: string, start: () => Promise<{ close(): Promise<void> }>): void {
  start()
    .then((part) => {
      let closing = false;
      const shutdown = (): void => {
        if (closing) return;
        closing = true;
        void part.close().finally(() => process.exit(0));
      };
      process.on('SIGTERM', shutdown);
      process.on('SIGINT', shutdown);
    })
    .catch((error: unknown) => {
      if (error instanceof StartupError || error instanceof SecretsError)
        console.error(`${name} kann nicht starten: ${error.message}`);
      else
        console.error(
          `${name} kann nicht starten:`,
          error instanceof Error ? error.message : error,
        );
      process.exit(1);
    });
}
