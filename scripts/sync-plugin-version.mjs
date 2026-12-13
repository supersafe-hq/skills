#!/usr/bin/env node
// Keeps package.json's version in sync across .claude-plugin/plugin.json,
// .claude-plugin/marketplace.json, and claude-plugins/usage-band/.claude-plugin/plugin.json.
// With --check it changes nothing and exits 1 if any version differs.

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const repo = join(dirname(fileURLToPath(import.meta.url)), "..");
const check = process.argv.includes("--check");
const { version } = JSON.parse(readFileSync(join(repo, "package.json"), "utf8"));

const targets = [
  {
    label: ".claude-plugin/plugin.json",
    path: join(repo, ".claude-plugin", "plugin.json"),
    read: (json) => [json.version],
  },
  {
    label: ".claude-plugin/marketplace.json",
    path: join(repo, ".claude-plugin", "marketplace.json"),
    read: (json) => json.plugins.map((p) => p.version),
  },
  {
    label: "claude-plugins/usage-band/.claude-plugin/plugin.json",
    path: join(repo, "claude-plugins", "usage-band", ".claude-plugin", "plugin.json"),
    read: (json) => [json.version],
  },
];

let failed = false;

for (const { label, path, read } of targets) {
  const source = readFileSync(path, "utf8");
  const currents = read(JSON.parse(source));

  if (currents.every((v) => v === version)) {
    console.log(`${label} version is ${version} (already in sync)`);
    continue;
  }

  if (check) {
    console.error(
      `${label} version is ${currents.join(", ")}, package.json is ${version}. Run \`npm run sync-plugin-version\`.`,
    );
    failed = true;
    continue;
  }

  const updated = source.replaceAll(/("version"\s*:\s*")[^"]*(")/g, `$1${version}$2`);
  if (!read(JSON.parse(updated)).every((v) => v === version)) {
    console.error(`Could not sync version fields in ${label}.`);
    process.exit(1);
  }

  writeFileSync(path, updated);
  console.log(`${label} version ${currents.join(", ")} -> ${version}`);
}

if (failed) process.exit(1);
