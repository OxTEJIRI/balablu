#!/usr/bin/env node
// Runs the realm tests and JSON.parses every API response they print.
import { execSync } from 'node:child_process';
const out = execSync('sh scripts/test.sh -v -run TestAPI', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
const lines = out.split('\n').filter((l) => l.startsWith('APIJSON '));
if (!lines.length) { console.error(out); process.exit(1); }
for (const l of lines) JSON.parse(l.slice(8));
console.log(`ok: ${lines.length} API responses are valid JSON`);
