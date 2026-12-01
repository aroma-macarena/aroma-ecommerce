/**
 * Builds the site for a Node.js host such as cPanel's «Setup Node.js App»
 * and packs it into aroma-cpanel.tar.gz: a self-contained server
 * (`server.js`) with its own node_modules, so the host only runs it.
 *
 * Public variables (NEXT_PUBLIC_*) are fixed at build time, so they come
 * from `.env.production.local`, never from the development `.env`. The
 * other variables (database, Clerk secret, R2...) are read when the server
 * runs: set them in the host's panel. No `.env` file goes in the package.
 */
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, readdirSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";

import { parse } from "dotenv";

const ENV_FILE = ".env.production.local";
const DIST_DIR = ".next-cpanel";
const ARCHIVE = "aroma-cpanel.tar.gz";

const root = process.cwd();
const standalone = path.join(root, DIST_DIR, "standalone");

function fail(message: string): never {
  console.error(`\n✗ ${message}\n`);
  process.exit(1);
}

function run(command: string, args: string[], env = process.env) {
  const result = spawnSync(command, args, { env, stdio: "inherit" });
  if (result.status !== 0) fail(`${command} ${args.join(" ")} failed.`);
}

if (!existsSync(ENV_FILE)) {
  fail(
    `Missing ${ENV_FILE}. Create it with the production values of the NEXT_PUBLIC_* variables in .env.example.`,
  );
}
const production = parse(readFileSync(ENV_FILE));

// Every public variable the app knows, as listed in .env.example.
const publicKeys = Object.keys(parse(readFileSync(".env.example"))).filter(
  (key) => key.startsWith("NEXT_PUBLIC_"),
);
const missing = publicKeys.filter((key) => !production[key]?.trim());
if (missing.length > 0) {
  fail(`${ENV_FILE} has no value for: ${missing.join(", ")}.`);
}
if (production.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY.startsWith("pk_test_")) {
  console.warn(
    "\n⚠ NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY is a Clerk development key (pk_test_).\n",
  );
}

rmSync(path.join(root, DIST_DIR), { recursive: true, force: true });
run("pnpm", ["exec", "next", "build"], {
  ...process.env,
  ...production,
  NODE_ENV: "production",
  NEXT_DIST_DIR: DIST_DIR,
  NEXT_STANDALONE: "true",
});

// server.js serves these itself, but the build leaves them out.
cpSync(path.join(root, "public"), path.join(standalone, "public"), {
  recursive: true,
});
cpSync(
  path.join(root, DIST_DIR, "static"),
  path.join(standalone, DIST_DIR, "static"),
  { recursive: true },
);

// The build copies the project's .env files; the host's panel sets the
// variables instead, so development credentials never reach the server.
for (const entry of readdirSync(standalone)) {
  if (entry.startsWith(".env")) {
    rmSync(path.join(standalone, entry), { force: true });
  }
}

// node_modules keeps pnpm's layout: packages linked by relative symlinks,
// which tar preserves. Following them instead breaks module resolution.
run("tar", ["-czf", ARCHIVE, "-C", standalone, "."]);

console.log(`
✓ ${ARCHIVE} is ready.

  1. Upload it to the application folder and extract it there.
  2. In «Setup Node.js App», set the startup file to server.js.
  3. Set the server variables (DATABASE_URL, CLERK_SECRET_KEY, R2_*...)
     in the panel, then restart the application.
`);
