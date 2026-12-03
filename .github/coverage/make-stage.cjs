const fs=require('node:fs'),ts=require('typescript'),{createInstrumenter}=require('istanbul-lib-instrument');
fs.mkdirSync('stage/src',{recursive:true});fs.mkdirSync('stage/tests',{recursive:true});
for(const n of ['src/app','src/synth','server']){
 const isTs=n!=='server',file=n+(isTs?'.ts':'.mjs'),i=createInstrumenter({esModules:true,parserPlugins:isTs?['typescript']:[]});
 const code=i.instrumentSync(fs.readFileSync(file,'utf8'),file);fs.writeFileSync('stage/'+n+(isTs?'.js':'.mjs'),isTs?ts.transpileModule(code,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText:code);
 fs.writeFileSync('stage/'+n+'.json',JSON.stringify(i.lastFileCoverage()));
}
const src=fs.readFileSync('tests/synth.test.mjs','utf8');
fs.writeFileSync('stage/tests/synth.test.mjs',src+`\nimport {after} from 'node:test';import fs from 'node:fs';after(()=>fs.writeFileSync('stage/model-tests.json',JSON.stringify(globalThis.__coverage__)));\n`);
