import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";

// The API lives beside the client; `php artisan e2e:reset --env=e2e` restores
// the fixed e2e dataset the write projects mutate. `--force` is deliberately
// not passed: `e2e:reset` defines no such option (its internal
// `migrate:fresh` already runs with `--force`), and Laravel would error on
// the unknown option. Safety stays in the API command itself, which refuses
// unless DB_DATABASE ends with "_e2e" and APP_ENV=e2e.
const API_DIR = path.resolve(__dirname, "../../../rubber-trading-system-api");

export function resetE2eDatabase(): void {
  if (!existsSync(path.join(API_DIR, "artisan"))) {
    throw new Error(
      `API directory not found at ${API_DIR} (expected the API repo beside the client repo).`,
    );
  }

  const result = spawnSync(
    "php",
    ["artisan", "e2e:reset", "--env=e2e", "--no-interaction"],
    {
      cwd: API_DIR,
      encoding: "utf8",
      // Closed stdin plus --no-interaction: the command can never block
      // waiting for a prompt inside a Playwright worker.
      stdio: ["ignore", "pipe", "pipe"],
      shell: process.platform === "win32",
      timeout: 60_000,
      killSignal: "SIGKILL",
    },
  );

  const output = `${result.stdout ?? ""}\n${result.stderr ?? ""}`.trim();

  if (result.error) {
    const timedOut =
      (result.error as NodeJS.ErrnoException).code === "ETIMEDOUT";
    throw new Error(
      `Failed to run "php artisan e2e:reset --env=e2e --no-interaction" in ${API_DIR}: ` +
        `${result.error.message}` +
        (timedOut
          ? " (timed out after 60s and was killed; is MySQL running and the rubber_shop_e2e database created?)"
          : "") +
        (output ? `\nOutput:\n${output}` : ""),
    );
  }

  if (result.status !== 0) {
    throw new Error(
      `"php artisan e2e:reset --env=e2e --no-interaction" failed (exit ${result.status}) in ` +
        `${API_DIR}:\n${output}`,
    );
  }
}
