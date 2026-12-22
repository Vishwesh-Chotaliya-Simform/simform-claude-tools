#!/usr/bin/env node
// Computes the Health Score from a Findings Set and prints the Scoring
// Worksheet plus the "check before sending" list, for the auditor's chat.
//
//   node score.mjs --findings <findings.json> [--model <scoring-model.json>] [--json <out.json>]
//
// Exit codes: 0 ok, 1 validation failed (fix the findings or the model), 2 usage error.
import { writeFileSync } from 'node:fs';
import { DEFAULTS, parseArgs, readJson, runCli, UsageError } from './lib/common.mjs';
import { loadQuestionBank } from './lib/bank.mjs';
import { computeScores, issueCounts, validateFindings, validateModel, verificationList, worksheetMarkdown } from './lib/scoring.mjs';

runCli(async () => {
  const args = parseArgs();
  if (!args.findings || args.findings === true) throw new UsageError('--findings <path> is required');
  const modelPath = typeof args.model === 'string' ? args.model : DEFAULTS.scoringModel;

  const model = readJson(modelPath, 'scoring model');
  const modelErrors = validateModel(model);
  if (modelErrors.length) {
    process.stderr.write(`Scoring model ${modelPath} is invalid. Stop and report this; do not fall back to other weights:\n- ${modelErrors.join('\n- ')}\n`);
    return 1;
  }
  const bank = loadQuestionBank();
  const fs = readJson(args.findings, 'findings set');
  const { errors, warnings } = validateFindings(fs, bank);
  for (const w of warnings) process.stderr.write(`warning: ${w}\n`);
  if (errors.length) {
    process.stderr.write(`Findings set failed validation (${errors.length}). Fix these, then re-run:\n- ${errors.join('\n- ')}\n`);
    return 1;
  }
  const scores = computeScores(fs, model, bank);
  const verification = verificationList(fs, bank);
  process.stdout.write(worksheetMarkdown(scores, fs, bank, verification) + '\n');
  if (typeof args.json === 'string') {
    writeFileSync(args.json, JSON.stringify({ modelPath, scores, issues: issueCounts(fs), verification }, null, 2));
  }
  return 0;
});
