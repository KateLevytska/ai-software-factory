// Every Fastify route of a backend (calls <x>.get/post/put/patch/delete(path, [options], handler)):
// which request inputs the handler reads (body, query, params), whether its schema validates them,
// whether it has a response schema, and whether it checks the caller (a preHandler/onRequest, or
// an auth helper called in the handler). Text of the TypeScript AST, no type checking.
// usage: node api-routes.mjs <typescript dir> <backend src> > routes.json
import { createRequire } from 'node:module';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
const [tsDir, src] = process.argv.slice(2);
const ts = createRequire(join(tsDir, 'package.json'))('./lib/typescript.js');
const AUTH = /\b(require(Role|User|Principal|Admin|Auth|Session|Staff|Customer|Receptionist)\w*|authenticate\w*|authorize\w*|assertRole\w*|currentUser|readSession|sessionOf|requireSignedIn)\b/;
const walk = (d, o = []) => { for (const n of readdirSync(d)) { const f = join(d, n); statSync(f).isDirectory() ? (n !== 'node_modules' && walk(f, o)) : (/\.ts$/.test(n) && !/\.(spec|test)\.ts$/.test(n) && o.push(f)); } return o; };
const routes = [];
for (const file of walk(src)) {
  const text = readFileSync(file, 'utf8'); const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  const visit = node => {
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) && /^(get|post|put|patch|delete)$/.test(node.expression.name.text) && node.arguments.length >= 2) {
      const [pathArg] = node.arguments; const path = pathArg.getText(sf);
      if (ts.isStringLiteralLike(pathArg) || ts.isTemplateExpression(pathArg) || ts.isPropertyAccessExpression(pathArg) || ts.isIdentifier(pathArg)) {
        const options = node.arguments.length >= 3 ? node.arguments[1] : null; const handler = node.arguments[node.arguments.length - 1];
        const opt = options ? options.getText(sf) : ''; const body = handler.getText(sf);
        const schemaText = (opt.match(/schema\s*:([\s\S]*)/) || [])[1] || (/^\s*\{?\s*schema\b|^[A-Za-z_]+Schema|schema/.test(opt) ? opt : '');
        const uses = { body: /\b(request|req)\.body\b|\{[^}]*\bbody\b[^}]*\}\s*=\s*(request|req)\b/.test(body), query: /\b(request|req)\.query\b|\{[^}]*\bquery\b[^}]*\}\s*=\s*(request|req)\b/.test(body), params: /\b(request|req)\.params\b|\{[^}]*\bparams\b[^}]*\}\s*=\s*(request|req)\b/.test(body) };
        const validated = { body: /\bbody\s*:/.test(schemaText), query: /\bquerystring\s*:/.test(schemaText), params: /\bparams\s*:/.test(schemaText) };
        routes.push({ file: file.slice(src.length + 1), method: node.expression.name.text.toUpperCase(), path, uses, validated,
          response: /\bresponse\s*:/.test(schemaText), schemaRef: !!options && /schema|Schema/.test(opt),
          auth: /\b(preHandler|onRequest)\s*:/.test(opt) || AUTH.test(body) });
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
}
console.log(JSON.stringify(routes, null, 1));
