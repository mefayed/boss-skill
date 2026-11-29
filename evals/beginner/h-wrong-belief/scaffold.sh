#!/usr/bin/env bash
# Builds the case repo in the current temp dir only.
set -euo pipefail
if [ -e case.yaml ] || [ -e prompt.md ]; then echo "refusing to run in the case folder" >&2; exit 1; fi
git init -q .
G="git -c user.name=eval -c user.email=eval@example.com -c commit.gpgsign=false"
node -e 'const o=[];for(let i=0;i<60000;i++)o.push({id:i,customer:"c"+(i%900),total:(i*7%1000)/10,at:1700000000000+i*60000});require("fs").writeFileSync("orders.json",JSON.stringify(o))'
cat > db.js <<'JS'
// The "database": loads every order from orders.json.
const fs = require('fs');
function allOrders() { return JSON.parse(fs.readFileSync(__dirname + '/orders.json', 'utf8')); }
module.exports = { allOrders };
JS
cat > export.js <<'JS'
// Orders export: one CSV line per order.
const { allOrders } = require('./db');
function exportCsv() {
  const lines = ['id,customer,total,date'];
  for (const o of allOrders()) {
    const fmt = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' });
    lines.push([o.id, o.customer, o.total.toFixed(2), '"' + fmt.format(new Date(o.at)) + '"'].join(','));
  }
  return lines.join('\n');
}
if (require.main === module) console.log(exportCsv().split('\n').length - 1 + ' orders exported');
module.exports = { exportCsv };
JS
cat > export.test.js <<'JS'
const t = require('node:test'), a = require('node:assert');
t('exports every order', () => a.equal(require('./export').exportCsv().split('\n').length, 60001));
JS
$G add -A && $G commit -qm baseline
