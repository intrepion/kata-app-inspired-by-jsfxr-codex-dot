const {mkdtempSync,copyFileSync,cpSync,readFileSync,writeFileSync,rmSync,realpathSync}=require('node:fs');
const {tmpdir}=require('node:os');const {resolve,join,dirname,basename,delimiter}=require('node:path');
const {execFileSync}=require('node:child_process');
const root=resolve(__dirname,'..','..'), temp=realpathSync(tmpdir()), work=mkdtempSync(join(temp,'sound-lab-coverage-'));
const pins=['typescript','istanbul-lib-instrument','istanbul-lib-coverage'].map(p=>dirname(dirname(require.resolve(p+'/package.json'))));
const env={...process.env,NODE_PATH:[...new Set(pins)].join(delimiter)};
try {
 for (const f of ['index.html','package.json','styles.css','favicon.svg','server.mjs'])copyFileSync(join(root,f),join(work,f));
 for (const d of ['src','tests'])cpSync(join(root,d),join(work,d),{recursive:true});
 for (const f of ['make-stage.cjs','app-check.mjs','merge-report.cjs'])copyFileSync(join(__dirname,f),join(work,f));
 const run=(args)=>execFileSync(process.execPath,args,{cwd:work,env,stdio:'inherit'});
 run(['make-stage.cjs']);run(['--test','stage/tests/synth.test.mjs']);run(['--test','app-check.mjs']);run(['merge-report.cjs']);
 const report=readFileSync(join(work,'stage','report.json'),'utf8');
 process.stdout.write(report);writeFileSync(join(__dirname,'coverage-report.json'),report);
} finally {
 const actual=realpathSync(work);
 if (actual!==work || dirname(actual)!==temp || !basename(actual).startsWith('sound-lab-coverage-')) throw new Error('Unexpected temp path');
 rmSync(work,{recursive:true,force:true});
}
