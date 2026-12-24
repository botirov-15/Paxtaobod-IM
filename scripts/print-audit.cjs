const fs = require('node:fs');

const file = '.npm-audit.json';
if (!fs.existsSync(file)) {
  console.log('[security-audit] npm audit report was not produced.');
  process.exit(0);
}

let report;
try {
  report = JSON.parse(fs.readFileSync(file, 'utf8'));
} catch (error) {
  console.log('[security-audit] Could not parse npm audit report:', error.message);
  process.exit(0);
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
