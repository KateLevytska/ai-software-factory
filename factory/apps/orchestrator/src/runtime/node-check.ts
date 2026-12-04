// The first import of main.ts, so it runs before anything else (run-3, case 8): the
// orchestrator restarts itself on a suitable Node when started on an old one, and puts
// that Node first in PATH for the gates, the agents and Product preview.
import { ensureNode } from '../../../../tools/node-runtime.mjs';

ensureNode('The Factory');
