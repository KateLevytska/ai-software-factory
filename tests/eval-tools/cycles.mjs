import madge from 'madge';
const [root, dir, tsconfig] = process.argv.slice(2);
process.chdir(root);
const res = await madge(dir, { fileExtensions: ['ts'], tsConfig: tsconfig, excludeRegExp: [/\.(spec|test)\.ts$/],
  detectiveOptions: { ts: { skipTypeImports: true }, es6: { skipTypeImports: true }, tsx: { skipTypeImports: true } } });
const c = res.circular(); console.log(JSON.stringify({ modules: Object.keys(res.obj()).length, cycles: c }));
