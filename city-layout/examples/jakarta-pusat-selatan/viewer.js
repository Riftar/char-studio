'use strict';
const canvas = document.querySelector('#map');
const context = canvas.getContext('2d');
const statusNode = document.querySelector('#status');
const districtSelect = document.querySelector('#district');
const initialDistrict = new URLSearchParams(location.search).get('district');
if (['all','jakarta-pusat','jakarta-selatan'].includes(initialDistrict)) districtSelect.value = initialDistrict;
const checked = new Set(['roads', 'buildings', 'areas', 'waterways', 'railways']);
const features = new Map();
const boundaries = [];
const polygonMembers = new Set();
const hitCells = new Map();
const ORIGIN = [106.82, -6.24];
const METRES_LAT = Math.PI * 6378137 / 180;
const METRES_LON = METRES_LAT * Math.cos(ORIGIN[1] * Math.PI / 180);
let manifest, view = {x:0, y:0, zoom:.035}, width = 1, height = 1, drag, selected, queued = false;
function project(point) {return [(point[0]-ORIGIN[0])*METRES_LON, (ORIGIN[1]-point[1])*METRES_LAT];}
function screen(point) {return [(point[0]-view.x)*view.zoom+width/2, (point[1]-view.y)*view.zoom+height/2];}
function world(x,y) {return [(x-width/2)/view.zoom+view.x,(y-height/2)/view.zoom+view.y];}
function rings(geometry) {
  if (geometry.type === 'Point') return [[geometry.coordinates]];
  if (geometry.type === 'LineString') return [geometry.coordinates];
  if (geometry.type === 'MultiPolygon') return geometry.coordinates.flat();
  return geometry.coordinates;
}
function prepare(feature,layer,city) {
  const lines=rings(feature.geometry).map(line=>line.map(project));
  let xmin=Infinity,ymin=Infinity,xmax=-Infinity,ymax=-Infinity;
  for(const line of lines)for(const [x,y]of line){xmin=Math.min(xmin,x);ymin=Math.min(ymin,y);xmax=Math.max(xmax,x);ymax=Math.max(ymax,y);}
  const item={feature,lines,layer,cities:new Set([city]),bounds:[xmin,ymin,xmax,ymax]};
  for(let x=Math.floor(xmin/250);x<=Math.floor(xmax/250);x++)for(let y=Math.floor(ymin/250);y<=Math.floor(ymax/250);y++){
    const key=`${x},${y}`;if(!hitCells.has(key))hitCells.set(key,[]);hitCells.get(key).push(item);
  }
  return item;
}
function active(item){return districtSelect.value==='all'||item.cities.has(districtSelect.value);}
function path(lines) {context.beginPath();for(const line of lines){for(let i=0;i<line.length;i++){const p=screen(line[i]);if(i===0)context.moveTo(...p);else context.lineTo(...p);}}}
function visible(item){const a=world(0,0),b=world(width,height),r=item.bounds;return r[0]<=b[0]&&r[2]>=a[0]&&r[1]<=b[1]&&r[3]>=a[1];}
function areaColor(tags){if(tags.natural==='water'||tags.water||tags.landuse==='reservoir'||tags.waterway==='riverbank')return '#a6c9cc';if(tags.leisure==='park'||tags.landuse==='forest'||tags.natural==='wood'||tags.landuse==='grass'||tags.leisure==='garden')return '#b4c8a1';if(tags.landuse==='cemetery')return '#c6ccae';if(tags.landuse==='industrial')return '#d7d1c8';return '#e4e1d4';}
function draw(){
  queued=false;context.clearRect(0,0,width,height);context.fillStyle='#ebe8df';context.fillRect(0,0,width,height);
  context.save();
  if(boundaries.length && !document.querySelector('#context').checked){
    context.beginPath();
    for(const item of boundaries){if(!active(item))continue;for(const line of item.lines){for(let i=0;i<line.length;i++){const p=screen(line[i]);if(i===0)context.moveTo(...p);else context.lineTo(...p);}context.closePath();}}
    context.clip('evenodd');
  }
  for(const layer of ['areas','buildings','roads','waterways','railways','pois']){
    if(!checked.has(layer))continue;
    for(const item of features.values()){
      if(item.layer!==layer||!active(item)||!visible(item))continue;
      if((layer==='areas'||layer==='buildings')&&polygonMembers.has(item.feature.id))continue;
      const tags=item.feature.properties.tags;
      if(layer==='pois') {if(view.zoom<.3)continue;const p=screen(item.lines[0][0]);context.fillStyle='#946f45';context.fillRect(p[0]-1.5,p[1]-1.5,3,3);continue;}
      path(item.lines);
      if(layer==='buildings'||layer==='areas'){
        context.fillStyle=layer==='buildings'?'#b5aa98':areaColor(tags);context.fill('evenodd');
      }else{
        let metres=5,color='#faf9f4';
        if(layer==='roads'){
          const h=tags.highway;
          metres=({motorway:20,trunk:17,primary:14,secondary:11,tertiary:9,residential:6,service:4,footway:2,path:2,steps:2})[h]||5;
          color=['motorway','trunk','primary'].includes(h)?'#d4b87f':'#faf9f4';
          if(h==='footway'||h==='path'||h==='steps')color='#c7bfae';
        }
        if(layer==='waterways'){metres=tags.waterway==='river'?12:3;color='#79aeb9';}
        if(layer==='railways'){metres=4;color='#7d8077';}
        context.strokeStyle=color;context.lineWidth=Math.max(layer==='roads'?.45:.6,metres*view.zoom);context.stroke();
      }
    }
  }
  context.font='12px system-ui';context.textAlign='center';
  const labelNames=new Set(),labelBoxes=[];
  for(const item of features.values()){
    if(!active(item)||!visible(item))continue;
    const name=item.feature.properties.tags.name||'';
    if(!/^(Monumen Nasional|Monas|Bundaran Hotel Indonesia|Taman Menteng|Taman Suropati|Stadion Utama Gelora Bung Karno|Masjid Istiqlal|Taman Margasatwa Ragunan|Kebun Binatang Ragunan|Stasiun Gambir|Blok M BCA)$/.test(name))continue;
    if(labelNames.has(name))continue;
    const p=screen([(item.bounds[0]+item.bounds[2])/2,(item.bounds[1]+item.bounds[3])/2]);
    const tw=context.measureText(name).width,box=[p[0]-tw/2-4,p[1]-20,p[0]+tw/2+4,p[1]+2];
    if(labelBoxes.some(b=>box[0]<b[2]&&box[2]>b[0]&&box[1]<b[3]&&box[3]>b[1]))continue;
    labelNames.add(name);labelBoxes.push(box);context.strokeStyle='#faf9f3';context.lineWidth=4;context.strokeText(name,p[0],p[1]-6);context.fillStyle='#304b3f';context.fillText(name,p[0],p[1]-6);
  }
  context.restore();
  for(const item of boundaries){if(!active(item))continue;path(item.lines);context.strokeStyle='#49705e';context.lineWidth=1.3;context.setLineDash([6,4]);context.stroke();context.setLineDash([]);}
  if(selected){path(selected.lines);context.strokeStyle='#c4552d';context.lineWidth=3;context.stroke();}
  const distance=1000*view.zoom>width*.3?100:1000;
  document.querySelector('#scale').textContent=`${distance} m ≈ ${Math.round(distance*view.zoom)} px`;
  document.documentElement.dataset.rendered='true';
}
function schedule(){if(!queued){queued=true;setTimeout(draw,0);}}
function fit(){if(!manifest)return;const cities=manifest.districts.filter(d=>districtSelect.value==='all'||d.id===districtSelect.value);const corners=cities.flatMap(d=>[project([d.bounds[0],d.bounds[3]]),project([d.bounds[2],d.bounds[1]])]);const xs=corners.map(p=>p[0]),ys=corners.map(p=>p[1]);view={x:(Math.min(...xs)+Math.max(...xs))/2,y:(Math.min(...ys)+Math.max(...ys))/2,zoom:Math.min(width/(Math.max(...xs)-Math.min(...xs)),height/(Math.max(...ys)-Math.min(...ys)))*.92};selected=null;schedule();}
function resize(){const rect=canvas.getBoundingClientRect();width=rect.width;height=rect.height;const dpr=window.devicePixelRatio||1;const pixelWidth=Math.round(width*dpr),pixelHeight=Math.round(height*dpr);if(canvas.width!==pixelWidth||canvas.height!==pixelHeight){canvas.width=pixelWidth;canvas.height=pixelHeight;}context.setTransform(dpr,0,0,dpr,0,0);schedule();}
function zoom(factor,x=width/2,y=height/2){const before=world(x,y);view.zoom=Math.max(.008,Math.min(8,view.zoom*factor));const after=world(x,y);view.x+=before[0]-after[0];view.y+=before[1]-after[1];schedule();}
function inspect(x,y){const p=world(x,y),radius=10/view.zoom;const candidates=new Set();for(let gx=Math.floor((p[0]-radius)/250);gx<=Math.floor((p[0]+radius)/250);gx++)for(let gy=Math.floor((p[1]-radius)/250);gy<=Math.floor((p[1]+radius)/250);gy++)for(const item of hitCells.get(`${gx},${gy}`)||[])candidates.add(item);
 let best=null,bestDistance=radius;
 for(const item of candidates){if(!active(item)||!checked.has(item.layer))continue;for(const line of item.lines)for(let i=1;i<line.length;i++){const a=line[i-1],b=line[i],dx=b[0]-a[0],dy=b[1]-a[1],den=dx*dx+dy*dy,t=den?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/den)):0;const distance=Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy);if(distance<bestDistance){bestDistance=distance;best=item;}}}
 selected=best;if(best){const f=best.feature;document.querySelector('#details').textContent=[f.id,...Object.entries(f.properties.tags).map(([k,v])=>`${k} = ${v}`)].join('\n');}schedule();}
canvas.onpointerdown=e=>{if(e.button!==0)return;canvas.setPointerCapture(e.pointerId);drag={x:e.offsetX,y:e.offsetY,startX:e.offsetX,startY:e.offsetY,moved:false};};
canvas.onpointermove=e=>{if(!drag)return;view.x-=(e.offsetX-drag.x)/view.zoom;view.y-=(e.offsetY-drag.y)/view.zoom;if(Math.hypot(e.offsetX-drag.startX,e.offsetY-drag.startY)>4)drag.moved=true;drag.x=e.offsetX;drag.y=e.offsetY;schedule();};
canvas.onpointerup=e=>{if(drag&&!drag.moved)inspect(e.offsetX,e.offsetY);drag=null;};canvas.onpointercancel=()=>{drag=null;};
canvas.addEventListener('wheel',e=>{e.preventDefault();zoom(e.deltaY<0?1.2:1/1.2,e.offsetX,e.offsetY);},{passive:false});
canvas.onkeydown=e=>{if(e.key==='+'||e.key==='=')zoom(1.2);if(e.key==='-')zoom(1/1.2);};
document.querySelector('#plus').onclick=()=>zoom(1.4);document.querySelector('#minus').onclick=()=>zoom(1/1.4);document.querySelector('#fit').onclick=fit;districtSelect.onchange=fit;
document.querySelectorAll('[data-layer]').forEach(input=>input.onchange=()=>{if(input.checked)checked.add(input.dataset.layer);else checked.delete(input.dataset.layer);schedule();});
document.querySelector('#context').onchange=schedule;
new ResizeObserver(resize).observe(canvas);
async function load(){
 const response=await fetch('manifest.json');if(!response.ok)throw Error('Manifest unavailable');manifest=await response.json();resize();fit();
 for(const city of manifest.districts){
  const boundary=await(await fetch(`${city.id}/boundary.geojson`)).json();for(const f of boundary.features)boundaries.push(prepare(f,'boundary',city.id));
  for(const layer of ['areas','roads','waterways','railways','buildings','pois']){
   statusNode.textContent=`Loading ${city.name} · ${layer}…`;
   const response=await fetch(`${city.id}/${city.layers[layer].path}`);if(!response.ok)throw Error(`Missing ${layer} data`);
   const payload=await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).json();
   for(const f of payload.features){if(f.geometry.type==='MultiPolygon'&&f.properties.members){for(const member of f.properties.members)if(member.type===1)polygonMembers.add(`way/${member.id}`);}if(features.has(f.id)){features.get(f.id).cities.add(city.id);}else features.set(f.id,prepare(f,layer,city.id));}
   schedule();await new Promise(resolve=>setTimeout(resolve,0));
  }
 }
 statusNode.textContent=`${features.size.toLocaleString()} unique mapped features loaded. Both city boundaries available.`;
 document.documentElement.dataset.loaded='true';draw();
}
load().catch(error=>{statusNode.textContent=`Could not load the map. ${error.message}. Start the local Python server described in README.md.`;document.documentElement.dataset.error=error.message;});
