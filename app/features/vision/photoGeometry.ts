import {areaOf,boundsOf,inside,pathOf,profile,type Point,type Edge,type Piece,type PuzzleTemplate,FIXED_IDS} from './geometryLegacy';
const q=(n:number)=>Math.round(n*1e5)/1e5,key=(p:Point)=>`${q(p.x)},${q(p.y)}`;
const mix=(a:Point,b:Point,t:number)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
function curve(out:Point[],a:Point,b:Point,c:Point,d:Point,steps=64){for(let i=0;i<steps;i++){const t=i/steps,u=1-t;out.push({x:u**3*a.x+3*u*u*t*b.x+3*u*t*t*c.x+t**3*d.x,y:u**3*a.y+3*u*u*t*b.y+3*u*t*t*c.y+t**3*d.y});}}
function silhouette(shape:string){const out:Point[]=[];
 if(shape==='heart'){
  curve(out,{x:180,y:100},{x:140,y:35},{x:55,y:60},{x:55,y:125});curve(out,{x:55,y:125},{x:55,y:195},{x:110,y:242},{x:161,y:280});curve(out,{x:161,y:280},{x:174,y:290},{x:186,y:290},{x:199,y:280},32);curve(out,{x:199,y:280},{x:250,y:242},{x:305,y:195},{x:305,y:125});curve(out,{x:305,y:125},{x:305,y:60},{x:220,y:35},{x:180,y:100});
 }else if(shape==='moon'){
  curve(out,{x:242,y:45},{x:135,y:5},{x:35,y:90},{x:35,y:180});curve(out,{x:35,y:180},{x:35,y:285},{x:135,y:355},{x:242,y:315});curve(out,{x:242,y:315},{x:260,y:320},{x:265,y:306},{x:253,y:298},32);curve(out,{x:253,y:298},{x:157,y:250},{x:157,y:110},{x:253,y:62});curve(out,{x:253,y:62},{x:265,y:54},{x:260,y:40},{x:242,y:45},32);
 }else for(let i=0;i<360;i++){const a=i*Math.PI/180,r=127*(1+.13*Math.cos(6*a));out.push({x:180+r*Math.sin(a),y:180-r*Math.cos(a)});}
 return out.map(p=>({x:q(p.x),y:q(p.y)}));
}
/** A convex power cell intersects the actual silhouette, never a square grid. */
function clip(poly:Point[],a:number,b:number,c:number){const out:Point[]=[];for(let i=0;i<poly.length;i++){const p=poly[i]!,n=poly[(i+1)%poly.length]!,u=a*p.x+b*p.y-c,v=a*n.x+b*n.y-c;if(u<=1e-8)out.push(p);if((u<0&&v>0)||(u>0&&v<0))out.push(mix(p,n,u/(u-v)));}return out;}
function cell(outline:Point[],sites:Point[],weights:number[],index:number){let p=outline;const site=sites[index]!;for(let j=0;j<sites.length&&p.length;j++){if(j===index)continue;const n=sites[j]!;p=clip(p,2*(n.x-site.x),2*(n.y-site.y),n.x*n.x+n.y*n.y-site.x*site.x-site.y*site.y+weights[index]!-weights[j]!);}return p;}
function centroid(poly:Point[]):Point{let a=0,x=0,y=0;for(let i=0;i<poly.length;i++){const p=poly[i]!,n=poly[(i+1)%poly.length]!,cross=p.x*n.y-n.x*p.y;a+=cross;x+=(p.x+n.x)*cross;y+=(p.y+n.y)*cross;}return{x:x/(3*a),y:y/(3*a)};}
function halton(n:number,base:number){let value=0,f=1;while(n){f/=base;value+=f*(n%base);n=Math.floor(n/base);}return value;}
const distance=(a:Point,b:Point)=>(a.x-b.x)**2+(a.y-b.y)**2;
function sitesFor(outline:Point[],count:number){const bounds=boundsOf(outline),samples:Point[]=[];for(let i=1;samples.length<2400;i++){const p={x:bounds.x+halton(i,2)*bounds.width,y:bounds.y+halton(i,3)*bounds.height};if(inside(p,outline))samples.push(p);}const center=centroid(outline),sites=[samples.reduce((a,b)=>distance(a,center)<distance(b,center)?a:b)];while(sites.length<count){let best=samples[0]!,clear=-1;for(const p of samples){const d=Math.min(...sites.map(s=>distance(p,s)));if(d>clear){best=p;clear=d;}}sites.push(best);}return sites;}
const cache=new Map<string,PuzzleTemplate>();
export function compactPhotoTemplate(id:typeof FIXED_IDS[number]):PuzzleTemplate{
 if(cache.has(id))return cache.get(id)!;if(!(FIXED_IDS as readonly string[]).includes(id))throw Error('Unknown template/version');
 const [shape,n]=id.split('-'),count=Number(n),outline=silhouette(shape!),sites=shape==='flower'&&count===6?Array.from({length:6},(_,i)=>({x:180+70*Math.sin(i*Math.PI/3),y:180-70*Math.cos(i*Math.PI/3)})):sitesFor(outline,count),weights=sites.map(()=>0),target=areaOf(outline)/count;
 let polys:Point[][]=[];
 for(let iteration=0;iteration<140;iteration++){
  polys=sites.map((_,i)=>cell(outline,sites,weights,i));
  for(let i=0;i<count;i++){const p=polys[i]!;if(p.length<3)throw Error('Collapsed photo cell');const center=centroid(p);if(iteration<105&&inside(center,p))sites[i]=mix(sites[i]!,center,.45);weights[i]=weights[i]!+(target-areaOf(p))*.22;}
 }
 polys=sites.map((_,i)=>cell(outline,sites,weights,i).map(p=>({x:q(p.x),y:q(p.y)})).filter((p,k,a)=>key(p)!==key(a[(k+a.length-1)%a.length]!)));
 const edges:Edge[]=[],map=new Map<string,Edge>(),owners=new Map<string,string[]>(),refs:Array<Array<{id:string;reversed:boolean}>>=[];
 polys.forEach((poly,i)=>{refs[i]=[];poly.forEach((a,j)=>{const b=poly[(j+1)%poly.length]!,ka=key(a),kb=key(b);if(ka===kb)return;const k=ka<kb?ka+'|'+kb:kb+'|'+ka;let edge=map.get(k);if(!edge){edge={id:`photo-edge:${edges.length}`,exterior:true,points:ka<kb?[a,b]:[b,a]};edges.push(edge);map.set(k,edge);}owners.set(edge.id,[...(owners.get(edge.id)??[]),`${id}:v2:${i}`]);refs[i]!.push({id:edge.id,reversed:ka>kb});});});
 for(const edge of edges){edge.exterior=owners.get(edge.id)!.length===1;if(!edge.exterior){const a=edge.points[0]!,b=edge.points[1]!,length=Math.hypot(b.x-a.x,b.y-a.y),depth=Math.min(3,length*.055);edge.points=Array.from({length:73},(_,i)=>{const tab=profile(i/72),p=mix(a,b,tab.x);return {x:q(p.x-(b.y-a.y)/length*depth*tab.y),y:q(p.y+(b.x-a.x)/length*depth*tab.y)};});}}
 const em=new Map(edges.map(e=>[e.id,e])),pieces:Piece[]=polys.map((_,i)=>{const idp=`${id}:v2:${i}`,r=refs[i]!,points=r.flatMap(ref=>{const p=em.get(ref.id)!.points;return(ref.reversed?[...p].reverse():p).slice(0,-1);}),sharedEdgeIds=r.filter(ref=>!em.get(ref.id)!.exterior).map(ref=>ref.id);return{id:idp,edges:r,points,closedPath:pathOf(points),bounds:boundsOf(points),anchor:sites[i]!,area:areaOf(points),sharedEdgeIds,neighborIds:[...new Set(sharedEdgeIds.flatMap(e=>owners.get(e)!).filter(x=>x!==idp))]};});
 const outer=new Map<string,Point[]>();for(const p of pieces)for(const ref of p.edges){const e=em.get(ref.id)!;if(e.exterior){const pts=ref.reversed?[...e.points].reverse():e.points;outer.set(key(pts[0]!),pts);}}
 const boundary:Point[]=[];let next=outer.keys().next().value;while(next&&outer.has(next)){const p=outer.get(next)!;outer.delete(next);boundary.push(...p.slice(0,-1));next=key(p[p.length-1]!);}if(outer.size)throw Error('Disconnected outline: '+id+' '+outer.size);
 const length=boundary.reduce((sum,p,i)=>sum+Math.hypot(p.x-boundary[(i+1)%boundary.length]!.x,p.y-boundary[(i+1)%boundary.length]!.y),0);
 const ordered:Piece[]=[],visited=new Set<string>(),queue=[pieces[0]!.id];while(queue.length){const id=queue.shift()!;if(visited.has(id))continue;visited.add(id);const p=pieces.find(p=>p.id===id)!;ordered.push(p);queue.push(...p.neighborIds.filter(id=>!visited.has(id)));}if(ordered.length!==count)throw Error('Disconnected placement order');
 const result:PuzzleTemplate={id,version:2,shape:shape as PuzzleTemplate['shape'],count,viewBox:boundsOf(boundary),outlinePath:pathOf(boundary),referenceOutlinePath:pathOf(outline),outlineLength:length,pieces:ordered,edges,placementOrder:ordered.map(p=>p.id)};cache.set(id,result);return result;
}
