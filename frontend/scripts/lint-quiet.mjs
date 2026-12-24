// eslint that prints one line when all is well, else one line per problem (file:line:column, rule, message). Exit 1 on errors.
//   npm run lint:quiet -- [files or folders]     (default: src/lib src/knowledge scripts, as check:explorer)
import { relative, resolve } from 'node:path';
import { ESLint } from 'eslint';

const paths = process.argv.slice(2);
const results = await new ESLint().lintFiles(paths.length ? paths : ['src/lib', 'src/knowledge', 'scripts']);
let errors = 0, warnings = 0, bad = 0;
for (const r of results) {
  errors += r.errorCount; warnings += r.warningCount; bad += r.messages.length ? 1 : 0;
  for (const m of r.messages) console.log(`${relative(resolve('.'), r.filePath)}:${m.line || 0}:${m.column || 0}  ${m.severity === 2 ? 'error' : 'warning'}  ${m.ruleId || ''}  ${m.message}`);
}
console.log(errors + warnings ? `eslint: ${errors} error(s), ${warnings} warning(s) in ${bad} of ${results.length} files` : `eslint: 0 problems in ${results.length} files`);
process.exit(errors ? 1 : 0);
