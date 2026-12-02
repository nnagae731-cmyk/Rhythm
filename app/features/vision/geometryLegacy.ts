/** Phase A: versioned geometry. No user data or persistence. */
export type Point = { x: number; y: number };
export type Bounds = { x: number; y: number; width: number; height: number };
export type Edge = { id: string; points: Point[]; exterior: boolean };
export type Piece = { id: string; closedPath: string; points: Point[]; bounds: Bounds; anchor: Point; neighborIds: string[]; sharedEdgeIds: string[]; edges: { id: string; reversed: boolean }[]; area: number };
export type PuzzleTemplate = { id: string; version: 1 | 2; shape: 'heart' | 'moon' | 'flower' | 'infinite' | 'diamond' | 'wreath'; count: number; viewBox: Bounds; outlinePath: string; outlineLength: number; referenceOutlinePath?: string; pieces: Piece[]; placementOrder: string[]; edges: Edge[] };
export const FIXED_IDS = ['heart-5', 'heart-10', 'heart-20', 'moon-5', 'moon-10', 'moon-15', 'flower-6', 'flower-12', 'flower-18'] as const;
export const TEMPLATE_VERSION = 1;
const TAU = Math.PI * 2, STEPS = 72;
const round = (n: number) => Math.round(n * 1e6) / 1e6;
export const pathOf = (points: Point[]) => points.map((p, i) => `${i ? 'L' : 'M'}${round(p.x)} ${round(p.y)}`).join(' ') + ' Z';
export function areaOf(p: Point[]): number { return Math.abs(p.reduce((a, x, i) => { const y = p[(i + 1) % p.length]!; return a + x.x * y.y - y.x * x.y; }, 0)) / 2; }
export function boundsOf(p: Point[]): Bounds { let x=Infinity,y=Infinity,right=-Infinity,bottom=-Infinity;for(const q of p){x=Math.min(x,q.x);y=Math.min(y,q.y);right=Math.max(right,q.x);bottom=Math.max(bottom,q.y);}return{x,y,width:right-x,height:bottom-y}; }
const lengthOf=(p:Point[],closed=true)=>p.reduce((sum,a,i)=>{const b=p[i+1]??(closed?p[0]:a)!;return sum+Math.hypot(b.x-a.x,b.y-a.y);},0);
export function inside(p: Point, poly: Point[]): boolean { let yes = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i]!, b = poly[j]!; if ((a.y > p.y) !== (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) yes = !yes; } return yes; }
/** Rounded jigsaw head with an undercut neck, not merely a sine wave. */
export function profile(t: number): Point {
  const bezier = (u:number, a:Point,b:Point,c:Point,d:Point) => ({ x:(1-u)**3*a.x+3*(1-u)**2*u*b.x+3*(1-u)*u*u*c.x+u**3*d.x, y:(1-u)**3*a.y+3*(1-u)**2*u*b.y+3*(1-u)*u*u*c.y+u**3*d.y });
  if(t<=.28||t>=.72)return{x:t,y:0};
  if(t<.4)return bezier((t-.28)/.12,{x:.28,y:0},{x:.42,y:0},{x:.43,y:.25},{x:.4,y:.4});
  if(t<.6)return bezier((t-.4)/.2,{x:.4,y:.4},{x:.16,y:1.4},{x:.84,y:1.4},{x:.6,y:.4});
  return bezier((t-.6)/.12,{x:.6,y:.4},{x:.57,y:.25},{x:.58,y:0},{x:.72,y:0});
}
const heartBoundary = Array.from({ length: 4096 }, (_, i) => {
  const t = i * TAU / 4096, x = 16 * Math.sin(t) ** 3 * 8, y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * 8;
  return { angle: (Math.atan2(x, -y) + TAU) % TAU, radius: Math.hypot(x, y) };
}).sort((a, b) => a.angle - b.angle);
function radius(shape: 'heart' | 'flower', a: number): number {
  if (shape === 'flower') return 120 * (1 + .18 * Math.cos(6 * a));
  a = (a + TAU) % TAU; let lo = 0, hi = heartBoundary.length;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (heartBoundary[mid]!.angle <= a) lo = mid; else hi = mid; }
  const left = heartBoundary[lo]!, right = heartBoundary[hi] ?? { ...heartBoundary[0]!, angle: TAU };
  return left.radius + (right.radius - left.radius) * (a - left.angle) / Math.max(1e-12, right.angle - left.angle);
}
function parameterization(shape: 'heart' | 'moon' | 'flower') {
  const resolution = 8192, start = shape === 'moon' ? Math.acos((145 ** 2 + 70 ** 2 - 140 ** 2) / (2 * 145 * 70)) : 0, span = shape === 'moon' ? TAU - 2 * start : TAU;
  const inner = (a: number) => 70 * Math.cos(a) + Math.sqrt(140 ** 2 - (70 * Math.sin(a)) ** 2);
  const density = (a: number) => shape === 'moon' ? (145 ** 2 - inner(a) ** 2) / 2 : radius(shape, a) ** 2 / 2;
  const sums = [0];
  for (let i = 1; i <= resolution; i++) sums.push(sums[i - 1]! + (density(start + span * (i - 1) / resolution) + density(start + span * i / resolution)) * span / resolution / 2);
  const total = sums[resolution]!;
  return (u: number, v: number): Point => {
    const target = Math.max(0, Math.min(1, u)) * total; let lo = 0, hi = resolution;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (sums[mid]! < target) lo = mid; else hi = mid; }
    const a = start + span * (lo + (target - sums[lo]!) / Math.max(1e-12, sums[hi]! - sums[lo]!)) / resolution;
    const outer = shape === 'moon' ? 145 : radius(shape, a), core = shape === 'moon' ? inner(a) : 0, r = Math.sqrt(Math.max(0, core ** 2 + v * (outer ** 2 - core ** 2)));
    return { x: round(180 + (shape === 'moon' ? Math.cos(a) : Math.sin(a)) * r), y: round(180 + (shape === 'moon' ? Math.sin(a) : -Math.cos(a)) * r) };
  };
}
type Cell = { id: string; edges: { id: string; reversed: boolean }[]; anchor: Point };
function assemble(id: string, shape: PuzzleTemplate['shape'], edges: Edge[], cells: Cell[], outlinePath: string): PuzzleTemplate {
  const map = new Map(edges.map(e => [e.id, e])), owners = new Map<string, string[]>();
  cells.forEach(c => c.edges.forEach(e => owners.set(e.id, [...(owners.get(e.id) ?? []), c.id])));
  const pieces = cells.map(c => {
    const points = c.edges.flatMap(e => { const p = map.get(e.id)!.points; return (e.reversed ? [...p].reverse() : p).slice(0, -1); }).filter((p, i, a) => !i || p.x !== a[i - 1]!.x || p.y !== a[i - 1]!.y);
    const sharedEdgeIds = c.edges.filter(e => owners.get(e.id)!.length === 2).map(e => e.id);
    return { ...c, points, closedPath: pathOf(points), bounds: boundsOf(points), area: areaOf(points), sharedEdgeIds, neighborIds: [...new Set(sharedEdgeIds.flatMap(e => owners.get(e)!).filter(x => x !== c.id))] };
  });
  return { id, version: 1, shape, count: pieces.length, viewBox: boundsOf(pieces.flatMap(p => p.points)), outlinePath, outlineLength:0, pieces, placementOrder: pieces.map(p => p.id), edges };
}
const cache = new Map<string, PuzzleTemplate>();
export function fixedTemplate(id: typeof FIXED_IDS[number]): PuzzleTemplate {
  if (cache.has(id)) return cache.get(id)!;
  if (!(FIXED_IDS as readonly string[]).includes(id)) throw Error('Unknown template/version');
  const [name, n] = id.split('-'), shape = name as 'heart' | 'moon' | 'flower', count = Number(n);
  const sectors = shape === 'flower' ? 6 : shape === 'heart' && count === 20 ? 10 : 5, rows = count / sectors, map = parameterization(shape), wrap = shape !== 'moon';
  const edges: Edge[] = [], cells: Cell[] = [];
  const h = (s: number, r: number) => `arc:${s}:${r}`, v = (s: number, r: number) => `spoke:${wrap ? s % sectors : s}:${r}`;
  for (let r = 0; r <= rows; r++) for (let s = 0; s < sectors; s++) edges.push({ id: h(s, r), exterior: r === rows || (shape === 'moon' && r === 0), points: Array.from({ length: STEPS + 1 }, (_, i) => { const t = i / STEPS, p = r>0&&r<rows ? profile(t) : {x:t,y:0}; return map((s + p.x) / sectors, (r + (s % 2 ? -1 : 1) * .16 * p.y) / rows); }) });
  for (let s = 0; s < (wrap ? sectors : sectors + 1); s++) for (let r = 0; r < rows; r++) {
    const exterior = !wrap && (s === 0 || s === sectors);
    edges.push({ id: v(s, r), exterior, points: Array.from({ length: STEPS + 1 }, (_, i) => { const t = i / STEPS, p = exterior ? {x:t,y:0}:profile(t); let u = (s + (r % 2 ? -1 : 1) * .16 * p.y) / sectors; if (wrap) u = (u + 1) % 1; return map(u, (r + p.x) / rows); }) });
  }
  for (let r = 0; r < rows; r++) for (let s = 0; s < sectors; s++) cells.push({ id: `${id}:v1:${r}:${s}`, anchor: map((s + .5) / sectors, (r + .5) / rows), edges: [{ id: h(s, r), reversed: false }, { id: v(s + 1, r), reversed: false }, { id: h(s, r + 1), reversed: true }, { id: v(s, r), reversed: true }] });
  const outer = Array.from({ length: 2049 }, (_, i) => map(i / 2048, 1));
  const outline = shape === 'moon' ? outer.concat(Array.from({ length: 2049 }, (_, i) => map(1 - i / 2048, 0))) : outer;
  const boundary = Array.from({length:sectors},(_,s)=>edges.find(e=>e.id===h(s,rows))!.points.slice(0,-1)).flat();
  if(shape==='moon')for(let s=sectors-1;s>=0;s--)boundary.push(...[...edges.find(e=>e.id===h(s,0))!.points].reverse().slice(0,-1));
  const result = assemble(id, shape, edges, cells, pathOf(boundary)); result.outlineLength=lengthOf(boundary);result.referenceOutlinePath=pathOf(outline); cache.set(id, result); return result;
}
export function infiniteSlots(count: number): Point[] {
  if (!Number.isInteger(count) || count < 0) throw Error('Invalid count');
  const slots: Point[] = []; let x = 0, y = 0, length = 1, direction = 0; if (count) slots.push({ x, y });
  while (slots.length < count) { for (let twice = 0; twice < 2; twice++) { for (let j = 0; j < length && slots.length < count; j++) { x += [1, 0, -1, 0][direction]!; y += [0, 1, 0, -1][direction]!; slots.push({ x, y }); } direction = (direction + 1) % 4; } length++; } return slots;
}
export function infiniteTemplate(count: number): PuzzleTemplate {
  const slots = infiniteSlots(count), edges = new Map<string, Edge>();
  function seam(axis: 'h' | 'v', x: number, y: number) { const id = `${axis}:${x}:${y}`; if (!edges.has(id)) edges.set(id, { id, exterior: false, points: Array.from({ length: STEPS + 1 }, (_, i) => { const p = profile(i / STEPS), bump = ((x + y) % 2 ? -1 : 1) * 14 * p.y; return axis === 'h' ? { x: x * 100 + p.x * 100, y: y * 100 + bump } : { x: x * 100 + bump, y: y * 100 + p.x * 100 }; }) }); return id; }
  const cells = slots.map(({ x, y }) => ({ id: `infinite:v1:${x}:${y}`, anchor: { x: x * 100 + 50, y: y * 100 + 50 }, edges: [{ id: seam('h', x, y), reversed: false }, { id: seam('v', x + 1, y), reversed: false }, { id: seam('h', x, y + 1), reversed: true }, { id: seam('v', x, y), reversed: true }] }));
  if (!count) return { id: 'infinite', version: 1, shape: 'infinite', count: 0, viewBox: { x: 0, y: 0, width: 100, height: 100 }, outlinePath: '', outlineLength:0,pieces: [], edges: [], placementOrder: [] };
  const result = assemble('infinite', 'infinite', [...edges.values()], cells, ''), shared = new Set(result.pieces.flatMap(p => p.sharedEdgeIds));
  result.edges.forEach(e => { e.exterior = !shared.has(e.id); });
  const boundary=new Map<string,Point[]>();
  for(const c of cells)for(const ref of c.edges){const edge=edges.get(ref.id)!;if(edge.exterior){const points=ref.reversed?[...edge.points].reverse():edge.points;boundary.set(`${points[0]!.x},${points[0]!.y}`,points);}}
  const loop:Point[]=[];let next=boundary.keys().next().value;
  while(next&&boundary.has(next)){const points=boundary.get(next)!;boundary.delete(next);loop.push(...points.slice(0,-1));const last=points.at(-1)!;next=`${last.x},${last.y}`;}
  if(boundary.size)throw Error('Disconnected infinite outline');
  result.outlineLength=lengthOf(loop);result.outlinePath=pathOf(loop);return result;
}
