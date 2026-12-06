export const MAX_REPORT_BYTES = 5 * 1024 * 1024;
export const MAX_TESTS = 5000;
const MAX_LOG_CHARS = 128 * 1024;
const MAX_ID_CHARS = 200;
const VALID_STATUSES = new Set(['passed','failed','timeout','output_limit','missing_package','missing_dependency','rejected_package','setup_failed','launch_failed','interrupted','not_run_interrupted','total_limit','attention']);
function boundedString(value, field, max = MAX_LOG_CHARS) { if (value === undefined || value === null) return ''; if (typeof value !== 'string' || value.length > max) throw new Error(`Invalid or oversized ${field}.`); return value; }
export function normalizeReport(raw, source = 'Imported JSON', kind = 'imported') {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('Report must be a JSON object.');
  const key = Array.isArray(raw.tools) ? 'tools' : Array.isArray(raw.cases) ? 'cases' : kind === 'synthetic' && Array.isArray(raw.tests) ? 'tests' : null;
  if (!key) throw new Error('Expected a P05.1 tools[] or P05.2 cases[] report.');
  const input = raw[key]; if (input.length === 0 || input.length > MAX_TESTS) throw new Error('Report must contain 1–5000 test results.');
  const seen = new Set();
  const tests = input.map((item,index) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) throw new Error(`Test row ${index+1} is invalid.`);
    const id=boundedString(item.id,'test id',MAX_ID_CHARS).trim(), status=boundedString(item.status,'status',80).trim();
    if (!id || !status || !VALID_STATUSES.has(status)) throw new Error(`Test row ${index+1} has an unsupported id or status.`);
    if (seen.has(id)) throw new Error(`Duplicate test id: ${id}`); seen.add(id);
    const duration=item.duration_s===undefined||item.duration_s===null?null:item.duration_s;
    if (duration!==null&&(typeof duration!=='number'||!Number.isFinite(duration)||duration<0||duration>86400)) throw new Error(`Test row ${index+1} has an invalid duration.`);
    const exitCode=item.exit_code===undefined?null:item.exit_code;
    if (exitCode!==null&&(!Number.isInteger(exitCode)||!Number.isFinite(exitCode))) throw new Error(`Test row ${index+1} has an invalid exit code.`);
    const scope=boundedString(item.scope,'scope',160), outputHash=item.output_sha256===undefined||item.output_sha256===null?'':boundedString(item.output_sha256,'output hash',64);
    if (outputHash&&!/^[a-f0-9]{64}$/i.test(outputHash)) throw new Error(`Test row ${index+1} has an invalid output hash.`);
    return {id,status,duration_s:duration,exit_code:exitCode,scope,output_sha256:outputHash,stdout:boundedString(item.stdout,'stdout'),stderr:boundedString(item.stderr,'stderr'),detail:boundedString(item.detail,'diagnostic')};
  });
  return {source:boundedString(source,'source name',250),kind:kind==='synthetic'?'synthetic':'imported',version:boundedString(raw.version||raw.profile||'unknown','report version',100),status:boundedString(raw.status||'','report status',80),tests,importedAt:new Date().toISOString()};
}
export function parseReportText(text,source='Imported JSON') { if(typeof text!=='string'||new TextEncoder().encode(text).byteLength>MAX_REPORT_BYTES) throw new Error('Report exceeds the 5 MB import limit.'); let raw; try{raw=JSON.parse(text)}catch{throw new Error('The selected file is not valid JSON.')} return normalizeReport(raw,source,'imported'); }
export function summarize(report) { const counts={passed:0,failed:0,other:0,total:report?.tests?.length||0}; for(const t of report?.tests||[]){if(t.status==='passed')counts.passed++;else if(t.status==='failed')counts.failed++;else counts.other++;} return counts; }
export function compareReports(baseline,current) { const before=new Map(baseline.tests.map(t=>[t.id,t])),after=new Map(current.tests.map(t=>[t.id,t])); return [...new Set([...before.keys(),...after.keys()])].sort((a,b)=>a.localeCompare(b)).map(id=>{const left=before.get(id)||null,right=after.get(id)||null;let change='stable';if(!left)change='added';else if(!right)change=left.status==='passed'?'regression':'removed';else if(left.status==='passed'&&right.status!=='passed')change='regression';else if(left.status!==right.status)change='status-changed';else if(left.output_sha256&&right.output_sha256&&left.output_sha256!==right.output_sha256)change='evidence-changed';const durationDeltaSeconds=left&&right&&typeof left.duration_s==='number'&&typeof right.duration_s==='number'?Math.round((right.duration_s-left.duration_s+Number.EPSILON)*1e6)/1e6:null;return{id,baseline:left,current:right,change,durationDeltaSeconds,performanceChange:durationDeltaSeconds===null||durationDeltaSeconds===0?null:durationDeltaSeconds>0?'slower':'faster',removalReason:left&&!right&&left.status==='passed'?'test-removed':null};}); }
export function filterComparisons(rows,{query='',suite='',status=''}={}) { const q=query.trim().toLocaleLowerCase(); return rows.filter(row=>{if(suite&&row.id!==suite)return false;if(status&&(row.current?.status||'missing')!==status)return false;if(!q)return true;return [row.id,row.change,row.baseline?.status,row.current?.status,row.baseline?.scope,row.current?.scope,row.baseline?.stdout,row.baseline?.stderr,row.current?.stdout,row.current?.stderr,row.current?.detail].filter(Boolean).join(' ').toLocaleLowerCase().includes(q);}); }
export function neutralizeCsvText(value) { const text=String(value??'');if(/^[\u0000-\u0020\u007f]*[=+@-]/u.test(text)||/^[\u0000-\u001f\u007f]/u.test(text))return `'${text}`;return text; }
function csvCell(value,numeric=false) { const text=numeric&&typeof value==='number'&&Number.isFinite(value)?String(value):neutralizeCsvText(value);return `"${text.replaceAll('"','""')}"`; }
export function comparisonsToCsv(rows) { const header=['test_id','baseline_status','current_status','change','baseline_duration_s','current_duration_s','baseline_exit_code','current_exit_code'];const lines=[header.map(v=>csvCell(v)).join(',')];for(const row of rows)lines.push([csvCell(row.id),csvCell(row.baseline?.status||'missing'),csvCell(row.current?.status||'missing'),csvCell(row.change),csvCell(row.baseline?.duration_s??'',typeof row.baseline?.duration_s==='number'),csvCell(row.current?.duration_s??'',typeof row.current?.duration_s==='number'),csvCell(row.baseline?.exit_code??'',typeof row.baseline?.exit_code==='number'),csvCell(row.current?.exit_code??'',typeof row.current?.exit_code==='number')].join(','));return `${lines.join('\r\n')}\r\n`; }
export function exportPayload(baseline,current,comparisons) { return {format:'replaylab-comparison/1.0',generatedAt:new Date().toISOString(),sources:{baseline:baseline.source,current:current.source},summary:{baseline:summarize(baseline),current:summarize(current),regressions:comparisons.filter(r=>r.change==='regression').length,statusChanged:comparisons.filter(r=>r.change==='status-changed').length,evidenceChanged:comparisons.filter(r=>r.change==='evidence-changed').length},comparisons}; }
