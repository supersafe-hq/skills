#!/usr/bin/env node
// Parses every SKILL.md's frontmatter with `yaml`, the parser the `skills`
// installer uses, so a skill that would be skipped on install fails here first.
// Also checks that every skill directory matches its frontmatter `name` and is
// listed in `.claude-plugin/plugin.json`.
import { readFileSync, readdirSync } from "node:fs";
import { basename, dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { parseDocument } from "yaml";

const root = fileURLToPath(new URL("..", import.meta.url));

function* skillFiles(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* skillFiles(path);
    else if (entry.name === "SKILL.md") yield path;
  }
}

const failures = [];
const discoveredDirs = new Set();

for (const file of skillFiles(join(root, "skills"))) {
  const where = relative(root, file);
  const relDir = "./" + relative(root, dirname(file)).replaceAll("\\", "/");
  const folderName = basename(dirname(file));
  discoveredDirs.add(relDir);

  const match = readFileSync(file, "utf8").match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) {
    failures.push(`${where}: no frontmatter block`);
    continue;
  }
  const doc = parseDocument(match[1], { strict: true, uniqueKeys: true });
  if (doc.errors.length > 0) {
    failures.push(`${where}: ${doc.errors[0].message.split("\n")[0]}`);
    continue;
  }
  const data = doc.toJS();
  for (const key of ["name", "description"]) {
    if (typeof data?.[key] !== "string" || data[key].trim() === "") {
      failures.push(`${where}: missing \`${key}\``);
    }
  }
  if (typeof data?.name === "string" && data.name !== folderName) {
    failures.push(`${where}: frontmatter name \`${data.name}\` does not match folder \`${folderName}\``);
  }
}

const pluginJson = JSON.parse(
  readFileSync(join(root, ".claude-plugin", "plugin.json"), "utf8"),
);
const listedDirs = new Set(pluginJson.skills ?? []);

for (const dir of discoveredDirs) {
  if (!listedDirs.has(dir)) {
    failures.push(`.claude-plugin/plugin.json: missing skill \`${dir}\``);
  }
}
for (const dir of listedDirs) {
  if (!discoveredDirs.has(dir)) {
    failures.push(`.claude-plugin/plugin.json: listed skill \`${dir}\` has no SKILL.md`);
  }
}

if (failures.length > 0) {
  console.error(failures.join("\n"));
  console.error(
    `\n${failures.length} skill validation error(s). Quote any YAML value containing ": " or starting with a YAML indicator character.`,
  );
  process.exit(1);
}

console.log(`All ${discoveredDirs.size} SKILL.md files and plugin.json entries are valid.`);
