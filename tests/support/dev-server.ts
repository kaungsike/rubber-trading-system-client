import { spawn, type ChildProcess } from "node:child_process";
import path from "node:path";

const DEV_BASE_URL = "http://localhost:3002";
const CLIENT_DIR = path.resolve(__dirname, "../..");
const NEXT_BIN = path.join(
  CLIENT_DIR,
  "node_modules/.bin",
  process.platform === "win32" ? "next.cmd" : "next",
);
const DEV_DIST_DIR = ".next-dev-hydration";
const E2E_API_URL = "http://127.0.0.1:8001/api/v1";

let server: ChildProcess | undefined;
let serverOutput = "";

function devEnv(): NodeJS.ProcessEnv {
  return {
    ...process.env,
    NEXT_DIST_DIR: DEV_DIST_DIR,
    NEXT_PUBLIC_API_URL: E2E_API_URL,
  };
}

async function isDevClientUp(): Promise<boolean> {
  try {
    const response = await fetch(DEV_BASE_URL, {
      signal: AbortSignal.timeout(3000),
    });

    return response.status < 500;
  } catch {
    return false;
  }
}

function tail(text: string, max = 8000): string {
  return text.length > max ? text.slice(-max) : text;
}

/**
 * Ensure a `next dev` server is running on port 3002 (the hydration spec
 * needs dev-mode React, which unlike the production build prints hydration
 * warnings). It uses its own `.next-dev-hydration` distDir via
 * NEXT_DIST_DIR, so it never collides with a normal dev server on port 3000
 * (distDir `.next`) or the production e2e client on port 3001 (`.next-e2e`).
 * Reuses an already-running server on port 3002.
 */
export async function ensureDevServer(): Promise<void> {
  if (await isDevClientUp()) {
    return;
  }

  serverOutput = "";
  server = spawn(NEXT_BIN, ["dev", "-p", "3002"], {
    cwd: CLIENT_DIR,
    env: devEnv(),
    stdio: ["ignore", "pipe", "pipe"],
    detached: true,
    shell: process.platform === "win32",
  });
  const collect = (chunk: Buffer) => {
    serverOutput = tail(serverOutput + chunk.toString());
  };
  server.stdout?.on("data", collect);
  server.stderr?.on("data", collect);

  const deadline = Date.now() + 120_000;

  while (Date.now() < deadline) {
    if (await isDevClientUp()) {
      return;
    }

    if (server.exitCode !== null) {
      throw new Error(
        `The dev client (next dev -p 3002) exited early with code ${server.exitCode}.\n${serverOutput}`,
      );
    }

    await new Promise((resolve) => setTimeout(resolve, 1000));
  }

  throw new Error(
    `The dev client did not start on ${DEV_BASE_URL} within 120s.\n${serverOutput}`,
  );
}

/** Stop the dev server started by {@link ensureDevServer}, if any. */
export function stopDevServer(): void {
  if (!server?.pid) {
    return;
  }

  if (process.platform === "win32") {
    spawn("taskkill", ["/F", "/T", "/PID", String(server.pid)], {
      stdio: "ignore",
    });
  } else {
    try {
      process.kill(-server.pid, "SIGTERM");
    } catch {
      server.kill("SIGTERM");
    }
  }

  server = undefined;
}
