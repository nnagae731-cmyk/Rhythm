// Generated evidence only. Usage: node scripts/vision-audit.cjs <output-directory>
const fs=require('node:fs'),path=require('node:path'),{performance}=require('node:perf_hooks');
const {root,load}=require('./vision-runtime.cjs'),g=load('features/vision/geometry'),{auditGeometry}=load('features/vision/geometryAudit'),{puzzleScene}=load('features/vision/scene');
const out=path.resolve(process.argv[2]||path.join(root,'../docs/vision-ab-evidence'));fs.mkdirSync(out,{recursive:true});
const escape=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
function serialize(n){if(typeof n==='string')return escape(n);return `<${n.tag} ${Object.entries(n.tag==='svg'?{xmlns:'http://www.w3.org/2000/svg',...n.attrs}:n.attrs).map(([k,v])=>`${['viewBox','preserveAspectRatio','maskUnits','pathLength'].includes(k)?k:k.replace(/[A-Z]/g,c=>'-'+c.toLowerCase())}="${escape(v)}"`).join(' ')}>${n.children.map(serialize).join('')}</${n.tag}>`;}
const samples=['sea','cafe','flowers','sky'].map((name,i)=>({uri:'data:image/jpeg;base64,'+fs.readFileSync(path.join(root,'assets/photo-samples',name+'.jpg')).toString('base64'),width:i===1?1281:1280,height:i===1?549:i===3?640:426}));
const metrics=g.FIXED_IDS.map(id=>auditGeometry(g.fixedTemplate(id),768));
for(const theme of ['minimal','dark','chic']){
 let html=`<!doctype html><meta charset="utf-8"><title>Vision A/B ${theme}</title><style>body{font:15px system-ui;background:#ddd}main{display:grid;grid-template-columns:repeat(3,minmax(200px,1fr));gap:12px}article{background:white;padding:8px}svg{width:100%;height:320px}</style><h1>${theme}: 空・途中・完成（同じscene描画）</h1><main>`;
 for(const id of g.FIXED_IDS){const t=g.fixedTemplate(id),photos=Object.fromEntries(t.placementOrder.map((p,i)=>[p,samples[i%samples.length]]));for(const [index,stage]of ['empty','middle','complete'].entries()){const scene=puzzleScene({template:t,photos,present:t.placementOrder.slice(0,index===0?0:index===1?Math.ceil(t.count/2):t.count),mode:'normal',seconds:5.5,designMode:theme,palette:'cool',staticBoard:true,debug:true,prefix:id+stage});scene.attrs.viewBox='0 110 360 310';const svg=serialize(scene);fs.writeFileSync(path.join(out,`${id}-${theme}-${stage}.svg`),svg);html+=`<article>${id} · ${stage}${svg}</article>`;}}
 fs.writeFileSync(path.join(out,`atlas-${theme}.html`),html+'</main>');
}
const infinite=g.infiniteTemplate(100),photos=Object.fromEntries(infinite.placementOrder.map(p=>[p,samples[0]])),runs=[];
for(let i=0;i<120;i++){const start=performance.now();puzzleScene({template:infinite,photos,present:infinite.placementOrder,mode:'manual',seconds:i*.04,designMode:'minimal'});runs.push(performance.now()-start);}
runs.sort((a,b)=>a-b);
const report={generatedAt:new Date().toISOString(),phase:'A/B only, no app integration',geometry:metrics,infinite:[1,5,20,50,100].map(n=>auditGeometry(g.infiniteTemplate(n),32)),scene100PiecesMilliseconds:{median:runs[60],p95:runs[114],max:runs.at(-1),scope:'Node scene construction only; NOT browser/Native frame time'},limits:'768x768 scanlines; floating point intersections/area, not symbolic curve Boolean proof. Neck measurement is anchor clearance, not a full medial-axis proof. Native rendering, FPS, haptics, VoiceOver and real-device memory NOT RUN.'};
fs.writeFileSync(path.join(out,'geometry-results.json'),JSON.stringify(report,null,2));console.log(JSON.stringify({out,geometry:metrics,scene100PiecesMilliseconds:report.scene100PiecesMilliseconds}));
