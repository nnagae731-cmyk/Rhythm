import { areaOf, inside, type Point, type PuzzleTemplate } from './geometry';
const cross = (a: Point, b: Point, c: Point) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
export function selfIntersections(points: Point[]): number {
  let count = 0;
  for (let i = 0; i < points.length; i++) for (let j = i + 2; j < points.length; j++) {
    if (i === 0 && j === points.length - 1) continue;
    const a = points[i]!, b = points[(i + 1) % points.length]!, c = points[j]!, d = points[(j + 1) % points.length]!;
    if (Math.max(a.x,b.x) < Math.min(c.x,d.x) || Math.max(c.x,d.x) < Math.min(a.x,b.x) || Math.max(a.y,b.y) < Math.min(c.y,d.y) || Math.max(c.y,d.y) < Math.min(a.y,b.y)) continue;
    if (cross(a,b,c) * cross(a,b,d) < -1e-10 && cross(c,d,a) * cross(c,d,b) < -1e-10) count++;
  }
  return count;
}
function outlinePoints(t: PuzzleTemplate): Point[] { const ns = t.outlinePath.match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? []; return Array.from({ length: ns.length / 2 }, (_, i) => ({ x: ns[i * 2]!, y: ns[i * 2 + 1]! })); }
function lineIntervals(points: Point[], y: number): number[] {
  const hits: number[] = [];
  points.forEach((a, i) => { const b = points[(i + 1) % points.length]!; if ((a.y <= y && b.y > y) || (b.y <= y && a.y > y)) hits.push(a.x + (y - a.y) * (b.x - a.x) / (b.y - a.y)); });
  return hits.sort((a,b) => a-b);
}
/** Scanline sampling: reports limits explicitly; not an exact Boolean proof. */
export function auditGeometry(t: PuzzleTemplate, resolution = 384) {
  const avg = t.pieces.reduce((s,p) => s+p.area,0) / t.count, bounds = t.viewBox, outline = outlinePoints(t);
  let mismatch = 0, overlap = 0, filled = 0;
  if (t.shape !== 'infinite') for (let row = 0; row < resolution; row++) {
    const y = bounds.y + (row + .5) * bounds.height / resolution, counts = new Int16Array(resolution), expected = new Int16Array(resolution);
    const accumulate = (points: Point[], target: Int16Array) => { const hits = lineIntervals(points,y); for (let i = 0; i < hits.length; i += 2) for (let col = Math.max(0, Math.ceil((hits[i]! - bounds.x) * resolution / bounds.width - .5)); col < resolution && bounds.x + (col+.5) * bounds.width/resolution < hits[i+1]!; col++) target[col] = target[col]! + 1; };
    t.pieces.forEach(p => accumulate(p.points,counts)); accumulate(outline,expected);
    for (let col=0;col<resolution;col++) { if (counts[col]) filled++; if (counts[col]! > 1) overlap++; if (Boolean(counts[col]) !== Boolean(expected[col])) mismatch++; }
  }
  const owners = new Map<string, {id:string;reverse:boolean}[]>();
  t.pieces.forEach(p => p.edges.forEach(e => owners.set(e.id,[...(owners.get(e.id)??[]),{id:p.id,reverse:e.reversed}])));
  const sharedErrors = [...owners.values()].filter(v => v.length > 2 || (v.length === 2 && v[0]!.reverse === v[1]!.reverse)).length;
  const seen = new Set<string>(); const visit = (id:string) => { if (seen.has(id)) return; seen.add(id); t.pieces.find(p=>p.id===id)?.neighborIds.forEach(visit); }; if(t.pieces[0])visit(t.pieces[0].id);
  const minAnchorClearance = Math.min(...t.pieces.map(p => Math.min(...p.points.map((a,i) => { const b=p.points[(i+1)%p.points.length]!, dx=b.x-a.x,dy=b.y-a.y, along=Math.max(0,Math.min(1,((p.anchor.x-a.x)*dx+(p.anchor.y-a.y)*dy)/(dx*dx+dy*dy||1))); return Math.hypot(p.anchor.x-a.x-along*dx,p.anchor.y-a.y-along*dy); }))));
  return { id:t.id, count:t.count, resolution, minAreaRatio:Math.min(...t.pieces.map(p=>p.area/avg)), maxAreaRatio:Math.max(...t.pieces.map(p=>p.area/avg)), selfIntersections:t.pieces.reduce((s,p)=>s+selfIntersections(p.points),0), sharedErrors, connected:seen.size===t.count, anchorsInside:t.pieces.every(p=>inside(p.anchor,p.points)), minAnchorClearance, overlapPixels:overlap, outlineMismatchPixels:mismatch, outlineMismatchFraction:mismatch/Math.max(1,filled), areaDifferenceFraction: t.shape==='infinite'?0:Math.abs(t.pieces.reduce((s,p)=>s+p.area,0)-areaOf(outline))/areaOf(outline) };
}
