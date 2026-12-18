// Scoring Model (agent "Scoring Model" §1-§8) as code: model validation,
// Findings Set validation, dimension scores, caps, weighting, the Security
// floor, the sparse-dimension rule, and the chat-only Scoring Worksheet.
import { DIMENSION_LABELS, LEVEL_TIERS } from './bank.mjs';

export const DIMENSION_IDS = ['security', 'performance', 'accessibility', 'architecture', 'maintainability', 'devops'];
const ID_BY_LABEL = Object.fromEntries(DIMENSION_LABELS.map((l) => [l, l.toLowerCase()]));
const SEVERITIES = ['Critical', 'High', 'Medium', 'Low'];
const STATUSES = ['Pass', 'Partial', 'Fail', 'Not Applicable'];
const SKIP_REASONS = ['skip-audit-level', 'skip-not-applicable', 'skip-out-of-scope-evidence', 'skip-indeterminate'];
const CONFIDENCES = ['High', 'Medium', 'Low'];

/** Scoring Model §1 validation. Returns a list of rule violations. */
export function validateModel(m) {
  const errs = [];
  if (!m || typeof m !== 'object') return ['model is not a JSON object'];
  const dims = Array.isArray(m.dimensions) ? m.dimensions : [];
  const ids = dims.map((d) => d && d.id);
  const sorted = [...ids].sort().join(',');
  if (sorted !== [...DIMENSION_IDS].sort().join(',')) {
    errs.push(`dimensions must contain exactly ${DIMENSION_IDS.join(', ')} once each (found: ${ids.join(', ') || 'none'})`);
  }
  for (const d of dims) {
    if (!Number.isInteger(d?.weight) || d.weight < 0) errs.push(`dimension "${d?.id}": weight must be a non-negative integer`);
  }
  const sum = dims.reduce((s, d) => s + (Number(d?.weight) || 0), 0);
  if (sum !== 100) errs.push(`weights must sum to exactly 100 (sum is ${sum})`);
  const f = m.deductions?.fail;
  if (!f) errs.push('deductions.fail is missing');
  else {
    for (const k of ['critical', 'high', 'medium', 'low']) if (!(f[k] > 0)) errs.push(`deductions.fail.${k} must be positive`);
    if (!(f.critical >= f.high && f.high >= f.medium && f.medium >= f.low)) errs.push('deductions.fail must be ordered critical >= high >= medium >= low');
  }
  const pm = m.deductions?.partialMultiplier;
  if (!(pm >= 0 && pm <= 1)) errs.push('deductions.partialMultiplier must be between 0 and 1');
  if (!(m.deductions?.normalizerPerQuestion > 0)) errs.push('deductions.normalizerPerQuestion must be positive');
  if (!Array.isArray(m.dimensionCaps)) errs.push('dimensionCaps must be an array');
  else for (const c of m.dimensionCaps) {
    if (!Number.isInteger(c?.minCriticalFindings) || c.minCriticalFindings < 1) errs.push('each dimensionCaps entry needs a positive integer minCriticalFindings');
    if (!(c?.maxScore >= 0 && c?.maxScore <= 10)) errs.push('each dimensionCaps entry needs a maxScore in 0-10');
  }
  if (!DIMENSION_IDS.includes(m.overallFloor?.dimension)) errs.push('overallFloor.dimension must name one of the six dimension ids');
  if (!(typeof m.overallFloor?.belowScore === 'number')) errs.push('overallFloor.belowScore must be a number');
  if (!(typeof m.overallFloor?.capOverallAt === 'number')) errs.push('overallFloor.capOverallAt must be a number');
  if (!Number.isInteger(m.minEvaluatedPerDimension) || m.minEvaluatedPerDimension < 1) errs.push('minEvaluatedPerDimension must be a positive integer');
  return errs;
}

function hasCitation(ev) {
  return ev && typeof ev.filePath === 'string' && ev.filePath.trim() !== '';
}
function isSearchRecord(ev) {
  return ev && typeof ev.search === 'string' && ev.search.trim() !== ''
    && typeof ev.scope === 'string' && ev.scope.trim() !== ''
    && Number.isInteger(ev.matches);
}

/**
 * Validates a Findings Set against the bank and the evidence rules
 * (Question Engine §3-§4). `forReport` additionally requires the
 * presentation fields every reported issue needs.
 */
export function validateFindings(fs, bank, { forReport = false } = {}) {
  const errors = [];
  const warnings = [];
  if (!fs || !Array.isArray(fs.findings)) return { errors: ['findings set has no "findings" array'], warnings };
  const skipped = Array.isArray(fs.skipped) ? fs.skipped : [];
  const level = fs.runMetadata?.auditLevel?.value ?? fs.runMetadata?.auditLevel;
  if (!LEVEL_TIERS[level]) errors.push(`runMetadata.auditLevel.value must be Low, Medium or High (found: ${JSON.stringify(level)})`);
  const allowed = LEVEL_TIERS[level] || [];

  const seen = new Map();
  const mark = (id, where) => {
    if (!bank.has(id)) { errors.push(`${where}: "${id}" is not a question ID in the bank`); return false; }
    if (seen.has(id)) { errors.push(`${id} appears twice (${seen.get(id)} and ${where})`); return false; }
    seen.set(id, where); return true;
  };

  for (const f of fs.findings) {
    const id = f?.questionId;
    if (!mark(id, 'findings')) continue;
    const q = bank.get(id);
    if (!STATUSES.includes(f.status)) { errors.push(`${id}: status must be one of ${STATUSES.join(', ')}`); continue; }
    if (f.dimension && f.dimension !== q.dimension) {
      warnings.push(`${id}: dimension "${f.dimension}" differs from the bank tag <${q.dimension}>; the bank tag was used`);
    }
    if (!allowed.includes(q.tier)) warnings.push(`${id} is ${q.tier}, above the ${level} level, but was run`);
    if (f.confidence !== undefined && !CONFIDENCES.includes(f.confidence)) errors.push(`${id}: confidence must be High, Medium or Low`);
    const evidence = Array.isArray(f.evidence) ? f.evidence : [];

    if (f.status === 'Fail' || f.status === 'Partial') {
      if (!SEVERITIES.includes(f.severity)) errors.push(`${id}: a ${f.status} needs severity ${SEVERITIES.join('/')}`);
      if (!evidence.some(hasCitation)) errors.push(`${id}: a ${f.status} needs at least one evidence entry with a filePath (a search record alone is not enough)`);
      else if (!evidence.some((e) => hasCitation(e) && e.lineRange)) warnings.push(`${id}: no evidence entry carries a lineRange`);
      if (forReport) {
        for (const k of ['title', 'description', 'businessImpact', 'effort', 'recommendation']) {
          if (typeof f[k] !== 'string' || !f[k].trim()) errors.push(`${id}: reported issues need a non-empty "${k}"`);
        }
      }
    } else if (f.status === 'Pass') {
      const ok = evidence.some((e) => hasCitation(e) || isSearchRecord(e));
      if (!ok) errors.push(`${id}: a Pass needs a filePath citation or a search record {search, scope, matches}`);
      for (const e of evidence) {
        if (e && 'search' in e && !isSearchRecord(e)) errors.push(`${id}: search record needs string "search", string "scope" and integer "matches"`);
        if (isSearchRecord(e) && e.matches !== 0 && !evidence.some(hasCitation)) {
          errors.push(`${id}: a search with ${e.matches} matches cannot support a Pass on its own; cite the matches you read`);
        }
      }
    }
  }
  for (const s of skipped) {
    const id = s?.questionId;
    if (!mark(id, 'skipped')) continue;
    if (!SKIP_REASONS.includes(s.reason)) errors.push(`${id}: skip reason must be one of ${SKIP_REASONS.join(', ')}`);
    const q = bank.get(id);
    if (s.reason === 'skip-audit-level' && allowed.includes(q.tier)) {
      errors.push(`${id} is ${q.tier}, inside the ${level} level, so it cannot be skip-audit-level`);
    }
  }
  const missing = [...bank.keys()].filter((id) => !seen.has(id));
  if (missing.length) errors.push(`${missing.length} bank question(s) are neither in findings nor skipped: ${missing.slice(0, 15).join(', ')}${missing.length > 15 ? ', …' : ''}`);
  return { errors, warnings };
}

const round1 = (x) => Math.round(x * 10 + 1e-9) / 10;
const roundHalfUp = (x) => Math.floor(x + 0.5 + 1e-9);

/** Scoring Model §2-§6. Assumes validateModel/validateFindings passed. */
export function computeScores(fs, model, bank) {
  const f = model.deductions.fail;
  const pm = model.deductions.partialMultiplier;
  const norm = model.deductions.normalizerPerQuestion;
  const caps = model.dimensionCaps;

  const dims = model.dimensions.map((d) => ({
    id: d.id, label: d.label || DIMENSION_LABELS[DIMENSION_IDS.indexOf(d.id)], weight: d.weight,
    evaluated: 0, pass: 0, partial: 0, fail: 0, notApplicable: 0,
    failBy: { Critical: 0, High: 0, Medium: 0, Low: 0 },
    partialBy: { Critical: 0, High: 0, Medium: 0, Low: 0 },
    penalty: 0, criticals: 0,
  }));
  const byId = Object.fromEntries(dims.map((d) => [d.id, d]));

  for (const fd of fs.findings) {
    const q = bank.get(fd.questionId);
    const d = byId[ID_BY_LABEL[q.dimension]];
    const sevKey = String(fd.severity || '').toLowerCase();
    switch (fd.status) {
      case 'Pass': d.pass++; d.evaluated++; break;
      case 'Not Applicable': d.notApplicable++; break;
      case 'Fail':
        d.fail++; d.evaluated++; d.failBy[fd.severity]++; d.penalty += f[sevKey];
        if (fd.severity === 'Critical') d.criticals++;
        break;
      case 'Partial':
        d.partial++; d.evaluated++; d.partialBy[fd.severity]++; d.penalty += f[sevKey] * pm;
        break;
    }
  }

  for (const d of dims) {
    d.penalty = Math.round(d.penalty * 1000) / 1000;
    d.raw = d.evaluated === 0 ? 10 : Math.max(0, round1(10 * (1 - Math.min(1, d.penalty / (norm * d.evaluated)))));
    const cap = caps.find((c) => d.criticals >= c.minCriticalFindings);
    d.cap = cap ? cap.maxScore : null;
    d.score = cap ? Math.min(d.raw, cap.maxScore) : d.raw;
    d.capped = cap ? d.score < d.raw : false;
    d.excluded = d.evaluated < model.minEvaluatedPerDimension;
  }

  const included = dims.filter((d) => !d.excluded);
  const incWeight = included.reduce((s, d) => s + d.weight, 0);
  const warnings = [];
  for (const d of dims) {
    d.effectiveWeight = d.excluded || incWeight === 0 ? 0 : (d.weight * 100) / incWeight;
    d.contribution = (d.score * d.effectiveWeight) / 100;
  }
  let weightedSum = dims.reduce((s, d) => s + d.contribution, 0);
  if (incWeight === 0) {
    warnings.push('Every dimension is below minEvaluatedPerDimension; the overall score is the unweighted mean of the six scores.');
    weightedSum = dims.reduce((s, d) => s + d.score, 0) / dims.length;
  }
  const beforeFloor = roundHalfUp(weightedSum * 10);
  const floorDim = byId[model.overallFloor.dimension];
  const floorBinds = floorDim.score < model.overallFloor.belowScore && beforeFloor > model.overallFloor.capOverallAt;
  const overall = floorBinds ? model.overallFloor.capOverallAt : beforeFloor;

  return { dimensions: dims, weightedSum, overallBeforeFloor: beforeFloor, floor: { dimension: floorDim.label, binds: floorBinds, belowScore: model.overallFloor.belowScore, capAt: model.overallFloor.capOverallAt, dimensionScore: floorDim.score }, overall, warnings };
}

/** Issues = Fail and Partial findings, the only ones the report lists. */
export function issueCounts(fs) {
  const c = { Critical: 0, High: 0, Medium: 0, Low: 0 };
  for (const f of fs.findings) if (f.status === 'Fail' || f.status === 'Partial') c[f.severity]++;
  return { ...c, total: c.Critical + c.High + c.Medium + c.Low };
}

/**
 * Findings the auditor must check before the report goes out: Low-confidence
 * Fail/Partial findings, anything listed in requiresHumanVerification, and
 * every skip-indeterminate question.
 */
export function verificationList(fs, bank) {
  const listed = new Set((fs.requiresHumanVerification || []).map((x) => (typeof x === 'string' ? x : x?.questionId)));
  const findings = fs.findings
    .filter((f) => ((f.status === 'Fail' || f.status === 'Partial') && f.confidence === 'Low') || listed.has(f.questionId))
    .map((f) => ({
      questionId: f.questionId,
      title: f.title || bank.get(f.questionId)?.text,
      status: f.status, severity: f.severity, confidence: f.confidence,
      where: (f.evidence || []).filter(hasCitation).map((e) => `${e.filePath}${e.lineRange ? ':' + e.lineRange : ''}`).join(', '),
      why: f.verificationNote || (f.evidence || []).map((e) => e.note).filter(Boolean)[0] || '',
    }));
  const indeterminate = (fs.skipped || []).filter((s) => s.reason === 'skip-indeterminate')
    .map((s) => ({ questionId: s.questionId, question: bank.get(s.questionId)?.text, detail: s.detail || '' }));
  return { findings, indeterminate };
}

const fmt = (n, dp = 1) => (Number.isInteger(n) && dp === 1 ? n.toFixed(1) : n.toFixed(dp));
const pct = (w) => (Number.isInteger(w) ? `${w}%` : `${w.toFixed(2)}%`);
const esc = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');

function describe(d) {
  const parts = [];
  for (const s of SEVERITIES) if (d.failBy[s]) parts.push(`${d.failBy[s]} ${s} Fail`);
  for (const s of SEVERITIES) if (d.partialBy[s]) parts.push(`${d.partialBy[s]} ${s} Partial`);
  return parts.join(', ') || 'none';
}

/** Scoring Model §8 worksheet plus the verification list, as Markdown. */
export function worksheetMarkdown(scores, fs, bank, verification) {
  const L = [];
  L.push('## Scoring Worksheet (auditor only, never in the report)', '');
  L.push('| Dimension | Evaluated | Pass | Issues | Penalty | Raw | Criticals | Capped | Weight | Contribution |');
  L.push('|---|---|---|---|---|---|---|---|---|---|');
  for (const d of scores.dimensions) {
    const capped = d.capped ? `**${fmt(d.score)}** (cap ${fmt(d.cap)})` : d.cap !== null ? `${fmt(d.score)} (cap ${fmt(d.cap)}, not binding)` : '—';
    const weight = d.excluded ? `~~${d.weight}%~~ excluded` : d.effectiveWeight !== d.weight ? `${d.weight}% → ${pct(d.effectiveWeight)}` : `${d.weight}%`;
    L.push(`| ${d.label} | ${d.evaluated} | ${d.pass} | ${describe(d)} | ${fmt(d.penalty, 2)} | ${fmt(d.raw)} | ${d.criticals} | ${capped} | ${weight} | ${d.contribution.toFixed(3)} |`);
  }
  L.push('');
  const terms = scores.dimensions.filter((d) => !d.excluded).map((d) => d.contribution.toFixed(3)).join(' + ');
  L.push(`Weighted sum: ${terms} = **${scores.weightedSum.toFixed(3)}**; × 10 = ${(scores.weightedSum * 10).toFixed(2)}, rounded half up to **${scores.overallBeforeFloor}**.`);
  const fl = scores.floor;
  L.push(fl.binds
    ? `${fl.dimension} floor: ${fl.dimension} scored ${fmt(fl.dimensionScore)} (< ${fmt(fl.belowScore)}), so the overall is capped at **${fl.capAt}**.`
    : `${fl.dimension} floor: ${fl.dimension} scored ${fmt(fl.dimensionScore)}, so the floor (< ${fmt(fl.belowScore)} caps at ${fl.capAt}) does not bind.`);
  const excl = scores.dimensions.filter((d) => d.excluded);
  if (excl.length) L.push(`Sparse-dimension rule: ${excl.map((d) => `${d.label} (${d.evaluated} evaluated)`).join(', ')} scored and shown but not weighted; remaining weights renormalized to 100.`);
  for (const w of scores.warnings) L.push(`Note: ${w}`);
  L.push('', `**Final Health Score: ${scores.overall} / 100**`, '');

  const rm = fs.runMetadata || {};
  const counts = {};
  for (const s of fs.skipped || []) counts[s.reason] = (counts[s.reason] || 0) + 1;
  L.push(`Questions: ${bank.size} in the bank; ${fs.findings.length} run; skipped ${Object.entries(counts).map(([k, v]) => `${k} ${v}`).join(', ') || 'none'}. Level: ${rm.auditLevel?.value ?? rm.auditLevel}.`, '');

  L.push('## Check these before sending the report', '');
  if (!verification.findings.length && !verification.indeterminate.length) {
    L.push('Nothing flagged: no Low-confidence issues and no indeterminate questions.');
  }
  if (verification.findings.length) {
    L.push('Low-confidence or flagged findings. They appear in the report at full weight; confirm or remove each one first:', '');
    L.push('| ID | Finding | Status | Severity | Where | Why it is uncertain |');
    L.push('|---|---|---|---|---|---|');
    for (const v of verification.findings) L.push(`| ${v.questionId} | ${esc(v.title)} | ${v.status} | ${v.severity ?? '—'} | ${esc(v.where)} | ${esc(v.why)} |`);
    L.push('');
  }
  if (verification.indeterminate.length) {
    L.push('Questions that could not be decided from the repository (not scored, not in the report):', '');
    for (const v of verification.indeterminate) L.push(`- ${v.questionId}: ${v.question}${v.detail ? ` (${v.detail})` : ''}`);
    L.push('');
  }
  return L.join('\n');
}
