#!/usr/bin/env node
// Evaluates a Configuration & Tooling Compliance checklist or an AI Tooling
// Readiness checklist against a repository, deterministically, using the
// shared detection rule shapes from the agent's "Checklist File Schema".
//
//   node checklist.mjs --kind config|ai-readiness --root <repo root> [--app <app dir, relative to root>]
//                      [--checklist <path>] [--discovery <discovery.json>] --out <result.json>
//
// Reads files only. Never writes outside --out.
import { existsSync, lstatSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { DEFAULTS, parseArgs, parseJsonc, readJson, runCli, stripComments, UsageError } from './lib/common.mjs';

const TYPES = new Set(['dependency', 'file-exists', 'package-json-field', 'json-field', 'file-contains', 'package-script', 'discovery-signal', 'ci-workflow-contains', 'all', 'any']);
// Discovery §6 ignore rules: never opened, counted or cited.
const IGNORED_DIRS = new Set(['node_modules', '.git', 'dist', 'build', 'out', '.next', '.angular', '.nx', '.turbo', '.cache', 'coverage', 'storybook-static', 'playwright-report']);
const CI_GLOBS = ['.github/workflows/*.yml', '.github/workflows/*.yaml', 'azure-pipelines.yml', '.gitlab-ci.yml', 'bitbucket-pipelines.yml', 'Jenkinsfile'];
const MAX_ENTRIES = 300000;
const MAX_FILE_BYTES = 2 * 1024 * 1024;

// ---------- schema validation ----------
function validateDetect(d, where, errs) {
  if (!d || typeof d !== 'object' || !TYPES.has(d.type)) { errs.push(`${where}: unknown or missing detect type ${JSON.stringify(d?.type)}`); return; }
  if (d.type === 'all' || d.type === 'any') {
    if (!Array.isArray(d.checks) || !d.checks.length) errs.push(`${where}: "${d.type}" needs a non-empty "checks" array`);
    else d.checks.forEach((c, i) => validateDetect(c, `${where}.checks[${i}]`, errs));
  }
  const need = { dependency: ['patterns'], 'file-exists': ['patterns'], 'package-json-field': ['path'], 'json-field': ['file', 'path'], 'file-contains': ['files', 'patterns'], 'package-script': ['scriptName'], 'discovery-signal': ['path'], 'ci-workflow-contains': ['patterns'] }[d.type] || [];
  for (const k of need) if (d[k] === undefined) errs.push(`${where}: "${d.type}" needs "${k}"`);
}

function validateChecklist(cl, kind) {
  const errs = [];
  const list = kind === 'config' ? cl?.items : cl?.categories;
  const key = kind === 'config' ? 'items' : 'categories';
  if (!Array.isArray(list) || !list.length) return [`checklist needs a non-empty "${key}" array`];
  const ids = new Set();
  list.forEach((it, i) => {
    const where = `${key}[${i}]${it?.id ? ` (${it.id})` : ''}`;
    for (const k of ['id', 'label', 'detect']) if (!it?.[k]) errs.push(`${where}: missing "${k}"`);
    if (it?.id && ids.has(it.id)) errs.push(`${where}: duplicate id`);
    ids.add(it?.id);
    if (kind === 'ai-readiness' && ![1, 2, 3, 4].includes(it?.tier)) errs.push(`${where}: tier must be 1, 2, 3 or 4`);
    if (it?.detect) validateDetect(it.detect, where, errs);
  });
  if (kind === 'ai-readiness') {
    const lv = Array.isArray(cl.levels) ? cl.levels.map((l) => l?.level).sort().join(',') : '';
    if (lv !== '0,1,2,3,4') errs.push('"levels" must describe exactly levels 0, 1, 2, 3 and 4');
    if (!list.some((c) => c.tier === 1)) errs.push('at least one tier-1 category (the instruction file) is required');
  }
  return errs;
}

// ---------- file access ----------
function globToRegex(glob) {
  let re = '';
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (c === '*' && glob[i + 1] === '*') {
      if (glob[i + 2] === '/') { re += '(?:.*/)?'; i += 2; } else { re += '.*'; i += 1; }
    } else if (c === '*') re += '[^/]*';
    else if (c === '?') re += '[^/]';
    else re += c.replace(/[.+^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp(`^${re}$`);
}
const hasGlob = (p) => /[*?]/.test(p);

class Repo {
  constructor(root, app) {
    this.root = root;
    this.appDir = app ? resolve(root, app) : root;
    this.bases = this.appDir === root ? [root] : [this.appDir, root];
    this.listings = new Map();
  }
  rel(abs) { return relative(this.root, abs).split(sep).join('/') || '.'; }
  /** All file and directory paths under base, relative to base, ignore rules applied. */
  list(base) {
    if (this.listings.has(base)) return this.listings.get(base);
    const out = [];
    const walk = (dir, prefix) => {
      let entries;
      try { entries = readdirSync(dir, { withFileTypes: true }); } catch { return; }
      for (const e of entries) {
        if (out.length >= MAX_ENTRIES) return;
        const relPath = prefix ? `${prefix}/${e.name}` : e.name;
        if (e.isDirectory()) {
          if (IGNORED_DIRS.has(e.name)) continue;
          out.push(relPath);
          walk(join(dir, e.name), relPath);
        } else if (e.isFile() || e.isSymbolicLink()) out.push(relPath);
      }
    };
    walk(base, '');
    this.listings.set(base, out);
    return out;
  }
  /** First base (app, then root) where the pattern matches; returns absolute paths. */
  find(pattern) {
    for (const base of this.bases) {
      if (!hasGlob(pattern)) {
        const p = join(base, pattern);
        if (existsSync(p) && !pattern.split('/').some((s) => IGNORED_DIRS.has(s))) return [p];
        continue;
      }
      const re = globToRegex(pattern);
      const hits = this.list(base).filter((r) => re.test(r)).map((r) => join(base, r));
      if (hits.length) return hits;
    }
    return [];
  }
  read(abs) {
    try {
      const st = lstatSync(abs);
      if (!st.isFile() || st.size > MAX_FILE_BYTES) return null;
      return readFileSync(abs, 'utf8');
    } catch { return null; }
  }
  packageJsons() {
    const out = [];
    for (const base of this.bases) {
      const p = join(base, 'package.json');
      const t = this.read(p);
      if (t === null) continue;
      try { out.push({ path: p, json: JSON.parse(t) }); } catch { /* unreadable package.json: not evidence */ }
    }
    return out;
  }
}

// ---------- JSON helpers ----------
const isNonEmpty = (v) => v !== undefined && v !== null && v !== ''
  && !(Array.isArray(v) && v.length === 0)
  && !(typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length === 0);

function getPaths(obj, segs, prefix = []) {
  if (!segs.length) return [{ value: obj, path: prefix }];
  if (obj === null || typeof obj !== 'object') return [];
  const [s, ...rest] = segs;
  if (s === '*') return Object.keys(obj).flatMap((k) => getPaths(obj[k], rest, [...prefix, k]));
  if (!(s in obj)) return [];
  return getPaths(obj[s], rest, [...prefix, s]);
}

function matchJsonPath(json, path, equals) {
  const hits = getPaths(json, path.split('.'));
  return hits.find((h) => (equals === undefined ? isNonEmpty(h.value) : h.value === equals));
}

/** json-field with tsconfig-style `extends`: the nearest definition wins. */
function resolveJsonField(repo, absFile, path, equals, seen = new Set()) {
  if (seen.has(absFile)) return { found: false };
  seen.add(absFile);
  const text = repo.read(absFile);
  if (text === null) return { found: false };
  let json;
  try { json = parseJsonc(text); } catch { return { found: false, note: `${repo.rel(absFile)} could not be parsed` }; }
  const own = getPaths(json, path.split('.'));
  const defined = own.filter((h) => h.value !== undefined);
  if (defined.length) {
    const hit = defined.find((h) => (equals === undefined ? isNonEmpty(h.value) : h.value === equals));
    return hit ? { found: true, evidence: `${repo.rel(absFile)}: ${hit.path.join('.')} = ${JSON.stringify(hit.value)}` } : { found: false };
  }
  const isTs = /(^|\/)tsconfig[^/]*\.json$/.test(absFile.split(sep).join('/'));
  if (!isTs || !json.extends) return { found: false };
  const parents = Array.isArray(json.extends) ? [...json.extends].reverse() : [json.extends];
  const notes = [];
  for (const ext of parents) {
    if (typeof ext !== 'string') continue;
    if (!ext.startsWith('.') && !isAbsolute(ext)) { notes.push(`extends "${ext}" (a package) was not followed`); continue; }
    let p = resolve(dirname(absFile), ext);
    if (!p.endsWith('.json') && !existsSync(p)) p += '.json';
    const r = resolveJsonField(repo, p, path, equals, seen);
    if (r.found) return r;
    if (r.note) notes.push(r.note);
  }
  return { found: false, note: notes.join('; ') || undefined };
}

function discoveryHas(discovery, path) {
  if (!discovery) return null;
  let cur = [discovery];
  for (const raw of path.split('.')) {
    const arr = raw.endsWith('[]');
    const key = arr ? raw.slice(0, -2) : raw;
    cur = cur.flatMap((o) => (o && typeof o === 'object' && key in o ? [o[key]] : []));
    if (arr) cur = cur.flatMap((v) => (Array.isArray(v) ? v : []));
  }
  const hit = cur.find((v) => Boolean(v) && isNonEmpty(v));
  return hit === undefined ? null : hit;
}

// ---------- detection ----------
function evaluate(d, ctx) {
  const { repo } = ctx;
  switch (d.type) {
    case 'dependency': {
      const pats = d.patterns.map((p) => (p.endsWith('/*') ? { prefix: p.slice(0, -1) } : { exact: p }));
      for (const pkg of repo.packageJsons()) {
        for (const field of ['dependencies', 'devDependencies']) {
          for (const name of Object.keys(pkg.json[field] || {})) {
            if (pats.some((p) => (p.exact ? name === p.exact : name.startsWith(p.prefix)))) {
              return { present: true, evidence: `${repo.rel(pkg.path)} ${field}: ${name}` };
            }
          }
        }
      }
      return { present: false, checked: `dependencies/devDependencies of ${repo.packageJsons().map((p) => repo.rel(p.path)).join(', ') || 'no package.json'} for ${d.patterns.join(', ')}` };
    }
    case 'file-exists': {
      for (const p of d.patterns) {
        const hits = repo.find(p);
        if (hits.length) return { present: true, evidence: repo.rel(hits[0]) + (hits.length > 1 ? ` (+${hits.length - 1} more)` : '') };
      }
      return { present: false, checked: `paths ${d.patterns.join(', ')}` };
    }
    case 'package-json-field': {
      for (const pkg of repo.packageJsons()) {
        const hit = matchJsonPath(pkg.json, d.path, d.equals);
        if (hit) return { present: true, evidence: `${repo.rel(pkg.path)}: ${hit.path.join('.')}` };
      }
      return { present: false, checked: `package.json field ${d.path}` };
    }
    case 'json-field': {
      const notes = [];
      for (const abs of repo.find(d.file)) {
        const r = resolveJsonField(repo, abs, d.path, d.equals);
        if (r.found) return { present: true, evidence: r.evidence };
        if (r.note) notes.push(r.note);
      }
      return { present: false, checked: `${d.file} field ${d.path}${d.equals !== undefined ? ` = ${JSON.stringify(d.equals)}` : ''}${notes.length ? ` (${notes.join('; ')})` : ''}` };
    }
    case 'file-contains': {
      for (const fp of d.files) {
        for (const abs of repo.find(fp)) {
          const text = repo.read(abs);
          if (text === null) continue;
          const code = stripComments(text);
          const pat = d.patterns.find((p) => code.includes(p));
          if (pat) {
            const line = code.slice(0, code.indexOf(pat)).split('\n').length;
            return { present: true, evidence: `${repo.rel(abs)}:${line} contains "${pat}"` };
          }
        }
      }
      return { present: false, checked: `${d.files.join(', ')} for ${d.patterns.join(', ')}` };
    }
    case 'package-script': {
      for (const pkg of repo.packageJsons()) {
        const s = pkg.json.scripts?.[d.scriptName];
        if (typeof s !== 'string' || !s.trim()) continue;
        if (d.excludePlaceholder && /no test specified/i.test(s)) continue;
        return { present: true, evidence: `${repo.rel(pkg.path)} scripts.${d.scriptName}: ${s.length > 60 ? s.slice(0, 57) + '...' : s}` };
      }
      return { present: false, checked: `package.json scripts.${d.scriptName}` };
    }
    case 'discovery-signal': {
      if (!ctx.discovery) { ctx.notes.add('discovery-signal checks evaluated as Missing because no --discovery file was given'); return { present: false, checked: `discovery ${d.path} (no discovery output given)` }; }
      const v = discoveryHas(ctx.discovery, d.path);
      return v === null ? { present: false, checked: `discovery ${d.path}` } : { present: true, evidence: `Repository discovery: ${d.path} = ${JSON.stringify(v)}` };
    }
    case 'ci-workflow-contains': {
      const files = [...new Set(CI_GLOBS.flatMap((g) => repo.find(g)))];
      for (const abs of files) {
        const text = repo.read(abs);
        if (text === null) continue;
        const pat = d.patterns.find((p) => text.includes(p));
        if (pat) {
          const line = text.slice(0, text.indexOf(pat)).split('\n').length;
          return { present: true, evidence: `${repo.rel(abs)}:${line} contains "${pat}"` };
        }
      }
      return { present: false, checked: `${files.length} CI file(s) for ${d.patterns.join(', ')}` };
    }
    case 'all': {
      const ev = [];
      const checked = [];
      let ok = true;
      for (const c of d.checks) {
        const r = evaluate(c, ctx);
        if (r.present) ev.push(r.evidence); else { ok = false; checked.push(r.checked); }
      }
      return ok ? { present: true, evidence: ev.join('; ') } : { present: false, checked: checked.join('; ') };
    }
    case 'any': {
      const checked = [];
      for (const c of d.checks) {
        const r = evaluate(c, ctx);
        if (r.present) return r;
        checked.push(r.checked);
      }
      return { present: false, checked: checked.join('; ') };
    }
  }
  throw new UsageError(`unsupported detect type ${d.type}`);
}

// AI Tooling Readiness "Level Model": fixed logic; the JSON only relabels levels.
function readinessLevel(results, levels) {
  const tierPresent = (t) => results.filter((r) => r.tier === t && r.status === 'Present').length;
  const instruction = tierPresent(1) > 0;
  const tool = tierPresent(2) > 0;
  const t3 = tierPresent(3);
  const t4 = tierPresent(4);
  let value = 0;
  if (instruction) {
    if (t3 >= 2 && t4 >= 1) value = 4;
    else if (t3 >= 2) value = 3;
    else if (tool || t3 >= 1 || t4 >= 1) value = 2;
    else value = 1;
  }
  const meta = levels.find((l) => l.level === value) || {};
  const notes = [];
  if (!instruction && (tool || t3 || t4)) notes.push('AI tooling artifacts present without a root instruction file');
  return { level: { value, name: meta.name ?? String(value), summary: meta.summary ?? '' }, notes };
}

runCli(async () => {
  const a = parseArgs();
  const kind = a.kind;
  if (kind !== 'config' && kind !== 'ai-readiness') throw new UsageError('--kind must be "config" or "ai-readiness"');
  if (typeof a.root !== 'string') throw new UsageError('--root <repository root> is required');
  if (typeof a.out !== 'string') throw new UsageError('--out <result.json> is required');
  const root = resolve(a.root);
  if (!existsSync(root)) throw new UsageError(`--root does not exist: ${root}`);
  const bundled = kind === 'config' ? DEFAULTS.configChecklist : DEFAULTS.aiChecklist;
  const clPath = resolve(typeof a.checklist === 'string' ? a.checklist : bundled);
  const cl = readJson(clPath, 'checklist');
  const errs = validateChecklist(cl, kind);
  if (errs.length) {
    process.stderr.write(`Checklist ${clPath} fails schema validation. Stop and report this; do not fall back to the default checklist:\n- ${errs.join('\n- ')}\n`);
    return 1;
  }
  const repo = new Repo(root, typeof a.app === 'string' && a.app !== '.' ? a.app : '');
  if (!existsSync(repo.appDir)) throw new UsageError(`--app does not exist under the root: ${repo.appDir}`);
  const ctx = { repo, discovery: typeof a.discovery === 'string' ? readJson(a.discovery, 'discovery output') : null, notes: new Set() };

  const source = { path: clPath, isCustom: clPath !== resolve(bundled) };
  let result;
  if (kind === 'config') {
    const results = cl.items.map((it) => {
      const r = evaluate(it.detect, ctx);
      return { id: it.id, label: it.label, status: r.present ? 'Present' : 'Missing', evidence: r.present ? r.evidence : null, remediation: r.present ? null : (it.remediation ?? null), checked: r.present ? undefined : r.checked };
    });
    result = { checklistSource: source, results, summary: { present: results.filter((r) => r.status === 'Present').length, total: results.length } };
  } else {
    const categories = cl.categories.map((c) => {
      const r = evaluate(c.detect, ctx);
      return { id: c.id, tier: c.tier, label: c.label, status: r.present ? 'Present' : 'Missing', evidence: r.present ? r.evidence : null, checked: r.present ? undefined : r.checked };
    });
    const { level, notes } = readinessLevel(categories, cl.levels);
    result = { checklistSource: source, level, categories, notes };
  }
  const internalNotes = [...ctx.notes];
  if (internalNotes.length) result.internalNotes = internalNotes;
  writeFileSync(a.out, JSON.stringify(result, null, 2));

  // Short chat summary.
  if (kind === 'config') {
    process.stdout.write(`Configuration & Tooling Compliance: ${result.summary.present} of ${result.summary.total} present (${source.isCustom ? 'custom' : 'bundled'} checklist ${clPath})\n`);
    for (const r of result.results) process.stdout.write(`  ${r.status === 'Present' ? '+' : '-'} ${r.label}: ${r.evidence ?? 'missing'}\n`);
  } else {
    process.stdout.write(`AI Tooling Readiness: Level ${result.level.value} (${result.level.name})\n`);
    for (const c of result.categories) process.stdout.write(`  ${c.status === 'Present' ? '+' : '-'} [T${c.tier}] ${c.label}: ${c.evidence ?? 'missing'}\n`);
  }
  for (const n of internalNotes) process.stdout.write(`note: ${n}\n`);
  return 0;
});
