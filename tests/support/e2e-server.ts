import { spawn, type ChildProcess } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";

const E2E_BASE_URL = "http://localhost:3001";
const CLIENT_DIR = path.resolve(__dirname, "../..");
const NEXT_BIN = path.join(
  CLIENT_DIR,
  "node_modules/.bin",
  process.platform === "win32" ? "next.cmd" : "next",
);
const E2E_DIST_DIR = ".next-e2e";
const BUILD_ID_PATH = path.join(CLIENT_DIR, E2E_DIST_DIR, "BUILD_ID");
const E2E_API_URL = "http://127.0.0.1:8001/api/v1";

let server: ChildProcess | undefined;
let serverOutput = "";

function e2eEnv(): NodeJS.ProcessEnv {
  return {
    ...process.env,
    NEXT_DIST_DIR: E2E_DIST_DIR,
    // Baked into the client bundle at build time.
    NEXT_PUBLIC_API_URL: E2E_API_URL,
  };
}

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

function tail(text: string, max = 8000): string {
  return text.length > max ? text.slice(-max) : text;
}

/**
 * Production-build the e2e client into `.next-e2e` (via NEXT_DIST_DIR, so it
 * never collides with a normal `next dev` server's `.next`). The e2e API URL
 * is baked in at build time. Allows 180s for the first build and fails with
 * the build output tail on error or timeout.
 */
function runE2eBuild(): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(NEXT_BIN, ["build"], {
      cwd: CLIENT_DIR,
      env: e2eEnv(),
      stdio: ["ignore", "pipe", "pipe"],
      shell: process.platform === "win32",
    });

    let output = "";
    const collect = (chunk: Buffer) => {
      output = tail(output + chunk.toString());
    };
    child.stdout?.on("data", collect);
    child.stderr?.on("data", collect);

    const timer = setTimeout(() => {
      child.kill("SIGKILL");
      reject(
        new Error(
          `The e2e client build (next build, distDir=${E2E_DIST_DIR}) did not finish within 180s and was killed.\n${output}`,
        ),
      );
    }, 180_000);

    child.on("error", (error) => {
      clearTimeout(timer);
      reject(
        new Error(
          `Failed to start the e2e client build (${NEXT_BIN} build): ${error.message}\n${output}`,
        ),
      );
    });

    child.on("close", (code) => {
      clearTimeout(timer);
      if (code === 0) {
        resolve();
      } else {
        reject(
          new Error(
            `The e2e client build failed (exit ${code}).\n${output}`,
          ),
        );
      }
    });
  });
}

/**
 * Ensure the e2e client (production build on port 3001, e2e API on 8001) is
 * running. Reuses an already-running server; otherwise builds once if needed
 * (see `npm run test:e2e:build`) and starts `next start -p 3001`. Never
 * starts `next dev`, so it cannot collide with a normal dev server.
 */
export async function ensureE2eServer(): Promise<void> {
  if (await isClientUp()) {
    return;
  }

  if (!existsSync(BUILD_ID_PATH)) {
    await runE2eBuild();
  }

  serverOutput = "";
  server = spawn(NEXT_BIN, ["start", "-p", "3001"], {
    cwd: CLIENT_DIR,
    env: e2eEnv(),
    stdio: ["ignore", "pipe", "pipe"],
    detached: true,
    shell: process.platform === "win32",
  });
  const collect = (chunk: Buffer) => {
    serverOutput = tail(serverOutput + chunk.toString());
  };
  server.stdout?.on("data", collect);
  server.stderr?.on("data", collect);

  const deadline = Date.now() + 60_000;

  while (Date.now() < deadline) {
    if (await isClientUp()) {
      return;
    }

    if (server.exitCode !== null) {
      throw new Error(
        `The e2e client (next start -p 3001) exited early with code ${server.exitCode}. ` +
          `Rebuild it with: npm run test:e2e:build\n${serverOutput}`,
      );
    }

    await new Promise((resolve) => setTimeout(resolve, 1000));
  }

  throw new Error(
    `The e2e client did not start on ${E2E_BASE_URL} within 60s.\n${serverOutput}`,
  );
}

/** Stop the server started by {@link ensureE2eServer}, if any. */
export function stopE2eServer(): void {
  if (!server?.pid) {
    return;
  }

  if (process.platform === "win32") {
    // Kill the whole process tree so the Next server is released.
    spawn("taskkill", ["/F", "/T", "/PID", String(server.pid)], {
      stdio: "ignore",
    });
  } else {
    // The server was spawned detached, so it leads its own process group.
    try {
      process.kill(-server.pid, "SIGTERM");
    } catch {
      server.kill("SIGTERM");
    }
  }

  server = undefined;
}
