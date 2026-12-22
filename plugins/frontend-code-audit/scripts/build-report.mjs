#!/usr/bin/env node
// Builds the client-facing HTML report from the fixed template. The agent
// supplies data only (findings, narrative content, checklist results); every
// number in the report is computed here, with the same code as score.mjs, so
// the report and the Scoring Worksheet can never disagree.
//
//   node build-report.mjs --findings <findings.json> --content <content.json> --out <report.html>
//                         [--model <scoring-model.json>] [--compliance <config-result.json>]
//                         [--ai-readiness <ai-result.json>]
//
// If --out exists, the audit date is appended (_YYYY-MM-DD, then _2, _3, ...).
// The final path is printed as the last line of stdout.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname, join, resolve } from 'node:path';
import { DEFAULTS, parseArgs, readJson, runCli, UsageError } from './lib/common.mjs';
import { loadQuestionBank } from './lib/bank.mjs';
import { computeScores, issueCounts, validateFindings, validateModel } from './lib/scoring.mjs';

const TOKEN = '__REPORT_DATA__';
const SEVERITY_ORDER = { Critical: 0, High: 1, Medium: 2, Low: 3 };
const HOURS = { hour: 1, hr: 1, day: 8, week: 40, month: 160 };

/** "4 hours", "2-3 days", "1 week", "1-2 months" -> {min,max} in hours. */
export function parseEffort(s) {
  const m = String(s).trim().toLowerCase().match(/^(\d+(?:\.\d+)?)(?:\s*[-–]\s*(\d+(?:\.\d+)?))?\s*(hour|hr|day|week|month)s?$/);
  if (!m) return null;
  const lo = Number(m[1]);
  const hi = m[2] ? Number(m[2]) : lo;
  if (hi < lo) return null;
  return { min: lo * HOURS[m[3]], max: hi * HOURS[m[3]] };
}

function totalEffort(issues) {
  let min = 0;
  let max = 0;
  for (const f of issues) { const e = parseEffort(f.effort); min += e.min; max += e.max; }
  if (max === 0) return { label: 'None', minWeeks: 0, maxWeeks: 0 };
  const lo = Math.max(1, Math.round(min / 40));
  const hi = Math.max(lo, Math.round(max / 40));
  return { label: lo === hi ? `${lo} week${lo === 1 ? '' : 's'}` : `${lo}-${hi} weeks`, minWeeks: lo, maxWeeks: hi };
}

function validateContent(c, compliance, ai) {
  const errs = [];
  const str = (v) => typeof v === 'string' && v.trim() !== '';
  const md = c?.metadata || {};
  for (const k of ['projectName', 'clientName', 'department', 'auditDate']) if (!str(md[k])) errs.push(`content.metadata.${k} is required`);
  if (!str(c?.techStack)) errs.push('content.techStack is required (one line, e.g. "Next.js 16.1 · App Router · TypeScript · Tailwind CSS")');
  if (!Array.isArray(c?.topActions) || c.topActions.length < 3 || c.topActions.length > 5) errs.push('content.topActions needs 3-5 entries');
  else c.topActions.forEach((t, i) => {
    if (!str(t?.title)) errs.push(`content.topActions[${i}].title is required`);
    if (!parseEffort(t?.effort)) errs.push(`content.topActions[${i}].effort "${t?.effort}" must look like "4 hours", "2-3 days", "1 week" or "1-2 months"`);
  });
  if (!Array.isArray(c?.strengths)) errs.push('content.strengths must be an array');
  else c.strengths.forEach((s, i) => { if (!str(s?.title) || !str(s?.detail)) errs.push(`content.strengths[${i}] needs title and detail`); });
  for (const p of ['phase0', 'phase1', 'phase2', 'phase3']) {
    const list = c?.roadmap?.[p];
    if (!Array.isArray(list)) errs.push(`content.roadmap.${p} must be an array`);
    else list.forEach((it, i) => {
      if (!str(it?.title)) errs.push(`content.roadmap.${p}[${i}].title is required`);
      if (it?.effort !== undefined && !parseEffort(it.effort)) errs.push(`content.roadmap.${p}[${i}].effort "${it.effort}" is not a recognized effort`);
    });
  }
  for (const k of ['immediate', 'shortTerm', 'longTerm']) {
    if (!Array.isArray(c?.recommendations?.[k]) || c.recommendations[k].some((x) => !str(x))) errs.push(`content.recommendations.${k} must be an array of strings`);
  }
  if (!str(c?.recommendedPriority)) errs.push('content.recommendedPriority is required');
  if (compliance && !Array.isArray(compliance.results)) errs.push('--compliance file has no "results" array (use checklist.mjs output)');
  if (ai && (!ai.level || !Array.isArray(ai.categories))) errs.push('--ai-readiness file is not checklist.mjs output');
  return errs;
}

/** JSON that is safe inside <script type="application/json">. */
export function safeJson(data) {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
}

function availablePath(out, date) {
  if (!existsSync(out)) return out;
  const ext = extname(out);
  const stem = join(dirname(out), basename(out, ext));
  const dated = `${stem}_${date}${ext}`;
  if (!existsSync(dated)) return dated;
  for (let i = 2; ; i++) {
    const p = `${stem}_${date}_${i}${ext}`;
    if (!existsSync(p)) return p;
  }
}

runCli(async () => {
  const a = parseArgs();
  for (const k of ['findings', 'content', 'out']) if (typeof a[k] !== 'string') throw new UsageError(`--${k} <path> is required`);
  const modelPath = typeof a.model === 'string' ? a.model : DEFAULTS.scoringModel;
  const model = readJson(modelPath, 'scoring model');
  const mErr = validateModel(model);
  if (mErr.length) { process.stderr.write(`Scoring model ${modelPath} is invalid:\n- ${mErr.join('\n- ')}\n`); return 1; }

  const bank = loadQuestionBank();
  const fs = readJson(a.findings, 'findings set');
  const content = readJson(a.content, 'report content');
  const compliance = typeof a.compliance === 'string' ? readJson(a.compliance, 'compliance result') : null;
  const ai = typeof a['ai-readiness'] === 'string' ? readJson(a['ai-readiness'], 'AI readiness result') : null;

  const { errors, warnings } = validateFindings(fs, bank, { forReport: true });
  errors.push(...validateContent(content, compliance, ai));
  const issues = fs.findings.filter((f) => f.status === 'Fail' || f.status === 'Partial');
  for (const f of issues) if (f.effort && !parseEffort(f.effort)) errors.push(`${f.questionId}: effort "${f.effort}" must look like "4 hours", "2-3 days", "1 week" or "1-2 months"`);
  for (const w of warnings) process.stderr.write(`warning: ${w}\n`);
  if (errors.length) { process.stderr.write(`Report not built; fix these (${errors.length}) and re-run:\n- ${errors.join('\n- ')}\n`); return 1; }

  const scores = computeScores(fs, model, bank);
  const counts = issueCounts(fs);
  const effort = totalEffort(issues);
  const generatedOn = new Date().toISOString().slice(0, 10);

  const dimOrder = ['Security', 'Performance', 'Accessibility', 'Architecture', 'Maintainability', 'DevOps'];
  const findingsByDimension = dimOrder.map((label) => ({
    dimension: label,
    findings: issues
      .filter((f) => bank.get(f.questionId).dimension === label)
      .sort((x, y) => SEVERITY_ORDER[x.severity] - SEVERITY_ORDER[y.severity]
        || (x.status === y.status ? 0 : x.status === 'Fail' ? -1 : 1)
        || x.questionId.localeCompare(y.questionId))
      .map((f) => ({
        title: f.title, severity: f.severity, partial: f.status === 'Partial', effort: f.effort,
        description: f.description, businessImpact: f.businessImpact, recommendation: f.recommendation,
        evidence: (f.evidence || []).filter((e) => e && e.filePath).map((e) => ({ filePath: e.filePath, lineRange: e.lineRange || '', snippet: e.snippet || '', note: e.note || '' })),
      })),
  })).filter((g) => g.findings.length);

  const md = content.metadata;
  const metadata = {
    projectName: md.projectName, clientName: md.clientName, department: md.department, auditDate: md.auditDate,
    auditor: md.auditor || 'Simform Solutions',
    confidentialityNotice: md.confidentialityNotice || null,
  };
  const data = {
    schema: 1,
    metadata,
    originalMetadata: { ...metadata },
    generatedOn,
    techStack: content.techStack,
    health: {
      overall: scores.overall,
      dimensions: scores.dimensions.map((d) => ({ label: d.label, score: d.score })),
    },
    issues: counts,
    effort: effort.label,
    topActions: content.topActions,
    findingsByDimension,
    strengths: content.strengths,
    compliance: compliance ? { results: compliance.results.map((r) => ({ label: r.label, status: r.status, evidence: r.evidence, remediation: r.remediation })) } : null,
    aiReadiness: ai ? { level: ai.level, categories: ai.categories.map((c) => ({ label: c.label, tier: c.tier, status: c.status, evidence: c.evidence })), notes: ai.notes || [] } : null,
    roadmap: content.roadmap,
    recommendations: content.recommendations,
    recommendedPriority: content.recommendedPriority,
  };

  const template = readFileSync(DEFAULTS.template, 'utf8');
  const parts = template.split(TOKEN);
  if (parts.length !== 2) throw new UsageError(`Template must contain ${TOKEN} exactly once (found ${parts.length - 1})`);
  const html = parts[0] + safeJson(data) + parts[1];

  const out = availablePath(resolve(a.out), md.auditDate && /^\d{4}-\d{2}-\d{2}$/.test(md.auditDate) ? md.auditDate : generatedOn);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, html);
  process.stdout.write(`Health Score ${scores.overall}/100 · ${counts.total} issues (${counts.Critical} Critical, ${counts.High} High, ${counts.Medium} Medium, ${counts.Low} Low) · effort ${effort.label}\n`);
  process.stdout.write(`${out}\n`);
  return 0;
});
