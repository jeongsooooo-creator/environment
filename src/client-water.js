const $=id=>document.getElementById(id);
const API_BASE=document.documentElement.dataset.apiBase||'';
const state={air:{data:null,busy:false,error:''},kw:{data:null,busy:false,error:''},bs:{data:null,busy:false,error:''}};
const meta={air:{agency:'한국환경공단',label:'초미세먼지',unit:'㎍/㎥',color:'#087f70'},kw:{agency:'K-water',label:'탁도',unit:'NTU',color:'#368ea5'},bs:{agency:'부산광역시',label:'pH',unit:'pH',color:'#7b9445'}};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const show=v=>v===null||v===undefined?'—':v;
const stamp=d=>new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date(d));
function opt(value,text){const o=document.createElement('option');o.value=value;o.textContent=text;return o;}
function airLast(){const d=state.air.data;return d?.rows.at(-1)||d?.stations.find(r=>r.station===d.station);}
function busanPoint(){const d=state.bs.data;return d?.rows.find(r=>r.id===$('bs-point').value)||d?.rows[0];}
function selected(){const key=$('series').value,m=meta[key],n=Number($('period').value);let rows=[];
  if(key==='air')rows=(state.air.data?.rows||[]).map(r=>({...r,value:r.pm25,label:r.time.slice(-5),status:r.pm25===null?r.flag||'미수신':'실측'})).slice(-n);
  if(key==='kw'){const end=state.kw.data?.end;const start=end?new Date(Date.parse(end+'T00:00:00Z')-(n-1)*86400000).toISOString().slice(0,10):'';rows=(state.kw.data?.rows||[]).filter(r=>r.time>=start).map(r=>({...r,value:r.turbidity,label:r.time.slice(5),status:r.turbidity===null?'미수신':'일간 실측'}));}
  if(key==='bs'){const point=busanPoint();rows=(state.bs.data?.rows||[]).filter(r=>r.dong===point?.dong).map(r=>({...r,value:r.ph,label:r.station,time:'측정시각 미제공',status:r.status||'상태 미제공'}));}
  return {key,m,rows};
}
function periodOptions(){const k=$('series').value,old=$('period').value,choices=k==='air'?[[24,'24시간'],[12,'12시간'],[6,'6시간']]:k==='kw'?[[30,'30일'],[14,'14일'],[7,'7일']]:[[0,'현재 조회값']];$('period').replaceChildren(...choices.map(([v,t])=>opt(v,t)));if(choices.some(c=>String(c[0])===old))$('period').value=old;$('period').disabled=k==='bs';}
function render(){const count=Object.values(state).filter(s=>s.data).length,loading=Object.values(state).some(s=>s.busy),errors=Object.entries(state).filter(([k,s])=>s.error);
  $('mode-title').textContent=errors.length?'일부 데이터 조회에 문제가 있습니다':count===3?'세 기관의 실제 환경 데이터가 연결되었습니다':loading?'기관별 데이터를 불러오고 있습니다':'환경 데이터 연결 상태';
  $('mode-desc').textContent=errors.length?errors.map(([k,s])=>meta[k].agency+': '+s.error).join(' / '):'대기질은 시간별, K-water는 일별 자료입니다. 부산 수질은 측정시각이 제공되지 않아 조회 시각을 표시합니다.';
  const air=airLast(),kw=state.kw.data?.rows.at(-1),bs=busanPoint();
  const items={air,kw,bs};
  for(const [k,s]of Object.entries(state)){const row=items[k],d=s.data;$(k+'-value').textContent=show(k==='air'?row?.pm25:k==='kw'?row?.turbidity:row?.ph);$(k+'-station').textContent=row?(k==='air'?'부산 · ':k==='bs'?d.districtName+' · ':'')+row.station:'조회 데이터 없음';
    $(k+'-detail').textContent=k==='bs'&&d?'측정시각 미제공 · 조회 '+stamp(d.receivedAt)+' KST':row?'측정 '+row.time+(k==='air'?' KST · 1시간 측정값':' · 일간 자료'):'측정 시각 —';
    const badge=document.querySelectorAll('.state')[['air','kw','bs'].indexOf(k)];badge.textContent=s.error?(d?'이전 수신 자료':'조회 오류'):s.busy?'조회 중':row?(k==='kw'?'일간 실측':k==='bs'?row.status||'현재 조회값':row.pm25===null?row.flag||'미수신':'실측'):'자료 없음';
    $(k+'-status').textContent=s.error?'조회 오류':d?'연결 완료':'조회 중';$(k+'-status-desc').textContent=d?(k==='air'?'부산 '+d.stations.length+'개 측정소':k==='kw'?d.plant.name+' · 최근 30일 조회':d.districtName+' · '+d.rows.length+'개 조회 항목'):s.error||'공식 API 조회 중';
  }
  $('air-details-caption').textContent=air ? (state.air.error?'갱신 실패 · 이전 수신 자료 · ':'')+air.station+' 측정소 · '+air.time+' (한국 시각)' : '측정소 정보를 불러오지 못했습니다.';
  $('pollutant-details').innerHTML=[['초미세먼지','PM₂.₅',air?.pm25,'㎍/㎥','호흡기 깊숙이 들어갈 수 있는 작은 입자'],['미세먼지','PM₁₀',air?.pm10,'㎍/㎥','공기 중에 떠 있는 먼지 입자'],['오존','O₃',air?.ozone,'ppm','햇빛과 대기오염물질의 반응으로 생성되는 기체']].map(([label,symbol,value,unit,description])=>'<div class="pollutant-item"><strong>'+label+' <span>'+symbol+'</span></strong><div class="pollutant-value">'+show(value)+' <small>'+unit+'</small></div><p>'+description+'</p></div>').join('');
  $('extra-air').textContent=air?'PM₁₀ '+show(air.pm10)+' ㎍/㎥ · 오존 '+show(air.ozone)+' ppm':'관측값 미수신';
  $('extra-kw').textContent=kw?'pH '+show(kw.ph)+' · 잔류염소 '+show(kw.chlorine)+' mg/L':'최근 30일 내 수질 자료 없음';
  $('extra-bs').textContent=bs?'탁도 '+show(bs.turbidity)+' NTU · 잔류염소 '+show(bs.chlorine)+' mg/L':'검사지점 데이터 없음';
  $('station').disabled=state.air.busy;$('kw-plant').disabled=state.kw.busy;$('bs-district').disabled=state.bs.busy;$('bs-point').disabled=state.bs.busy;
  $('refresh').disabled=loading;$('refresh').textContent=loading?'업데이트 중…':'🔄 지금 업데이트';
  const updateTime=s=>s.updatedAt?stamp(s.updatedAt)+(s.error?' (갱신 실패)':''):(s.error?'조회 실패':'—');
  $('refresh-times').textContent='마지막 성공 조회 · 대기질 '+updateTime(state.air)+' · 정수장 수질 '+updateTime(state.kw)+' · 부산 수돗물 '+updateTime(state.bs)+' (한국 시각)';
  $('poll-status').textContent='페이지가 열려 있으면 10분마다 조회 · '+count+'/3 기관 수신';
  const {key,m,rows}=selected(),d=state[key].data;
  $('graph-title').textContent=key==='bs'?'검사지점별 현재 pH':'시간에 따른 변화';
  $('chart-caption').textContent=m.label+' · '+m.unit+' · '+(key==='bs'?(d?.districtName||'')+' / 동코드 '+(bs?.dong||'—'):key==='kw'?'최근 '+$('period').value+'일':'최근 '+$('period').value+'시간');
  $('chart-foot').textContent=key==='bs'?'출처: 부산광역시 · 같은 동코드의 검사지점 비교 · 시간 추이가 아닙니다.':key==='kw'?'출처: 한국수자원공사 · 일간 수질 · 최신 측정일 '+(kw?.time||'—'):'출처: 한국환경공단 에어코리아 · 미확정 실시간 자료 · 빈 구간은 결측값';
  $('table-caption').textContent=d?m.agency+' · 조회 '+stamp(d.receivedAt)+' KST'+(key==='bs'?' · 측정시각 미제공':''): '데이터 조회 대기';
  $('download').disabled=!rows.length;
  $('rows').innerHTML=rows.length?rows.slice().reverse().map(r=>'<tr><td>'+esc(r.time)+'</td><td>'+m.agency+'</td><td>'+esc(r.station)+(key==='bs'?' · 동코드 '+esc(r.dong):'')+'</td><td>'+m.label+'</td><td>'+show(r.value)+' '+m.unit+'</td><td>'+esc(r.status)+'</td></tr>').join(''):'<tr><td colspan="6">조회 기간에 수신된 자료가 없습니다.</td></tr>';
  $('mobile-records').innerHTML=rows.length?rows.slice().reverse().map(r=>'<article class="record-card"><div class="record-card-top"><div class="record-card-time">'+esc(r.time)+'</div><div class="record-card-value">'+show(r.value)+' <small>'+m.unit+'</small></div></div><div class="record-card-point">'+esc(r.station)+(key==='bs'?' · 동코드 '+esc(r.dong):'')+'</div><div class="record-card-meta">'+m.agency+' · '+m.label+' · '+esc(r.status)+'</div></article>').join(''):'<p class="record-empty">조회 기간에 수신된 자료가 없습니다.</p>';
  draw(rows,m,key);
}
function draw(rows,m,key){const good=rows.filter(r=>r.value!==null);if(!good.length){$('chart').innerHTML='<div class="empty"><strong>표시할 관측값이 없습니다</strong><p>조회 기간이나 해당 지점의 수신 상태를 확인하세요.</p></div>';return;}
  const narrow=window.matchMedia('(max-width:760px)').matches,W=narrow?360:720,H=narrow?230:245,L=narrow?39:48,R=15,T=20,B=35,vals=good.map(r=>r.value);let min=Math.min(...vals),max=Math.max(...vals),pad=Math.max((max-min)*.35,key==='air'?3:.025);min=key==='bs'?0:Math.max(0,min-pad);max+=pad;const x=i=>L+(i+.5)*(W-L-R)/rows.length,y=v=>T+(max-v)*(H-T-B)/(max-min);let svg='';
  for(let i=0;i<5;i++){const v=min+(max-min)*i/4,yy=y(v);svg+='<line x1="'+L+'" y1="'+yy+'" x2="'+(W-R)+'" y2="'+yy+'" stroke="#e5ebe4"/><text x="'+(L-9)+'" y="'+(yy+4)+'" text-anchor="end" fill="#73847a" font-size="11">'+v.toFixed(key==='air'?0:2)+'</text>';}
  let seg=[];const flush=()=>{if(seg.length)svg+='<polyline points="'+seg.join(' ')+'" fill="none" stroke="'+m.color+'" stroke-width="2.5"/>';seg=[];};
  rows.forEach((r,i)=>{if(key!=='bs'){if(r.value===null)flush();else seg.push(x(i)+','+y(r.value));}if(i%Math.ceil(rows.length/(narrow?4:6))===0||i===rows.length-1)svg+='<text x="'+x(i)+'" y="'+(H-8)+'" text-anchor="middle" fill="#73847a" font-size="11">'+esc(r.label.length>7?r.label.slice(0,6)+'…':r.label)+'</text>';});flush();
  rows.forEach((r,i)=>{if(r.value===null)return;const title=esc((key==='bs'?r.station:r.time)+' · '+r.value+' '+m.unit);svg+=key==='bs'?'<rect x="'+(x(i)-Math.min(22,(W-L-R)/rows.length*.3))+'" y="'+y(r.value)+'" width="'+Math.min(44,(W-L-R)/rows.length*.6)+'" height="'+(H-B-y(r.value))+'" fill="'+m.color+'" rx="3"><title>'+title+'</title></rect>':'<circle cx="'+x(i)+'" cy="'+y(r.value)+'" r="3" fill="'+m.color+'"><title>'+title+'</title></circle>';});
  $('chart').innerHTML='<svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+m.label+(key==='bs'?' 검사지점별 현재 비교':' 실측 추이')+'. 상세값은 아래 표 참고.">'+svg+'</svg>';
}
async function load(key,param){const s=state[key];if(s.busy)return;s.busy=true;render();const routes={air:'/api/air',kw:'/api/kwater',bs:'/api/busan'};try{
  const r=await fetch(API_BASE+routes[key]+(param?'?'+new URLSearchParams(param):''),{cache:'no-store',credentials:'omit'}),data=await r.json();if(!r.ok)throw new Error(data.error);s.data=data;s.error='';
  if(key==='air'){$('station').replaceChildren(...data.stations.map(r=>opt(r.station,r.station+(r.pm25===null?' · 미수신':''))));$('station').value=data.station;}
  if(key==='kw'){$('kw-plant').replaceChildren(...data.plants.map(p=>opt(p.code,p.name)));$('kw-plant').value=data.plant.code;}
  if(key==='bs'){const old=$('bs-point').value;$('bs-district').replaceChildren(...Object.entries(data.districts).map(([c,n])=>opt(c,n)));$('bs-district').value=data.district;$('bs-point').replaceChildren(...data.rows.map(p=>opt(p.id,p.station+' · 동코드 '+p.dong)));if(data.rows.some(p=>p.id===old))$('bs-point').value=old;}
  s.updatedAt=new Date();}catch(e){s.error=({KEY_MISSING:'서버 인증키 확인 필요',API_RESPONSE_ERROR:'기관 응답 오류 · 승인 상태와 호출 한도 확인',UPSTREAM_UNAVAILABLE:'기관 연결 지연 · 잠시 후 다시 조회',NO_DATA:'조회 자료 없음'})[e.message]||'조회 실패 · 잠시 후 다시 시도';}finally{s.busy=false;render();}}

// Station coordinates are used locally; the device location is not sent to the station data server.
let locationRequest = 0;
function stationDistance(lat1, lon1, lat2, lon2) {
  const rad = Math.PI / 180, dLat = (lat2-lat1)*rad, dLon = (lon2-lon1)*rad;
  const a = Math.sin(dLat/2)**2 + Math.cos(lat1*rad)*Math.cos(lat2*rad)*Math.sin(dLon/2)**2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(a)));
}
async function locateAirStation() {
  const request = ++locationRequest, status = $('air-location-status'), button = $('locate-air');
  if (!navigator.geolocation) { status.textContent='이 브라우저에서는 위치를 확인할 수 없습니다. 측정소를 직접 선택해 주세요.'; return; }
  button.disabled=true; status.textContent='현재 위치를 확인 중입니다…';
  try {
    const position = await new Promise((resolve,reject)=>navigator.geolocation.getCurrentPosition(resolve,reject,{timeout:15000,maximumAge:0}));
    if (!inspectionState.manual) resolveWaterLocation(position.coords.latitude,position.coords.longitude);
    if (request!==locationRequest) return;
    if (!state.air.data || state.air.busy) throw new Error('AIR_UNAVAILABLE');
    status.textContent='가까운 부산 측정소를 찾는 중입니다…';
    const response=await fetch('https://raw.githubusercontent.com/jeongsooooo-creator/travel-information/airkorea-data/airkorea.json',{cache:'no-store',signal:AbortSignal.timeout(8000)});
    if (!response.ok) throw new Error('STATIONS_UNAVAILABLE');
    const coords=await response.json();
    if (request!==locationRequest) return;
    if (!Array.isArray(coords)) throw new Error('STATIONS_UNAVAILABLE');
    const available=new Set(state.air.data.stations.map(s=>s.station));
    const counts=new Map();
    for (const s of coords) counts.set(s.name,(counts.get(s.name)||0)+1);
    const candidates=coords.filter(s=>available.has(s.name)&&counts.get(s.name)===1&&Number.isFinite(s.lat)&&Number.isFinite(s.lng))
      .map(s=>({name:s.name,distance:stationDistance(position.coords.latitude,position.coords.longitude,s.lat,s.lng)}))
      .sort((a,b)=>a.distance-b.distance);
    const nearest=candidates[0];
    if (!nearest || nearest.distance>25) { status.textContent='25km 이내 부산 측정소를 찾지 못했습니다. 측정소를 직접 선택해 주세요.'; return; }
    if (state.air.busy) throw new Error('AIR_UNAVAILABLE');
    if (state.air.data.station!==nearest.name) await load('air',{station:nearest.name});
    if (request!==locationRequest) return;
    if (state.air.error || state.air.data?.station!==nearest.name) throw new Error('AIR_UNAVAILABLE');
    status.textContent='현재 위치에서 가까운 '+nearest.name+' 측정소 · 약 '+nearest.distance.toFixed(1)+'km';
  } catch (error) {
    if (request!==locationRequest) return;
    status.textContent=error?.code===1?'위치 접근이 차단됐습니다. 위치 권한을 허용하거나 측정소를 직접 선택해 주세요.':
      error?.code===3?'위치 확인 시간이 초과됐습니다. 다시 시도하거나 측정소를 직접 선택해 주세요.':
      error?.message==='STATIONS_UNAVAILABLE'?'측정소 위치를 불러오지 못했습니다. 직접 선택해 주세요.':
      '위치 또는 측정소를 확인하지 못했습니다. 다시 시도하거나 직접 선택해 주세요.';
  } finally { if(request===locationRequest) button.disabled=false; }
}


const inspectionState={data:null,manual:false,request:0};
const inspectionRegions=[['서울특별시','서울'],['부산광역시','부산'],['대구광역시','대구'],['인천광역시','인천'],['광주광역시','광주'],['대전광역시','대전'],['울산광역시','울산'],['세종특별자치시','세종'],['경기도','경기'],['강원특별자치도','강원'],['충청북도','충북'],['충청남도','충남'],['전북특별자치도','전북'],['전라남도','전남'],['경상북도','경북'],['경상남도','경남'],['제주특별자치도','제주']];
const regionAliases={'강원도':'강원특별자치도','전라북도':'전북특별자치도','서울':'서울특별시','부산':'부산광역시','대구':'대구광역시','인천':'인천광역시','광주':'광주광역시','대전':'대전광역시','울산':'울산광역시','세종':'세종특별자치시','경기':'경기도','충북':'충청북도','충남':'충청남도','전북':'전북특별자치도','전남':'전라남도','경북':'경상북도','경남':'경상남도','제주':'제주특별자치도','Busan':'부산광역시','Seoul':'서울특별시','Incheon':'인천광역시','Daegu':'대구광역시','Daejeon':'대전광역시','Ulsan':'울산광역시','Gwangju':'광주광역시','Sejong':'세종특별자치시','Gyeonggi-do':'경기도','Gangwon-do':'강원특별자치도','Jeju-do':'제주특별자치도'};
function inspectionNormalize(value){const v=String(value||'').trim();const aliases=Object.entries(regionAliases).find(([alias])=>v===alias||v.startsWith(alias+' '));return aliases?.[1]||inspectionRegions.find(([full,short])=>v===full||v.startsWith(full+' ')||v.startsWith(short+' '))?.[0]||'';}
function inspectionFormat(v,unit){return v===null||v===undefined||String(v).trim()===''||v==='-'?'자료 없음':String(v)+(unit?' '+unit:'');}
function renderInspection(){
 const region=$('inspection-region').value,select=$('inspection-station'),result=$('inspection-result');
 if(!inspectionState.data){select.disabled=true;result.textContent='검사자료가 아직 준비되지 않았거나 연결할 수 없습니다.';return;}
 const records=inspectionState.data.records.filter(r=>inspectionNormalize(r.operator)===region);
 if(!region){select.replaceChildren(opt('','시도를 선택하세요'));select.disabled=true;result.textContent='시도를 선택해 주세요.';return;}
 const old=select.value;select.replaceChildren(...records.map((r,i)=>opt(String(i),r.name+' · '+r.operator)));select.disabled=!records.length;
 if(!records.length){select.replaceChildren(opt('','검사자료 없음'));result.textContent='이 지역의 검사자료가 없습니다. 정수장이 없다는 뜻은 아닙니다.';return;}
 if(old!==''&&Number(old)<records.length)select.value=old;else select.value='0';
 const r=records[Number(select.value)];result.replaceChildren();
 for(const [tag,text] of [['strong',r.name+' 정수장 · '+r.operator],['div','채수일 '+(r.sampleDate||r.inspectionMonth||'미제공')+' · 정기 검사자료'],['div','탁도 '+inspectionFormat(r.turbidity,'NTU')+' · pH '+inspectionFormat(r.ph,'')+' · 잔류염소 '+inspectionFormat(r.chlorine,'mg/L')],['div','자료 수집 '+stamp(inspectionState.data.collectedAt)+' (한국 시각)']]){const el=document.createElement(tag);el.textContent=text;result.append(el);}
}
async function loadInspection(){try{const r=await fetch('https://raw.githubusercontent.com/jeongsooooo-creator/environment/water-quality-data/water-quality.json',{cache:'no-store',signal:AbortSignal.timeout(10000)});if(!r.ok)throw Error();const d=await r.json();if(!Array.isArray(d.records)||!Number.isFinite(Date.parse(d.collectedAt)))throw Error();inspectionState.data=d;renderInspection();}catch{inspectionState.data=null;renderInspection();}}
async function resolveWaterLocation(lat,lng){
 const request=++inspectionState.request;
 $('inspection-location').textContent='현재 위치의 시도를 확인 중입니다…';
 try {
  const params=new URLSearchParams({lat:String(lat),lon:String(lng),limit:'1',lang:'ko'});
  const response=await fetch('https://photon.komoot.io/reverse?'+params,{signal:AbortSignal.timeout(8000)});
  if(!response.ok)throw Error('geocode');
  const data=await response.json();
  if(request!==inspectionState.request||inspectionState.manual)return;
  const props=data.features?.[0]?.properties||{};
  if(props.countrycode&&String(props.countrycode).toUpperCase()!=='KR')throw Error('country');
  const region=[props.state,props.county,props.city,props.name].map(inspectionNormalize).find(Boolean);
  if(!region)throw Error('region');
  $('inspection-region').value=region;
  $('inspection-location').textContent='현재 위치 기준 · '+region+' (수도사업자 기준)';
  $('inspection-station').value='';
  renderInspection();
 }catch{
  if(request===inspectionState.request&&!inspectionState.manual)
   $('inspection-location').textContent='시도를 자동으로 확인하지 못했습니다. 직접 선택해 주세요.';
 }
}
$('inspection-region').append(...inspectionRegions.map(([name])=>opt(name,name)));
$('inspection-region').onchange=()=>{inspectionState.manual=true;++inspectionState.request;$('inspection-location').textContent='직접 선택한 시도 · 수도사업자 기준';$('inspection-station').value='';renderInspection();};
$('inspection-station').onchange=renderInspection;loadInspection();
function all(){return Promise.all([load('air',state.air.data?{station:$('station').value}:null),load('kw',state.kw.data?{plant:$('kw-plant').value}:null),load('bs',state.bs.data?{district:$('bs-district').value}:null)]);}
$('today').textContent=new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',year:'numeric',month:'long',day:'numeric'}).format(new Date())+' · KST';
$('series').onchange=()=>{periodOptions();render();};$('period').onchange=render;$('station').onchange=()=>{++locationRequest;$('locate-air').disabled=false;$('air-location-status').textContent='직접 선택한 측정소입니다.';load('air',{station:$('station').value});};$('locate-air').onclick=locateAirStation;$('kw-plant').onchange=()=>load('kw',{plant:$('kw-plant').value});$('bs-district').onchange=()=>load('bs',{district:$('bs-district').value});$('bs-point').onchange=render;$('refresh').onclick=all;
$('download').onclick=()=>{const {key,m,rows}=selected(),d=state[key].data;const data=[['관측일시(KST)','조회시각(UTC)','기관','측정지점','동코드','항목','값','단위','상태'],...rows.map(r=>[r.time,d.receivedAt,m.agency,r.station,r.dong||'',m.label,r.value??'',m.unit,r.status])];const csv=data.map(r=>r.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n'),a=document.createElement('a'),u=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}));a.href=u;a.download='환경한눈에_실측_'+key+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);};
periodOptions();render();all().then(()=>{if(locationRequest===0)locateAirStation();});setInterval(()=>{if(!document.hidden)all();},600000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)all();});
let resizeTimer;window.addEventListener('resize',()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(render,150);});
