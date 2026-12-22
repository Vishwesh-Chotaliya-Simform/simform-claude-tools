// Shared helpers for the frontend-code-audit scripts. Node 18+, no dependencies.
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Absolute path of the plugin directory (the parent of scripts/). */
export const PLUGIN_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');

export const DEFAULTS = {
  scoringModel: resolve(PLUGIN_DIR, 'checklists', 'frontend-scoring-model.json'),
  configChecklist: resolve(PLUGIN_DIR, 'checklists', 'frontend-config-checklist.json'),
  aiChecklist: resolve(PLUGIN_DIR, 'checklists', 'frontend-ai-readiness-checklist.json'),
  template: resolve(PLUGIN_DIR, 'templates', 'report.html'),
  agent: resolve(PLUGIN_DIR, 'agents', 'frontend-code-audit-generator.md'),
};

/** Parses `--key value` pairs and bare `--flag`s. */
export function parseArgs(argv = process.argv.slice(2)) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) throw new UsageError(`Unexpected argument: ${a}`);
    const key = a.slice(2);
    const next = argv[i + 1];
    if (next === undefined || next.startsWith('--')) out[key] = true;
    else { out[key] = next; i++; }
  }
  return out;
}

export class UsageError extends Error {}

/** Reads and parses a JSON file, naming the file in any error. */
export function readJson(path, what = 'JSON file') {
  let text;
  try { text = readFileSync(path, 'utf8'); }
  catch (e) { throw new UsageError(`Cannot read ${what} at ${path}: ${e.code || e.message}`); }
  try { return JSON.parse(text); }
  catch (e) { throw new UsageError(`${what} at ${path} is not valid JSON: ${e.message}`); }
}

/**
 * Parses JSON that may contain // and block comments and trailing commas
 * (tsconfig, angular.json). Strings are respected, so "http://x" survives.
 */
export function parseJsonc(text) {
  return JSON.parse(stripTrailingCommas(stripComments(text, { keepStrings: true })));
}

/**
 * Removes JS/JSON-style comments while leaving string literals intact.
 * Template literals are treated as strings. Regex literals are not
 * detected, which is acceptable for config files.
 */
export function stripComments(text) {
  let out = '';
  let i = 0;
  const n = text.length;
  while (i < n) {
    const c = text[i];
    const d = text[i + 1];
    if (c === '"' || c === "'" || c === '`') {
      const q = c;
      out += c; i++;
      while (i < n && text[i] !== q) {
        if (text[i] === '\\') { out += text[i] + (text[i + 1] ?? ''); i += 2; continue; }
        out += text[i]; i++;
      }
      if (i < n) { out += text[i]; i++; }
    } else if (c === '/' && d === '/') {
      while (i < n && text[i] !== '\n') i++;
    } else if (c === '/' && d === '*') {
      i += 2;
      while (i < n && !(text[i] === '*' && text[i + 1] === '/')) i++;
      i += 2;
    } else if (c === '#' && (i === 0 || text[i - 1] === '\n') ) {
      // YAML/shell-style full-line comment; harmless for JSON, useful for CI files.
      while (i < n && text[i] !== '\n') i++;
    } else { out += c; i++; }
  }
  return out;
}

function stripTrailingCommas(text) {
  // Only outside strings: walk again.
  let out = '';
  let inStr = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inStr) {
      out += c;
      if (c === '\\') { out += text[i + 1] ?? ''; i++; }
      else if (c === '"') inStr = false;
      continue;
    }
    if (c === '"') { inStr = true; out += c; continue; }
    if (c === ',') {
      let j = i + 1;
      while (j < text.length && /\s/.test(text[j])) j++;
      if (text[j] === '}' || text[j] === ']') continue;
    }
    out += c;
  }
  return out;
}

/** Runs a CLI main(), printing UsageErrors cleanly and exiting non-zero. */
export async function runCli(main) {
  try {
    const code = await main();
    process.exitCode = code ?? 0;
  } catch (e) {
    if (e instanceof UsageError) {
      process.stderr.write(`ERROR: ${e.message}\n`);
      process.exitCode = 2;
    } else {
      process.stderr.write(`ERROR (unexpected): ${e.stack || e}\n`);
      process.exitCode = 3;
    }
  }
}

// A reader that stops early (`| head`) closes the pipe; that is not an error.
process.stdout.on('error', (e) => { if (e.code !== 'EPIPE') throw e; });

const [major] = process.versions.node.split('.').map(Number);
if (major < 18) {
  process.stderr.write(`ERROR: Node.js 18 or newer is required (found ${process.versions.node}).\n`);
  process.exit(2);
}
