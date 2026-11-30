const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { root, bundle } = require('./vision-runtime.cjs');
const port = Number(process.env.VISION_PORT || 8094);
// Explicit LAN opt-in for same-Wi-Fi device QA. Never bind every interface/public IP.
const host = process.env.VISION_HOST || '127.0.0.1';
const privateIPv4 = require('node:net').isIP(host) === 4 && (/^10\./.test(host) || /^192\.168\./.test(host) || /^172\.(1[6-9]|2\d|3[01])\./.test(host));
if (host !== '127.0.0.1' && !privateIPv4) throw Error('VISION_HOST must be loopback or an explicit private LAN IPv4 address');
const html = `<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Rhythm Vision — Phase A/B</title><style>
*{box-sizing:border-box}body{margin:0;font:15px system-ui;background:#f4f4f4;color:#222}main{max-width:1180px;margin:auto;padding:20px}h1{font-size:22px}section{display:flex;flex-wrap:wrap;gap:12px;align-items:end}label{display:grid;gap:4px}select,button,input{font:inherit;padding:10px;border:1px solid #aaa;border-radius:9px}button{cursor:pointer;min-height:44px}#stage{max-width:440px;width:100%;aspect-ratio:2/3;margin:18px auto}#stage svg{width:100%;height:100%;display:block}#gallery{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:12px}.tile{background:white;border-radius:12px;padding:8px}.tile svg{width:100%;height:240px}.note{line-height:1.6;font-size:13px}#clock{min-width:250px}#close{display:none}</style>
<main><h1>Rhythm Vision — Phase A・B 開発用</h1><p class="note">実データ・保存・広告・課金・通知とは未接続。Nativeと同じgeometry / motion / sceneを描画します。完成画面は「閉じる」まで保持。</p><section>
<label>形状<select id="shape"></select></label><label>テーマ<select id="theme"><option value="minimal">mono Light</option><option value="dark">mono Dark</option><option value="chic">design</option></select></label>
<label>Designカラー<select id="palette"></select></label><label>演出<select id="mode"><option value="first">最初の追加</option><option value="normal">通常追加</option><option value="last">最後の追加＋完成</option><option value="manual">無限・手動完成</option></select></label>
<label>無限・負荷ピース数<select id="count"><option>1</option><option>5</option><option selected>20</option><option>50</option><option>100</option></select></label>
<label>写真（ブラウザ内のみ）<input id="photo" type="file" accept="image/*"></label><label>写真の向き<select id="aspect"><option value="landscape">横長</option><option value="portrait">縦長</option><option value="square">正方形</option></select></label>
<label><input id="reduced" type="checkbox">Reduce Motion</label><label><input id="debug" type="checkbox">ID・面積比</label></section>
<section style="margin-top:14px"><button id="play">再生</button><button id="skip">スキップ</button><button id="close">閉じる</button><input id="clock" aria-label="時間" type="range" min="0" max="7.8" step=".01" value="0"><output id="status" aria-live="polite"></output><output id="metrics"></output></section>
<section><label>無限・表示拡大<input id="zoom" type="range" min="1" max="4" step=".1" value="1"></label><label>横移動<input id="panX" type="range" min="-300" max="300" value="0"></label><label>縦移動<input id="panY" type="range" min="-300" max="300" value="0"></label></section>
<p><a href="/compare">写真領域・形状の旧新比較を開く</a></p><div id="stage"></div><button id="atlas">全9形状の空・途中・完成を表示</button><div id="gallery"></div></main><script src="/engine.js"></script><script src="/preview.js"></script></html>`;
const engine = bundle();
const qaPhotos=process.env.VISION_QA_PHOTOS?path.resolve(process.env.VISION_QA_PHOTOS):undefined;
http.createServer((req, res) => {
  const route = req.url?.split('?')[0];
  if (route === '/') { res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.end(html); }
  else if(route==='/compare'){res.setHeader('Content-Type','text/html;charset=utf-8');res.end(fs.readFileSync(path.join(__dirname,'vision-photo-preview.html')));}
  else if(route==='/photo-preview.js'){res.setHeader('Content-Type','application/javascript');res.end(fs.readFileSync(path.join(__dirname,'vision-photo-web.js')));}
  else if(route==='/photo-sources'){res.setHeader('Content-Type','text/plain;charset=utf-8');res.end(fs.readFileSync(path.join(__dirname,'vision-photo-sources.json')));}
  else if(route==='/qa-photo'){const name=new URL(req.url,'http://localhost').searchParams.get('name');if(!qaPhotos||!['person','group','building'].includes(name)||!fs.existsSync(path.join(qaPhotos,name+'.jpg'))){res.statusCode=404;res.end('QA photo unavailable; select a local photo instead');return;}res.setHeader('Content-Type','image/jpeg');res.end(fs.readFileSync(path.join(qaPhotos,name+'.jpg')));}
  else if (route === '/engine.js') { res.setHeader('Content-Type', 'application/javascript'); res.end(engine); }
  else if (route === '/preview.js') { res.setHeader('Content-Type', 'application/javascript'); res.end(fs.readFileSync(path.join(__dirname, 'vision-web.js'))); }
  else if (route === '/sample.jpg') { const samples = ['sea','cafe','flowers','sky','cat','dog','texture'], index = Number(new URL(req.url, 'http://localhost').searchParams.get('photo') || 0); const name = samples[index] || samples[0]; res.setHeader('Content-Type', 'image/jpeg'); res.end(fs.readFileSync(path.join(root, 'assets/photo-samples', name + '.jpg'))); }
  else { res.statusCode = 404; res.end('Not found'); }
}).listen(port, host, () => console.log(`Vision Phase A/B: http://${host}:${port} (Ctrl+C to stop; ${privateIPv4 ? 'same-Wi-Fi preview; no public deployment' : 'localhost only'})`));
