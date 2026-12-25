const fs = require('node:fs');

const file = process.argv[2] ?? '.npm-audit.json';
if (!fs.existsSync(file)) {
  console.error('[security-audit] npm audit report was not produced.');
  process.exit(1);
}

let report;
try {
  report = JSON.parse(fs.readFileSync(file, 'utf8'));
} catch (error) {
  console.error('[security-audit] Could not parse npm audit report:', error.message);
  process.exit(1);
}

if (report.error) {
  console.error('[security-audit] npm audit failed:', JSON.stringify(report.error));
  process.exit(1);
}

const totals = report.metadata?.vulnerabilities ?? {};
console.log('[security-audit] totals:', JSON.stringify(totals));

for (const [name, item] of Object.entries(report.vulnerabilities ?? {})) {
  const via = (item.via ?? []).map((entry) =>
    typeof entry === 'string' ? entry : `${entry.name}: ${entry.title ?? entry.url ?? 'advisory'}`
  );
  console.log('[security-audit] finding:', JSON.stringify({
    name,
    severity: item.severity,
    isDirect: item.isDirect,
    range: item.range,
    nodes: item.nodes ?? [],
    effects: item.effects ?? [],
    via,
    fixAvailable: item.fixAvailable,
  }));
}

const total = Number(totals.total ?? 0);
if (total > 0) {
  console.error(`[security-audit] FAILED: ${total} dependency vulnerability/vulnerabilities found.`);
  process.exit(1);
}

console.log('[security-audit] PASSED: no dependency vulnerabilities found.');
