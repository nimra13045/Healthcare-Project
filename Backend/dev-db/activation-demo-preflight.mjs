// Prepared replacement for .temp/demo/preflight.mjs after explicit targeted sync.
// Existing PowerShell launcher performs listener, executable, ACL and DPAPI checks.
import { fileURLToPath } from 'node:url';
import { runActivation } from '../application-activation-build/database/application-activation-cli.js';
const backend=fileURLToPath(new URL('../../',import.meta.url));
try { await runActivation(backend,'startup'); }
catch(e) { console.error(JSON.stringify({operation:'activation-demo-preflight',result:'FAIL; STOP',errorType:e.name}));process.exitCode=1; }
