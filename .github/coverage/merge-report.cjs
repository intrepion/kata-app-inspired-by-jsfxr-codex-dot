const fs=require('node:fs'),C=require('istanbul-lib-coverage'),A=require('node:assert/strict'),cp=require('node:child_process');
const files=['src/app','src/synth','server'],cov=C.createCoverageMap({});
for(const f of files)cov.addFileCoverage(require('./stage/'+f+'.json'));
function merge(data){for(const [f,entry] of Object.entries(data))for(const k of ['statementMap','branchMap','fnMap'])A.deepEqual(entry[k],cov.fileCoverageFor(f).data[k]);cov.merge(data);}
(async()=>{
 merge(require('./stage/model-tests.json'));merge(require('./stage/ui.json'));
 fs.writeFileSync('stage/server-preload.cjs',"const S=require('node:http').Server;const listen=S.prototype.listen;S.prototype.listen=function(...a){this.once('listening',()=>process.send(this.address().port));return listen.apply(this,a)};process.on('message',()=>process.send(JSON.parse(JSON.stringify(globalThis.__coverage__))));");
 for(const f of ['index.html','styles.css','favicon.svg'])fs.copyFileSync(f,'stage/'+f);
 const child=cp.fork('server.mjs',[],{cwd:'stage',execArgv:['--require','./server-preload.cjs'],stdio:['ignore','ignore','inherit','ipc'],env:{...process.env,PORT:'0'}});
 const wait=()=>new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('preview timeout')),5000);child.once('message',v=>{clearTimeout(timer);resolve(v)})});
 try{const port=await wait();for(const [path,local] of [['/','index.html'],['/styles.css','styles.css'],['/src/app.js','src/app.js'],['/favicon.svg','favicon.svg']]){const r=await fetch('http://127.0.0.1:'+port+path);A.equal(r.status,200);A.deepEqual(Buffer.from(await r.arrayBuffer()),fs.readFileSync('stage/'+local));}const base='http://127.0.0.1:'+port;
 const head=await fetch(base+'/',{method:'HEAD'});
 A.equal(head.status,200);A.match(head.headers.get('content-type'),/text\/html/);A.equal(await head.text(),'');
 const post=await fetch(base+'/',{method:'POST'});
 A.equal(post.status,405);A.equal(post.headers.get('allow'),'GET, HEAD');
 const missing=await fetch(base+'/missing-sound.wav');
 A.equal(missing.status,404);A.equal(await missing.text(),'Not found');
 const got=wait();child.send('coverage');merge(await got);}finally{child.kill();}
 const rep={scope:cov.files(),total:cov.getCoverageSummary().toJSON(),files:Object.fromEntries(cov.files().map(n=>[n,cov.fileCoverageFor(n).toSummary().toJSON()]))};fs.writeFileSync('stage/report.json',JSON.stringify(rep,null,2)+'\n');console.log(rep.total.lines,rep.total.statements,rep.total.branches);
})().catch(e=>{console.error(e);process.exitCode=1});
