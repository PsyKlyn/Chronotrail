/* Chronotrail MVP: local-only Google Maps Timeline JSON visualizer. */
const $ = id => document.getElementById(id);
const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
let records = [], years = [], selectedYear = null, selectedMonth = 0, timer = null, routeLayer = null, markersLayer = null;
const map = L.map('map',{preferCanvas:true,zoomControl:true,scrollWheelZoom:true}).setView([20,0],2);
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap'}).addTo(map);
function parseGeo(v){if(!v)return null;if(typeof v==='object'){if(v.latLng||v.LatLng)return parseGeo(v.latLng||v.LatLng);return e7Location(v);}const m=String(v).match(/(-?\d+(?:\.\d+)?)°?\s*,\s*(-?\d+(?:\.\d+)?)/);return m?[+m[1],+m[2]]:null;}
function e7Location(o){if(!o)return null;const lat=o.latitudeE7!=null?Number(o.latitudeE7)/1e7:Number(o.latitude??o.lat),lng=o.longitudeE7!=null?Number(o.longitudeE7)/1e7:Number(o.longitude??o.lng??o.lon);return Number.isFinite(lat)&&Number.isFinite(lng)?[lat,lng]:null;}
function dateOf(v){if(v===null||v===undefined||v==='')return null;if(typeof v==='number'||(typeof v==='string'&&/^\d{10,16}$/.test(v))){const n=Number(v);return new Date(n>1e12?n:n*1000);}const d=new Date(v);return Number.isNaN(d.getTime())?null:d;}
function nameOf(obj,fallback){return obj?.topCandidate?.semanticType||obj?.topCandidate?.placeName||obj?.placeName||obj?.name||fallback;}
function normalize(json){const out=[];const add=(date,coord,name,type,extra={})=>{const d=dateOf(date);if(d&&coord&&Math.abs(coord[0])<=90&&Math.abs(coord[1])<=180)out.push({date:d,coord,name:name||type,type,...extra});};
  // Current Google Maps Timeline export: semanticSegments.
  const segs=Array.isArray(json)?json:json.semanticSegments;
  if(Array.isArray(segs)) for(const [id,seg] of segs.entries()){const start=seg.startTime||seg.start_time||seg.startDate;const end=seg.endTime||seg.end_time;const visit=seg.visit;if(visit){const c=visit.topCandidate||{};add(start,parseGeo(c.placeLocation||seg.startLocation),c.placeName||c.semanticType,'Visit',{place:c.placeId||c.placeID});}
    if(seg.activity){const act=seg.activity,from=parseGeo(act.start||seg.startLocation),to=parseGeo(act.end||seg.endLocation),kind=String(act.topCandidate?.type||'Journey').replace(/_/g,' ').toLowerCase();const km=Number(act.distanceMeters)/1000||(from&&to?haversine(from,to):0);add(start,from,kind,'Journey',{km});add(end,to,kind,'Arrival');}
    for(const p of seg.timelinePath||[]){const t=p.time||(dateOf(start)&&dateOf(start).getTime()+60000*(p.durationMinutesOffsetFromStartTime||0));add(t&&new Date(t).toISOString(),parseGeo(p.point),'Route point','Route',{seg:id});}}
  // Legacy Google Takeout timelineObjects.
  if(Array.isArray(json.timelineObjects)) for(const item of json.timelineObjects){const p=item.placeVisit;if(p){const loc=p.location||{};add(p.duration?.startTimestampMs||p.duration?.startTimestamp||p.duration?.startTime,e7Location(loc),loc.name||loc.address||'Visited place','Visit');}const a=item.activitySegment;if(a){add(a.duration?.startTimestampMs||a.duration?.startTimestamp||a.duration?.startTime,e7Location(a.startLocation),'Journey','Journey',{km:(Number(a.distance)||0)/1000});add(a.duration?.endTimestampMs||a.duration?.endTimestamp||a.duration?.endTime,e7Location(a.endLocation),'Journey','Arrival');for(const p of a.transitPath||[])add(p.timestampMs||p.timestamp,e7Location(p.point||p), 'Route point','Route');}}
  // Some exports and user-prepared JSON files expose records directly.
  const arrays=[json.locations,json.records,json.locationHistory,json.timeline];for(const arr of arrays)if(Array.isArray(arr))for(const item of arr){const coord=parseGeo(item.point||item.location||item.coordinates)||e7Location(item);add(item.timestamp||item.timestampMs||item.time||item.startTime,coord,item.name||item.address||'Location',item.type||'Location');}
  const unique=new Map();for(const r of out){const key=`${r.date.getTime()}|${r.coord[0].toFixed(5)}|${r.coord[1].toFixed(5)}|${r.type}`;if(!unique.has(key))unique.set(key,r);}return [...unique.values()].sort((a,b)=>a.date-b.date);
}
function haversine(a,b){const rad=x=>x*Math.PI/180,R=6371,dLat=rad(b[0]-a[0]),dLon=rad(b[1]-a[1]),x=Math.sin(dLat/2)**2+Math.cos(rad(a[0]))*Math.cos(rad(b[0]))*Math.sin(dLon/2)**2;return 2*R*Math.asin(Math.sqrt(x));}
function fmtDistance(km){return km<1?`${Math.round(km*1000)} m`:`${km.toLocaleString(undefined,{maximumFractionDigits:1})} km`;}
function loadData(data,label='Timeline imported'){records=normalize(data);if(!records.length){alert('No supported location records were found. Please check that this is a Google Maps Timeline JSON export.');return;}years=[...new Set(records.map(r=>r.date.getFullYear()))].sort((a,b)=>a-b);selectedYear=years[years.length-1];$('yearSelect').innerHTML=years.map(y=>`<option value="${y}">${y}</option>`).join('');$('yearSelect').value=selectedYear;$('statusText').textContent=`${label} · ${records.length.toLocaleString()} location records detected`;stop();selectedMonth=0;render();}
function currentRecords(){return records.filter(r=>r.date.getFullYear()===Number(selectedYear));}
function monthItems(){return currentRecords().filter(r=>r.date.getMonth()===selectedMonth);}
function render(){const yr=currentRecords();
  $('title').textContent=`Your ${selectedYear}, place by place`;
  $('placesStat').textContent=new Set(yr.filter(r=>r.type==='Visit').map(r=>r.place||r.coord.map(n=>n.toFixed(3)).join())).size;
  $('distanceStat').textContent=fmtDistance(yr.reduce((t,r)=>t+(r.km||0),0));
  $('pointsStat').textContent=yr.length.toLocaleString();
  const counts=MONTHS.map((m,i)=>yr.filter(r=>r.date.getMonth()===i).length),max=Math.max(1,...counts);
  $('monthsStat').textContent=counts.filter(Boolean).length;
  $('monthGrid').innerHTML=MONTHS.map((m,i)=>`<button class="month" data-month="${i}" aria-label="${m}, ${counts[i]} records"><i style="height:${counts[i]?4+52*counts[i]/max:0}px"></i>${m.slice(0,3)}</button>`).join('');
  document.querySelectorAll('.month').forEach(b=>b.onclick=()=>showMonth(+b.dataset.month));
  showMonth(counts.findIndex(Boolean));}
function showMonth(m){selectedMonth=m;document.querySelectorAll('.month').forEach(b=>b.classList.toggle('selected',+b.dataset.month===m));renderMap();renderLog();}
function renderLog(){const items=monthItems().filter(r=>r.type!=='Route'&&r.type!=='Arrival');let day='';
  $('monthTitle').textContent=MONTHS[selectedMonth];
  $('monthSummary').textContent=items.length?`${items.length} visits and journeys`:'No visits or journeys this month.';
  $('activityList').innerHTML=items.map((r,i)=>{const d=r.date.toLocaleDateString(undefined,{weekday:'long',day:'numeric'}),head=d===day?'':`<h3>${d}</h3>`;day=d;return `${head}<button class="entry" data-i="${i}"><time>${r.date.toLocaleTimeString(undefined,{hour:'2-digit',minute:'2-digit'})}</time><span>${escapeHtml(r.name)}<small>${r.type==='Visit'?r.coord.map(n=>n.toFixed(4)).join(', '):r.km?fmtDistance(r.km):''}</small></span></button>`;}).join('');
  document.querySelectorAll('.entry').forEach(b=>b.onclick=()=>map.setView(items[b.dataset.i].coord,15));}
function renderMap(){const items=monthItems();if(routeLayer)map.removeLayer(routeLayer);if(markersLayer)map.removeLayer(markersLayer);routeLayer=L.layerGroup().addTo(map);markersLayer=L.layerGroup().addTo(map);
  const lines=[];let prev;for(const r of items.filter(r=>r.type==='Route')){if(!prev||(prev.seg!==r.seg&&r.date-prev.date>108e5))lines.push([]);lines[lines.length-1].push(r.coord);prev=r;}
  lines.forEach(l=>L.polyline(l,{color:'#9b8cff',weight:3}).addTo(routeLayer));
  items.filter(r=>r.type!=='Route').forEach(r=>L.circleMarker(r.coord,{radius:5,color:'#090d16',weight:1,fillColor:'#63d9dc',fillOpacity:1}).bindPopup(`${escapeHtml(r.name)}<br>${r.date.toLocaleString()}`).addTo(markersLayer));
  if(items.length)map.fitBounds(L.latLngBounds(items.map(r=>r.coord)).pad(.15),{maxZoom:14});}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function stop(){if(timer){clearInterval(timer);timer=null;}$('playButton').textContent='Play by month';}
$('uploadButton').onclick=()=>$('fileInput').click();$('fileInput').addEventListener('change',async e=>{const file=e.target.files[0];if(!file)return;try{loadData(JSON.parse(await file.text()),file.name);}catch(err){alert('Could not read this JSON file. Make sure it is valid JSON.');}e.target.value='';});$('yearSelect').addEventListener('change',e=>{selectedYear=+e.target.value;stop();render();});const step=n=>{if(records.length)showMonth((selectedMonth+n+12)%12);};
$('prevButton').onclick=()=>{stop();step(-1);};$('nextButton').onclick=()=>{stop();step(1);};
$('playButton').onclick=()=>{if(timer)return stop();if(!records.length)return;showMonth(0);$('playButton').textContent='Pause';timer=setInterval(()=>{if(selectedMonth===11)stop();else step(1);},1600);};
$('sampleButton').onclick=()=>{const data={semanticSegments:[]};const pts=[['2025-01-12T09:00:00Z',26.1445,91.7362,'Guwahati'],['2025-02-08T10:00:00Z',26.1830,91.7500,'Kamakhya'],['2025-03-18T08:00:00Z',27.4728,94.9120,'Jorhat'],['2025-04-10T08:00:00Z',26.1445,91.7362,'Guwahati'],['2025-06-21T08:00:00Z',25.5788,91.8933,'Shillong'],['2025-08-11T08:00:00Z',26.1830,91.7500,'Kamakhya'],['2025-10-05T08:00:00Z',27.4728,94.9120,'Jorhat'],['2025-12-16T08:00:00Z',26.1445,91.7362,'Guwahati']];for(let i=0;i<pts.length;i++){const [time,lat,lng,name]=pts[i];data.semanticSegments.push({startTime:time,endTime:time,visit:{topCandidate:{placeName:name,placeLocation:`geo:${lat},${lng}`}}});if(i>0){const prev=pts[i-1];data.semanticSegments.push({startTime:prev[0],endTime:time,activity:{topCandidate:{type:'IN_VEHICLE'}},startLocation:`geo:${prev[1]},${prev[2]}`,endLocation:`geo:${lat},${lng}`,timelinePath:[{time:prev[0],point:`geo:${prev[1]},${prev[2]}`},{time,point:`geo:${lat},${lng}`}]});}}loadData(data,'Demo timeline');};
// Fix browser-compatible type-label casing helper is deliberately kept local to this app.
