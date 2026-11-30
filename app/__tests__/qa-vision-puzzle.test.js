const { FIXED_IDS, fixedTemplate, infiniteTemplate, infiniteSlots, inside } = require('../features/vision/geometry');
const { auditGeometry } = require('../features/vision/geometryAudit');
const { duration, fit, motionFrame, photoTransform } = require('../features/vision/motion');
const { puzzleScene } = require('../features/vision/scene');
const { getThemeTokens } = require('../theme');
const walk = n => [n,...n.children.filter(x=>typeof x!=='string').flatMap(walk)];
function fixture(id,mode) { const t=id==='infinite'?infiniteTemplate(mode==='first'?1:20):fixedTemplate(id), index=mode==='first'?0:mode==='last'?t.count-1:Math.floor(t.count/2), addingId=mode==='manual'?undefined:t.placementOrder[index];return {template:t,mode,addingId,present:mode==='manual'?t.placementOrder:t.placementOrder.slice(0,index),photos:Object.fromEntries(t.placementOrder.map((p,i)=>[p,{uri:`local-test-${i}.jpg`,width:1200,height:800}])),designMode:'minimal',seconds:0}; }
describe('Phase A G01–G06',()=>{
 test.each(FIXED_IDS)('%s: exact count, simple connected pieces and shared boundary reversal',id=>{
  const t=fixedTemplate(id),a=auditGeometry(t,384);
  expect(t.count).toBe(Number(id.split('-')[1]));expect(t.version).toBe(['heart-5','moon-5'].includes(id)?1:2);expect(t.pieces.every(p=>p.closedPath.endsWith(' Z'))).toBe(true);
  expect(new Set(t.placementOrder).size).toBe(t.count);expect(a.selfIntersections).toBe(0);expect(a.sharedErrors).toBe(0);expect(a.connected).toBe(true);expect(a.anchorsInside).toBe(true);
  expect(a.minAreaRatio).toBeGreaterThanOrEqual(.7);expect(a.maxAreaRatio).toBeLessThanOrEqual(1.3);expect(a.minAnchorClearance).toBeGreaterThan(4);
  expect(a.overlapPixels).toBe(0);expect(a.outlineMismatchPixels).toBe(0);expect(a.areaDifferenceFraction).toBeLessThan(1e-10);
  for(const p of t.pieces)for(const id of p.sharedEdgeIds){const other=t.pieces.find(q=>q.id!==p.id&&q.sharedEdgeIds.includes(id));expect(other).toBeDefined();expect(p.edges.find(e=>e.id===id).reversed).not.toBe(other.edges.find(e=>e.id===id).reversed);}
 });
 test.each([1,5,20,50,100])('infinite %i: stable extension and no overlapping single pieces',count=>{
  const t=infiniteTemplate(count),larger=infiniteTemplate(count+1),a=auditGeometry(t,32);expect(a.selfIntersections).toBe(0);expect(a.sharedErrors).toBe(0);expect(a.connected).toBe(true);
  t.pieces.forEach((p,i)=>{expect(p.closedPath).toBe(larger.pieces[i].closedPath);expect(p.anchor).toEqual(larger.pieces[i].anchor);expect(inside(p.anchor,p.points)).toBe(true);});
  const occupied=t.pieces.filter((_,i)=>i!==Math.floor(count/2));expect(occupied.map(p=>p.id)).toEqual(t.placementOrder.filter((_,i)=>i!==Math.floor(count/2)));
  const fitted=fit(t.viewBox,{x:10,y:10,width:300,height:300});expect(t.viewBox.width*fitted.scale).toBeLessThanOrEqual(300.00001);expect(t.viewBox.height*fitted.scale).toBeLessThanOrEqual(300.00001);
 });
 test('spiral is connected at every insertion and invalid count fails',()=>{const s=infiniteSlots(100);for(let i=1;i<s.length;i++)expect(s.slice(0,i).some(p=>Math.abs(p.x-s[i].x)+Math.abs(p.y-s[i].y)===1)).toBe(true);expect(()=>infiniteSlots(-1)).toThrow();expect(()=>fixedTemplate('heart-6')).toThrow();});
 test('version 1 coordinates deterministic on reconstruction',()=>{expect(JSON.stringify(infiniteTemplate(20))).toBe(JSON.stringify(infiniteTemplate(20)));expect(fixedTemplate('heart-20')).toBe(fixedTemplate('heart-20'));});
});
const matrix=FIXED_IDS.flatMap(id=>['minimal','dark','chic'].flatMap(theme=>['first','normal','last'].map(mode=>[id,theme,mode]))).concat(['minimal','dark','chic'].flatMap(theme=>['first','normal','manual'].map(mode=>['infinite',theme,mode])));
describe('Phase B M01–M09: 90 combinations, shared scene and motion',()=>{
 test.each(matrix)('%s / %s / %s', (id,theme,mode)=>{
  const f={...fixture(id,mode),designMode:theme};const snapshot=JSON.stringify(f);const end=duration(mode);
  for(const seconds of [0,.65,1.35,1.8,2.35,2.8,3.1,3.8,4.3,4.8,end]){
    const scene=puzzleScene({...f,seconds});const nodes=walk(scene);expect(JSON.stringify(scene)).not.toMatch(/NaN|Infinity/);expect(scene.children[1].attrs.fill).toBe(getThemeTokens(theme).colors.screenBackground);
   expect(nodes.filter(n=>n.tag==='clipPath')).toHaveLength(f.template.count);expect(nodes.every(n=>n.tag!=='filter')).toBe(true);
   const text=nodes.filter(n=>n.tag==='text').flatMap(n=>n.children).join('');expect(text).not.toContain('ALL DONE');if(mode==='last'||mode==='manual')expect(text).toContain('夢が、ひとつの形になった。');
   if(theme==='minimal'||theme==='dark')expect(nodes.filter(n=>n.tag==='circle')).toHaveLength(0);
  }
  expect(JSON.stringify(f)).toBe(snapshot);
  const endScene=puzzleScene({...f,seconds:end});expect(JSON.stringify(endScene)).toBe(JSON.stringify(puzzleScene({...f,seconds:end+100})));
  expect(walk(endScene).filter(n=>n.tag==='use')).toHaveLength(f.present.length+(f.addingId?1:0)+(f.addingId?2:0)); // invisible source/moving retain same photo transform
 });
 test.each(['first','normal','last','manual'])('%s timings, skip/reduced final state',mode=>{
  const src={x:20,y:30,scale:1,angle:0},dest={x:5,y:6,scale:.5,angle:0},a={x:15,y:20};
  expect(motionFrame(mode,duration(mode),src,dest,a).transform).toEqual(dest);expect(motionFrame(mode,0,src,dest,a,true)).toEqual(motionFrame(mode,duration(mode),src,dest,a));
  expect(motionFrame(mode,duration(mode),src,dest,a).finished).toBe(true);
 });
 test('cutout remains while outside photo fades; no image-transform substitution',()=>{const f=fixture('heart-10','normal');const a=walk(puzzleScene({...f,seconds:0})).filter(n=>n.tag==='image').map(n=>n.attrs);const b=walk(puzzleScene({...f,seconds:2.7})).filter(n=>n.tag==='image').map(n=>n.attrs);expect(a).toEqual(b);const s={x:0,y:0,scale:1,angle:0};const frame=motionFrame('normal',2.2,s,s,{x:20,y:20});expect(frame.sourceOpacity).toBe(1);expect(frame.transform.scale).toBeGreaterThan(1);});
 test.each([['landscape',1600,900],['portrait',900,1600],['square',1000,1000]])('%s crop covers protrusions through all rotations',(_,width,height)=>{
  for(const id of FIXED_IDS)for(const p of fixedTemplate(id).pieces)for(const rotation of [0,90,180,270]){const c=photoTransform({uri:'test',width,height,rotation,offsetX:100000,offsetY:-100000},p.bounds);expect(c.transform).not.toMatch(/NaN|Infinity/);const scale=Number(c.transform.match(/scale\(([^)]+)\)/)[1]);const w=rotation%180?height:width,h=rotation%180?width:height;expect(w*scale+.00001).toBeGreaterThanOrEqual(p.bounds.width);expect(h*scale+.00001).toBeGreaterThanOrEqual(p.bounds.height);}
 });
 test.each(['monochrome','cool','warm','green','orange','yellow','blue','lightBlue','pink','floral','floralSoft','floralSeasonal','floralDark','nightSky'])('design %s uses existing palette without photo filtering',palette=>{
  const f={...fixture('flower-18','last'),designMode:'chic',palette,seconds:6.2},scene=puzzleScene(f);expect(scene.children[1].attrs.fill).toBe(getThemeTokens('chic',palette).colors.screenBackground);expect(JSON.stringify(scene)).not.toContain('feColorMatrix');
 });
 test('invalid photo dimensions reject rather than fake coverage',()=>expect(()=>photoTransform({uri:'bad',width:0,height:2},{x:0,y:0,width:2,height:2})).toThrow());
});
