import { readFileSync } from 'node:fs';
import { lintPrompts } from '../shared/src/engine/promptLint';

const raw: unknown = JSON.parse(readFileSync(new URL('../shared/data/prompts.json', import.meta.url), 'utf8'));
const report = lintPrompts(raw);
console.log(`Prompts: ${report.total} total`);
for (const [vibe, count] of Object.entries(report.perVibe)) console.log(`  ${vibe.padEnd(11)} ${count}`);
if (report.errors.length) {
  console.error(`\n${report.errors.length} problem(s):`);
  for (const e of report.errors) console.error(`  - ${e}`);
  process.exit(1);
}
console.log('\nAll prompt checks passed.');
