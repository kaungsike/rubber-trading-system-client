import { spawn, type ChildProcess } from "node:child_process";

const E2E_BASE_URL = "http://localhost:3001";

let server: ChildProcess | undefined;

async function isClientUp(): Promise<boolean> {
  try {
    const response = await fetch(E2E_BASE_URL, {
      signal: AbortSignal.timeout(2000),
    });

    return response.status < 500;
  } catch {
    return false;
  }
}

/**
 * Ensure the `dev:clean` client (port 3001, e2e API on 8001) is running.
 * Reuses an already-running server; otherwise starts one and remembers it so
 * {@link stopE2eServer} can terminate it.
 */
export async function ensureE2eServer(): Promise<void> {
  if (await isClientUp()) {
    return;
  }

  server = spawn("npm", ["run", "dev:clean"], {
    stdio: "ignore",
    detached: true,
    shell: process.platform === "win32",
  });

  const deadline = Date.now() + 180_000;

  while (Date.now() < deadline) {
    if (await isClientUp()) {
      return;
    }

    await new Promise((resolve) => setTimeout(resolve, 1000));
  }

  throw new Error(
    `The dev:clean client did not start on ${E2E_BASE_URL} within 180s.`,
  );
}

/** Stop the server started by {@link ensureE2eServer}, if any. */
export function stopE2eServer(): void {
  if (!server?.pid) {
    return;
  }

  // Kill the whole process tree so the Next dev server (and its lock) is
  // released for subsequent runs.
  spawn("taskkill", ["/F", "/T", "/PID", String(server.pid)], {
    stdio: "ignore",
  });

  server = undefined;
}