/**
 * Builds the site for a Node.js host such as cPanel's «Setup Node.js App»
 * and packs it into aroma-cpanel.tar.gz: a self-contained server
 * (`server.js`) with its own node_modules, so the host only runs it.
 *
 * Public variables (NEXT_PUBLIC_*) are fixed at build time, so they come
 * from `.env.production.local`, never from the development `.env`. The
 * other variables (database, Clerk secret, R2...) are read when the server
 * runs: set them in the host's panel. No `.env` file goes in the package.
 *
 * The build runs in a copy of the project with a flat node_modules, without
 * pnpm's symlinks: cPanel's Node.js runner (CloudLinux with LiteSpeed)
 * resolves modules without following them, so a package that needs them
 * fails to start.
 */
import { spawnSync } from "node:child_process";
import {
  appendFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";

import { parse } from "dotenv";

const ENV_FILE = ".env.production.local";
const DIST_DIR = ".next-cpanel";
const ARCHIVE = "aroma-cpanel.tar.gz";

const root = process.cwd();
// Outside the repository: inside it, Next would take the repository's own
// lockfile as the project root and trace its pnpm node_modules.
const build = path.join(os.tmpdir(), "aroma-cpanel-build");
const standalone = path.join(build, DIST_DIR, "standalone");

function fail(message: string): never {
  console.error(`\n✗ ${message}\n`);
  process.exit(1);
}

function run(
  command: string,
  args: string[],
  {
    cwd = root,
    env = process.env,
  }: { cwd?: string; env?: NodeJS.ProcessEnv } = {},
) {
  const result = spawnSync(command, args, { cwd, env, stdio: "inherit" });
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

// The project as it is on disk, uncommitted changes included, without
// ignored files: no node_modules, builds or development .env files.
rmSync(build, { recursive: true, force: true });
mkdirSync(build);
const files = spawnSync(
  "git",
  ["ls-files", "-z", "--cached", "--others", "--exclude-standard"],
  { cwd: root, encoding: "utf8" },
);
if (files.status !== 0) fail("git ls-files failed.");
for (const file of files.stdout.split("\0").filter(Boolean)) {
  // Deleted but not yet committed.
  if (!existsSync(path.join(root, file))) continue;
  cpSync(path.join(root, file), path.join(build, file), { recursive: true });
}

appendFileSync(
  path.join(build, "pnpm-workspace.yaml"),
  "\n# Flat node_modules for the cPanel package.\nnodeLinker: hoisted\n",
);
run("pnpm", ["install", "--frozen-lockfile"], { cwd: build });
run("pnpm", ["exec", "next", "build"], {
  cwd: build,
  env: {
    ...process.env,
    ...production,
    // The database module requires a URL when it loads, but the build makes
    // no query: every page renders on request. The server reads the real one.
    DATABASE_URL: "postgresql://build:build@build.invalid/build",
    NODE_ENV: "production",
    NEXT_DIST_DIR: DIST_DIR,
    NEXT_STANDALONE: "true",
  },
});

// server.js serves these itself, but the build leaves them out.
cpSync(path.join(build, "public"), path.join(standalone, "public"), {
  recursive: true,
});
cpSync(
  path.join(build, DIST_DIR, "static"),
  path.join(standalone, DIST_DIR, "static"),
  { recursive: true },
);

// The host's panel sets the variables, so no .env file ships.
for (const entry of readdirSync(standalone)) {
  if (entry.startsWith(".env")) {
    rmSync(path.join(standalone, entry), { force: true });
  }
}

// Turbopack still links some server packages under a hashed alias (such as
// pg-1234abcd -> node_modules/pg). Copy each one in its place, since the
// host would not follow the link either.
const links = spawnSync("find", [standalone, "-type", "l"], {
  encoding: "utf8",
});
for (const link of links.stdout.split("\n").filter(Boolean)) {
  const target = realpathSync(link);
  rmSync(link);
  cpSync(target, link, { recursive: true, dereference: true });
}

run("tar", ["-czf", ARCHIVE, "-C", standalone, "."]);

console.log(`
✓ ${ARCHIVE} is ready.

  1. Upload it to the application folder and extract it there.
  2. In «Setup Node.js App», set the startup file to server.js.
  3. Set the server variables (DATABASE_URL, CLERK_SECRET_KEY, R2_*...)
     in the panel, then restart the application.
`);
