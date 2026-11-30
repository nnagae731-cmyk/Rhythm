/* Development host only. All paths, crops, draw nodes and motion frames come from production modules. */
(() => {
  const V = window.Vision, $ = id => document.getElementById(id), ns = 'http://www.w3.org/2000/svg';
  const samples = [{ width: 1280, height: 426 }, { width: 1281, height: 549 }, { width: 1280, height: 426 }, { width: 1280, height: 640 }].map((s,i) => ({ ...s, uri: '/sample.jpg?photo=' + i }));
  let raf = 0, sample = samples[0], customURL, state;
  V.FIXED_IDS.concat('infinite').forEach(id => $('shape').add(new Option(id, id)));
  ['monochrome','cool','warm','green','orange','yellow','blue','lightBlue','pink','floral','floralSoft','floralSeasonal','floralDark','nightSky'].forEach(id => $('palette').add(new Option(id, id)));
  $('palette').value = 'cool';
  const camel = key => ['viewBox','preserveAspectRatio','clipPathUnits','maskUnits','pathLength'].includes(key) ? key : key.replace(/[A-Z]/g, c => '-' + c.toLowerCase());
  function element(n) { if (typeof n === 'string') return document.createTextNode(n); const e = document.createElementNS(ns, n.tag); Object.entries(n.attrs).forEach(([k,v]) => e.setAttribute(camel(k), v)); n.children.forEach(c => e.append(element(c))); return e; }
  // Generic SVG reconciliation, analogous to React's Native adapter. Never rebuild all images each frame.
  function reconcile(e,n) {
    if(typeof n==='string'){if(e.nodeType!==3){const replacement=document.createTextNode(n);e.replaceWith(replacement);return replacement;}if(e.textContent!==n)e.textContent=n;return e;}
    if(e.nodeType!==1||e.tagName!==n.tag){const replacement=element(n);e.replaceWith(replacement);return replacement;}
    const previous=e._visionAttrs||{};for(const k of Object.keys(previous))if(!(k in n.attrs))e.removeAttribute(camel(k));
    for(const [k,v]of Object.entries(n.attrs))if(previous[k]!==v)e.setAttribute(camel(k),v);e._visionAttrs=n.attrs;
    n.children.forEach((child,i)=>{if(e.childNodes[i])reconcile(e.childNodes[i],child);else e.append(element(child));});while(e.childNodes.length>n.children.length)e.lastChild.remove();return e;
  }
  function prepare() {
    cancelAnimationFrame(raf); const infinite = $('shape').value === 'infinite';
    $('mode').options[2].disabled = infinite; $('mode').options[3].disabled = !infinite;
    if (infinite && $('mode').value === 'last') $('mode').value = 'manual';
    if (!infinite && $('mode').value === 'manual') $('mode').value = 'last';
    const mode = $('mode').value, n = mode === 'first' ? 1 : Number($('count').value), template = infinite ? V.infiniteTemplate(n) : V.fixedTemplate($('shape').value), order = template.placementOrder;
    const addingId = mode === 'manual' ? undefined : order[mode === 'first' ? 0 : mode === 'last' ? order.length - 1 : Math.floor(order.length / 2)];
    const present = mode === 'manual' ? order : order.slice(0, order.indexOf(addingId));
    const photos = Object.fromEntries(order.map((id,i) => [id, { ...(customURL ? sample : samples[i % samples.length]), rotation: $('aspect').value === 'portrait' ? 90 : 0, zoom: $('aspect').value === 'square' ? 1.4 : 1 + (i % 3) * .1 }]));
    state = { template, photos, present, addingId, mode, seconds: 0, designMode: $('theme').value, palette: $('palette').value, reduced: $('reduced').checked, debug: $('debug').checked, prefix: 'preview' };
    $('clock').max = V.duration(mode); $('clock').value = 0; $('close').style.display = 'none'; draw(0);
  }
  function draw(seconds) {
    state.seconds = seconds; state.zoom = Number($('zoom').value); state.panX = Number($('panX').value); state.panY = Number($('panY').value);
    const scene=V.puzzleScene(state);if($('stage').firstChild)reconcile($('stage').firstChild,scene);else $('stage').append(element(scene)); $('clock').value = seconds;
    $('status').textContent = `${seconds.toFixed(2)} / ${V.duration(state.mode)}秒`;
    $('close').style.display = seconds >= V.duration(state.mode) ? 'inline-block' : 'none';
    window.visionFrame = state; // Read-only visual QA snapshot, no application state.
  }
  $('play').onclick = () => { prepare(); if (state.mode === 'manual' && !confirm('このサンプル作品を完成させますか？（データ保存なし）')) return; const start = performance.now(), end = V.duration(state.mode), gaps=[];let previous=start;$('metrics').textContent='';function tick(now) {gaps.push(now-previous);previous=now;const t = state.reduced ? end : Math.min(end, (now - start) / 1000); draw(t); if (t < end) raf = requestAnimationFrame(tick);else{gaps.sort((a,b)=>a-b);$('metrics').textContent=`実再生 ${gaps.length} frames / P95間隔 ${gaps[Math.floor(gaps.length*.95)].toFixed(1)}ms / 最大 ${gaps.at(-1).toFixed(1)}ms（このブラウザのみ）`;}} raf = requestAnimationFrame(tick); };
  $('skip').onclick = () => { cancelAnimationFrame(raf); draw(V.duration(state.mode)); };
  $('close').onclick = () => { cancelAnimationFrame(raf); $('stage').replaceChildren(element(V.puzzleScene({ ...state, seconds: V.duration(state.mode), staticBoard: true, present: state.addingId ? [...state.present, state.addingId] : state.present }))); $('close').style.display = 'none'; };
  $('clock').oninput = () => { cancelAnimationFrame(raf); draw(Number($('clock').value)); };
  ['shape','theme','palette','mode','count','reduced','debug'].forEach(id => $(id).onchange = prepare);
  ['zoom','panX','panY'].forEach(id => $(id).oninput = () => draw(state.seconds));
  $('photo').onchange = () => { const f = $('photo').files[0]; if (!f) return; const url = URL.createObjectURL(f), image = new Image(); image.onload = () => { if (customURL) URL.revokeObjectURL(customURL); customURL = url; sample = { uri: url, width: image.naturalWidth, height: image.naturalHeight }; prepare(); }; image.onerror = () => { URL.revokeObjectURL(url); alert('写真を読み込めませんでした。'); }; image.src = url; };
  $('aspect').onchange = prepare; // Rotation/crop only; never lie about the image's actual dimensions.
  $('atlas').onclick = () => { $('gallery').replaceChildren(); for (const id of V.FIXED_IDS) for (const stage of ['空','途中','完成']) { const tpl = V.fixedTemplate(id), present = tpl.placementOrder.slice(0, stage === '空' ? 0 : stage === '途中' ? Math.ceil(tpl.count / 2) : tpl.count), photos = Object.fromEntries(tpl.placementOrder.map((p,i) => [p, customURL ? sample : samples[i % samples.length]])); const tile = document.createElement('div'); tile.className = 'tile'; tile.textContent = id + ' · ' + stage; tile.append(element(V.puzzleScene({ ...state, template: tpl, photos, present, addingId: undefined, staticBoard: true, debug: true, zoom:1,panX:0,panY:0,prefix: id + stage }))); $('gallery').append(tile); } };
  document.addEventListener('visibilitychange', () => { if (document.hidden) { cancelAnimationFrame(raf); draw(V.duration(state.mode)); } });
  window.addEventListener('pagehide', () => { cancelAnimationFrame(raf); if (customURL) URL.revokeObjectURL(customURL); });
  const image = new Image(); image.onload = () => { sample.width = image.naturalWidth; sample.height = image.naturalHeight; prepare(); }; image.src = sample.uri;
  window.visionQA = { element, prepare, draw }; prepare();
})();
