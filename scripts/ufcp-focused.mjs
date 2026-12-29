import { spawnSync } from 'node:child_process';
const suites = [
  ['ufcp-rev01a/model-smoke.cjs',11], ['ufcp-rev01b1/geography-smoke.cjs',11],
  ['ufcp-rev01b2/geology-smoke.cjs',10], ['ufcp-rev01b3/terrain-smoke.cjs',12],
  ['ufcp-rev01b4/cavern-smoke.cjs',13], ['ufcp-rev01b5/hydrology-smoke.cjs',17],
  ['ufcp-rev01b6/vertical-smoke.cjs',16], ['ufcp-rev01b7/environment-smoke.cjs',17],
  ['ufcp-rev01b8/ecology-smoke.cjs',19]
];
let total=0, failed=false;
for (const [file,minimum] of suites) {
  const p=spawnSync(process.execPath,[file],{encoding:'utf8',maxBuffer:16*1024*1024});
  process.stdout.write(p.stdout || ''); process.stderr.write(p.stderr || '');
  const passed=(p.stdout || '').split(/\r?\n/).filter(s=>s.startsWith('PASS ')).length;
  console.log(`SUITE ${file}: ${passed} PASS lines; expected >=${minimum}; exit ${p.status}`);
  total+=passed; if(p.status!==0 || p.error || passed<minimum) failed=true;
}
console.log(`Focused checks: ${total}; baseline 126; ${failed?'FAIL':'PASS'}`);
if(failed) process.exitCode=1;
