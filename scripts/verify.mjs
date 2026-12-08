import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const errors = [];

function check(cond, msg) {
  if (!cond) errors.push(msg);
}

const requiredFiles = [
  'workflows/smart-factory-ai-assistant.json',
  'database/schema.sql',
  'samples/sample-production-data.csv',
  'README.md',
  'LICENSE',
];

for (const rel of requiredFiles) {
  check(fs.existsSync(path.join(root, rel)), `Missing required file: ${rel}`);
}

// Parse & structurally verify workflow JSON
const wfPath = path.join(root, 'workflows/smart-factory-ai-assistant.json');
const wfRaw = fs.readFileSync(wfPath, 'utf8');
let wf = null;
try {
  wf = JSON.parse(wfRaw);
} catch (err) {
  errors.push(`Invalid JSON in workflows/smart-factory-ai-assistant.json: ${err.message}`);
}

if (wf) {
  check(Array.isArray(wf.nodes) && wf.nodes.length >= 20, 'Workflow should contain expected nodes');
  check(wf.active === false, 'Exported template workflow should have active: false');
  check(!wf.id && !wf.versionId && !wf.meta, 'Workflow should not include instance id, versionId, or meta fields');

  const nodeNames = new Set(wf.nodes.map((n) => n.name));
  for (const node of wf.nodes) {
    check(!node.credentials, `Node "${node.name}" still contains bound credentials`);
  }

  for (const [source, outputs] of Object.entries(wf.connections || {})) {
    check(nodeNames.has(source), `Connection source node missing: ${source}`);
    for (const groups of Object.values(outputs)) {
      for (const list of groups) {
        for (const edge of list) {
          check(nodeNames.has(edge.node), `Connection target node missing: ${edge.node}`);
        }
      }
    }
  }
}

// Sanitization scan across public files
const textFiles = [
  'workflows/smart-factory-ai-assistant.json',
  'database/schema.sql',
  'samples/sample-production-data.csv',
  'README.md',
];

const forbiddenPatterns = [
  { re: /YUeRrFDNJIxte4Ak|WxfyaFZiaud6UiMp|6m9HpKMmimBFyqOR|CAkaKciXmWvFYbSM/g, label: 'original n8n credential ID' },
  { re: /1WZ922QTgSTi1zGe7CILX3Cw8ybJ0hsps/g, label: 'original Google Drive folder ID' },
  { re: /85b63864d5eddfb35b26e3f4c8ba25d467a22f36ef80df794091739904255ff7/g, label: 'original n8n instanceId' },
  { re: /sk-[A-Za-z0-9]{20,}/g, label: 'API key' },
  { re: /C:\\Users\\/gi, label: 'local Windows user path' },
  { re: /aiBuilderAssisted/g, label: 'builder metadata flag' },
];

for (const rel of textFiles) {
  const content = fs.readFileSync(path.join(root, rel), 'utf8');
  for (const { re, label } of forbiddenPatterns) {
    if (re.test(content)) {
      errors.push(`Forbidden pattern (${label}) found in ${rel}`);
    }
  }
}

if (errors.length > 0) {
  console.error('Verification FAILED:');
  for (const e of errors) console.error(' -', e);
  process.exit(1);
}

console.log(`Verification PASSED: ${wf.nodes.length} nodes, all connections valid, zero secrets or instance metadata.`);
