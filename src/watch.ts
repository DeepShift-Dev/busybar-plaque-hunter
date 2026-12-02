// Reads the app's settings when it starts and again every few seconds, so a change made in the BUSY Bar's web page
// shows without a restart.
import manifest from "./appmeta/manifest.json";
import { settings } from "./bar.ts";
import { type Config, readConfig } from "./config.ts";
import { createTimer } from "./timer.ts";

/** How often the settings are read again: a change made in the web page shows within 5 s on every screen. */
const SETTINGS_EVERY_MS = 4000;

export interface ConfigWatch {
  stop(): void;
}

/**
 * Reads the settings now and every few seconds, and hands each reading to `use`. A failure is reported once, not
 * every few seconds while the bar does not answer, and the watching goes on.
 */
export function watchConfig(use: (config: Config) => void, report: (err: unknown) => void): ConfigWatch {
  const timer = createTimer();
  let failing = false;
  let stopped = false;
  const read = (): void => {
    settings(manifest.id)
      .then(
        (values) => {
          failing = false;
          if (!stopped) use(readConfig(values));
        },
        (err: unknown) => {
          if (!failing) report(err);
          failing = true;
        },
      )
      .catch(report)
      // Whatever happened, the next reading is planned: one failure must not end the watching.
      .then(() => {
        if (!stopped) timer.start(SETTINGS_EVERY_MS, read);
      });
  };
  read();
  return {
    stop(): void {
      stopped = true;
      timer.cancel();
    },
  };
}
