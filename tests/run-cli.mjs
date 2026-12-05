#!/usr/bin/env node
/**
 * Headless CLI test runner for CI (GitHub Actions / Node 20+).
 * Usage: node tests/run-cli.mjs
 */

import { runCompatibilityTests } from './suite.js';

const results = runCompatibilityTests();
const passed = results.filter((r) => r.pass).length;
const failed = results.filter((r) => !r.pass);

for (const r of results) {
  const icon = r.pass ? 'PASS' : 'FAIL';
  const detail = r.pass ? '' : ` -> ${r.error}`;
  console.log(`[${icon}] (${r.category}) ${r.name}${detail}`);
}

console.log(`\nSummary: ${passed}/${results.length} tests passed.`);
if (failed.length > 0) {
  process.exit(1);
}
