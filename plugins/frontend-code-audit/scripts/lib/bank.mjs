// Reads the Master Question Bank straight out of the agent definition, so the
// bank stays the single source of truth for IDs, tiers and dimension tags.
import { readFileSync } from 'node:fs';
import { DEFAULTS, UsageError } from './common.mjs';

const LINE = /^- `([A-Z0-9]+-\d+)` (.*?) — \*\*\[([^\]]+)\]\*\*.*?`\{(P[123])\}` `<(\w+)>`\s*$/;

export const DIMENSION_LABELS = ['Security', 'Performance', 'Accessibility', 'Architecture', 'Maintainability', 'DevOps'];

/**
 * @returns {Map<string, {id, text, bucket, tier, dimension, category, subsection}>}
 */
export function loadQuestionBank(agentPath = DEFAULTS.agent) {
  let text;
  try { text = readFileSync(agentPath, 'utf8'); }
  catch (e) { throw new UsageError(`Cannot read the question bank in ${agentPath}: ${e.code || e.message}`); }
  const start = text.indexOf('# Master Question Bank');
  const end = text.indexOf('# Question Engine Specification');
  if (start < 0 || end < 0) throw new UsageError(`Question bank headings not found in ${agentPath}`);

  const bank = new Map();
  let category = null;
  let subsection = null;
  for (const line of text.slice(start, end).split('\n')) {
    const h2 = line.match(/^## \d+\. (.+)$/);
    if (h2) { category = h2[1].trim(); subsection = null; continue; }
    const h3 = line.match(/^### (.+)$/);
    if (h3) { subsection = h3[1].trim(); continue; }
    if (!line.startsWith('- `')) continue;
    const m = line.match(LINE);
    if (!m) throw new UsageError(`Malformed question line in the bank: ${line.slice(0, 80)}`);
    const [, id, qText, bucket, tier, dimension] = m;
    if (!DIMENSION_LABELS.includes(dimension)) throw new UsageError(`${id}: unknown dimension <${dimension}>`);
    if (bank.has(id)) throw new UsageError(`Duplicate question ID in the bank: ${id}`);
    bank.set(id, { id, text: qText, bucket, tier, dimension, category, subsection });
  }
  if (bank.size === 0) throw new UsageError('The question bank parsed as empty');
  return bank;
}

export const LEVEL_TIERS = { Low: ['P1'], Medium: ['P1', 'P2'], High: ['P1', 'P2', 'P3'] };
