const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];
const escapeHTML = (value) => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// Display concise venue names while keeping original source values in exports.
const venueLabel = value => String(value ?? '').replace(/\s*\([^)]*\)\s*$/, '').trim() || 'Venue not specified';
const flagLabel = value => {
  if (!value || value === 'NONE') return 'No flags';
  const labels = {'WINDOW_AVERAGE_DIFFERS':'Window and journey means differ','DATE_AFTER_AS_OF':'After source date cutoff','UNVERIFIED_SOURCE_STATUS':'Source not independently verified'};
  return String(value).split(/[|;]/).map(part => labels[part.trim()] || part.trim().replaceAll('_',' ').toLowerCase()).join('; ');
};
const count = (n) => Number(n).toLocaleString('en-US');
const decimal = (n, digits = 1) => Number.isFinite(n) ? n.toFixed(digits) : '—';
const average = (rows, key) => {
  const values = rows.map(r => r[key]).filter(v => typeof v === 'number' && Number.isFinite(v));
  return values.length ? values.reduce((a,b) => a+b, 0) / values.length : NaN;
};
const unpack = (table) => table.rows.map(row => Object.fromEntries(table.columns.map((key, i) => [key, row[i]])));
const memo = new Map();
async function loadJSON(path) {
  if (!memo.has(path)) memo.set(path, fetch(path).then(response => {
    if (!response.ok) throw new Error(`Could not load ${path} (${response.status}).`);
    return response.json();
  }).catch(error => { memo.delete(path); throw error; }));
  return memo.get(path);
}
const state = {type:'windows', site:'', meal:'', venue:'', page:0, rows:[], columns:[], filtered:[], request:0};
const dataCache = {};
async function observationData() {
  if (dataCache.source) return dataCache.source;
  const raw = await loadJSON('data/observations.json');
  const windows = raw['observation-windows'];
  const journeys = raw['customer-journeys'];
  const windowRows = unpack(windows);
  const windowMap = new Map(windowRows.map(row => [row.record_id, row]));
  const normalize = (row) => ({...row, meal_context:row.meal_context || (Number((row.time_block || '').slice(0,2)) < 16 ? 'Lunch' : 'Dinner')});
  const journeyRows = unpack(journeys).map(row => {
    const window = windowMap.get(row.window_key || row.window_id) || {};
    return normalize({...row, district:row.district || window.district || row.site_id, date:row.date || window.date, time_block:row.time_block || window.time_block});
  });
  dataCache.source = {windows:windowRows.map(normalize), journeys:journeyRows, windowColumns:windows.columns, journeyColumns:journeys.columns};
  return dataCache.source;
}
function options(selector, values, initial) {
  $(selector).innerHTML = `<option value="">${escapeHTML(initial)}</option>` + values.map(([value,label]) => `<option value="${escapeHTML(value)}">${escapeHTML(label)}</option>`).join('');
}
async function switchObservations(reset = false) {
  const request = ++state.request;
  $('#observation-status').textContent = 'Loading observation records…';
  try {
    const data = await observationData();
    if (request !== state.request) return;
    if (reset) {
      state.site = ''; state.meal = ''; state.venue = ''; state.page = 0;
      const sites = [...new Map(data.windows.map(r => [r.site_id, r.district])).entries()];
      options('#site-filter', sites, 'All locations');
      options('#venue-filter', [...new Set(data.windows.map(r => r.venue_type))].map(v=>[v,venueLabel(v)]), 'All venue types');
      $('#meal-filter').value = ''; $('#venue-filter').value = '';
    }
    state.rows = data[state.type];
    state.columns = data[state.type === 'windows' ? 'windowColumns' : 'journeyColumns'];
    const suffix = state.type === 'windows' ? 'observation-windows' : 'customer-journeys';
    $('#observation-download').href = `downloads/source-${suffix}.csv`;
    renderObservations();
  } catch (error) {
    if (request !== state.request) return;
    $('#observation-status').textContent = `${error.message} Please reload the page or download the files below.`;
  }
}
function renderObservations() {
  const rows = state.rows.filter(row => (!state.site || row.site_id===state.site) && (!state.meal || row.meal_context===state.meal) && (!state.venue || row.venue_type===state.venue));
  state.filtered = rows;
  const windows = state.type === 'windows';
  const locations = new Set(rows.map(r=>r.site_id)).size;
  const dates = rows.map(r=>r.date).filter(Boolean).sort();
  $('#observation-status').textContent = `${count(rows.length)} ${windows?'window':'journey'} records · ${locations} ${locations===1?'catchment area':'catchment areas'}${dates.length?' · '+dates[0]+' to '+dates.at(-1):''}`;
  const metrics = [
    [count(rows.length), '', windows?'Observation windows':'Customer journeys'],
    [decimal(average(rows, windows?'avg_queue_min':'queue_min')), 'min', 'Average ordering queue'],
    [decimal(average(rows, windows?'avg_order_to_pickup_min':'order_to_pickup_min')), 'min', 'Average order to pickup'],
    [windows?decimal(average(rows,'seat_occupancy_share')*100,0):decimal(average(rows,'total_experience_min')), windows?'%':'min', windows?'Average seat occupancy':'Average total experience']
  ];
  $('#metrics').innerHTML = metrics.map(([value,unit,label])=>`<div class="metric"><span class="metric-value">${value}<small>${unit}</small></span><span class="metric-label">${label}</span></div>`).join('');
  $('#chart-subtitle').textContent = `Average per ${windows?'observation window':'customer journey'} · minutes`;
  renderCharts(rows, windows);
  renderObservationTable();
  $('#method-content').innerHTML = '<p><strong>Observation coverage.</strong> 160 observation windows and 1,379 linked customer journeys across the Admiralty, Mong Kok, Tsuen Wan and Sha Tin catchment areas. Specific branch addresses are not recorded for these area-level observations.</p><p>Window averages and individual-journey averages are reported separately. Total experience may include stages beyond ordering and pickup. All source records and quality flags are retained in the downloads, including checks based on the source cutoff of 30 November 2026.</p>';
}
function groupedAverages(rows, key, windows) {
  const groups = new Map();
  for (const row of rows) { const label=row[key] || 'Not supplied'; if (!groups.has(label)) groups.set(label,[]); groups.get(label).push(row); }
  return [...groups].map(([label, items])=>({label,queue:average(items,windows?'avg_queue_min':'queue_min'),pickup:average(items,windows?'avg_order_to_pickup_min':'order_to_pickup_min')}));
}
function renderCharts(rows, windows) {
  const sites = groupedAverages(rows, 'district', windows);
  const maximum = Math.max(1,...sites.map(s=>s.queue+s.pickup));
  $('#site-chart').innerHTML = sites.length?sites.map(s=>`<div class="bar-row"><span>${escapeHTML(s.label)}</span><div class="bar-track" title="Queue ${decimal(s.queue)} min; pickup ${decimal(s.pickup)} min"><span class="bar-queue" style="width:${s.queue/maximum*100}%"></span><span class="bar-pickup" style="width:${s.pickup/maximum*100}%"></span></div><span class="bar-value">${decimal(s.queue+s.pickup)}</span></div>`).join(''):'<p class="empty">No matching records.</p>';
  $('#site-chart').setAttribute('aria-label',sites.map(s=>`${s.label}: ordering queue ${decimal(s.queue)} minutes, order to pickup ${decimal(s.pickup)} minutes`).join('; ') || 'No matching records');
  const times = groupedAverages(rows,'time_block',windows).sort((a,b)=>a.label.localeCompare(b.label));
  const maximumTime = Math.max(1,...times.map(s=>s.queue+s.pickup));
  $('#time-chart').innerHTML = times.length?times.map(s=>`<div class="time-bar-wrap" title="${escapeHTML(s.label)}: ${decimal(s.queue+s.pickup)} minutes"><span class="time-value">${decimal(s.queue+s.pickup)}</span><div class="time-bar" style="height:${(s.queue+s.pickup)/maximumTime*125}px"></div><span class="time-label">${escapeHTML(s.label.split('-')[0])}</span></div>`).join(''):'<p class="empty">No matching records.</p>';
  $('#time-chart').setAttribute('aria-label',times.map(s=>`${s.label}: ${decimal(s.queue+s.pickup)} minutes combined waiting`).join('; ') || 'No matching records');
}
function renderObservationTable() {
  const windows = state.type==='windows';
  const pages = Math.max(1,Math.ceil(state.filtered.length/10));
  state.page=Math.min(Math.max(0,state.page),pages-1);
  const start=state.page*10;
  const columns=windows?['Record / location','Date / time','Arrivals','Timed journeys','Queue (min)','Pickup (min)','Quality flags']:['Record / location','Date / time','Channel','Queue (min)','Pickup (min)','Experience (min)','Quality flags'];
  $('#observation-table thead').innerHTML='<tr>'+columns.map((label,i)=>`<th${i>=2&&i<6?' class="numeric"':''} scope="col">${label}</th>`).join('')+'</tr>';
  $('#observation-table tbody').innerHTML=state.filtered.slice(start,start+10).map(row=>{
    const first=`<td>${escapeHTML(row.record_id)}<small>${escapeHTML(row.district)}${row.venue_type?'<br>'+escapeHTML(venueLabel(row.venue_type)):''}</small></td><td>${escapeHTML(row.date)}<small>${escapeHTML(row.time_block)}</small></td>`;
    const values=windows?[row.arrivals_30min,row.timed_journeys_n,decimal(row.avg_queue_min),decimal(row.avg_order_to_pickup_min)]:[row.ordering_channel,decimal(row.queue_min),decimal(row.order_to_pickup_min),decimal(row.total_experience_min)];
    const flags=`<span class="row-flags">${escapeHTML(flagLabel(row.quality_flags))}</span>`;
    return '<tr>'+first+values.map(v=>`<td class="numeric">${escapeHTML(v ?? '—')}</td>`).join('')+'<td>'+flags+'</td></tr>';
  }).join('') || '<tr><td colspan="7" class="empty">No matching records. Reset filters to see all records.</td></tr>';
  $('#table-title').textContent=windows?'Observation windows':'Customer journeys';
  $('#table-count').textContent=`${count(state.filtered.length)} matching records`;
  $('#observation-page').textContent=state.filtered.length?`${count(start+1)}–${count(Math.min(start+10,state.filtered.length))} of ${count(state.filtered.length)}`:'0 records';
  $('#observation-prev').disabled=state.page===0;
  $('#observation-next').disabled=state.page>=pages-1;
}
$('#record-type').addEventListener('change',event=>{state.type=event.target.value;state.page=0;switchObservations();});
for (const [selector,key] of [['#site-filter','site'],['#meal-filter','meal'],['#venue-filter','venue']]) $(selector).addEventListener('change',event=>{state[key]=event.target.value;state.page=0;renderObservations();});
$('#reset-observations').addEventListener('click',()=>switchObservations(true));
$('#observation-prev').addEventListener('click',()=>{state.page--;renderObservationTable();});
$('#observation-next').addEventListener('click',()=>{state.page++;renderObservationTable();});
function csvCell(value) { let s=String(value??''); if (/^[=+@\t\r]/.test(s)||/^-[^0-9]/.test(s)) s="'"+s; return '"'+s.replaceAll('"','""')+'"'; }
$('#observation-download').addEventListener('click',event=>{
  if (!state.rows.length) return;
  event.preventDefault();
  const lines=[state.columns,...state.filtered.map(row=>state.columns.map(key=>row[key]))];
  const blob=new Blob(['\uFEFF'+lines.map(row=>row.map(csvCell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'});
  const link=document.createElement('a');const url=URL.createObjectURL(blob);link.href=url;link.download=`source-${state.type}-filtered.csv`;link.click();setTimeout(()=>URL.revokeObjectURL(url),5000);
});

let guideLoaded=false;
$('#discussion-guide').addEventListener('toggle',async event=>{
  if (!event.target.open || guideLoaded) return;
  try {
    const guide=await loadJSON('data/discussion-guide.json');
    $('#guide-content').innerHTML='<div class="guide-roles">'+guide.roles.map(([role,description])=>`<div class="guide-role"><strong>${escapeHTML(role)}</strong><p>${escapeHTML(description)}</p></div>`).join('')+'</div>'+guide.sections.map(section=>`<section class="guide-section"><h3>${escapeHTML(section.title)}<span>${escapeHTML(section.time)}</span></h3><p class="guide-cue">${escapeHTML(section.cue)}</p><dl>${section.turns.map(([speaker,text])=>`<div class="guide-turn"><dt>${escapeHTML(speaker)}</dt><dd>${escapeHTML(text)}</dd></div>`).join('')}</dl></section>`).join('');
    guideLoaded=true;
  } catch(error) {$('#guide-content').textContent=`${error.message} The Word, PDF and text downloads remain available.`;}
});
// Open the guide automatically when reached through an in-page link.
function openHashSection() { const id=location.hash.slice(1);if (['discussion-guide','conversation-data'].includes(id)) document.getElementById(id).open=true; }
window.addEventListener('hashchange',openHashSection);openHashSection();

const conversation={data:null,type:'coded-responses',query:'',page:0};
async function loadConversations() {
  if (conversation.data) return;
  $('#conversation-status').textContent='Loading conversation records…';
  const raw=await loadJSON('data/conversations.json');conversation.data=Object.fromEntries(Object.entries(raw).map(([key,value])=>[key,unpack(value)]));
  $('#session-table tbody').innerHTML=conversation.data['focus-group-sessions'].map(r=>`<tr><td>${escapeHTML(r.group_id)}</td><td>${escapeHTML(r.district)}</td><td>${escapeHTML(r.session_date)}</td><td>${escapeHTML(r.group_composition)}</td><td>${escapeHTML(flagLabel(r.session_status))}</td></tr>`).join('');
}
function renderConversations() {
  if(!conversation.data)return;
  const query=conversation.query.trim().toLowerCase();
  const rows=conversation.data[conversation.type].filter(row=>!query||Object.values(row).some(v=>String(v??'').toLowerCase().includes(query)));
  const pages=Math.max(1,Math.ceil(rows.length/6));conversation.page=Math.min(Math.max(0,conversation.page),pages-1);
  const start=conversation.page*6;
  $('#conversation-status').textContent=rows.length?`${count(start+1)}–${count(Math.min(start+6,rows.length))} of ${count(rows.length)} records`:'No matching records.';
  $('#conversation-list').innerHTML=rows.slice(start,start+6).map(row=>{
    let title,text,status;
    if(conversation.type==='coded-responses'){title=row.coded_theme;text=escapeHTML(row.response_paraphrase);status='Response paraphrase';}
    if(conversation.type==='word-associations'){title=row.word;text=`Valence: ${escapeHTML(row.valence)} · Word rank: ${escapeHTML(row.word_rank)}`;status='Word association';}
    if(conversation.type==='ladder-chains'){title=row.attribute;text=`<strong>Functional consequence:</strong> ${escapeHTML(row.functional_consequence)}<br><strong>Psychological consequence:</strong> ${escapeHTML(row.psychological_consequence)}<br><strong>Value:</strong> ${escapeHTML(row.terminal_value)}`;status='Illustrative analyst ladder';}
    if(conversation.type==='review-summaries'){title=row.primary_theme;text=escapeHTML(row.review_paraphrase);status='Review paraphrase';}
    return `<article class="conversation-card"><span class="pill">${status}</span><h3>${escapeHTML(title)}</h3><p>${text}</p><div class="meta">${escapeHTML(row.record_id)}${row.group_id?' · '+escapeHTML(row.group_id):''}${row.district?' · '+escapeHTML(row.district):''}</div><details><summary>Source metadata &amp; quality flags</summary><dl>${Object.entries(row).filter(([key])=>!['response_paraphrase','review_paraphrase'].includes(key)).map(([key,value])=>`<dt>${escapeHTML(key)}</dt><dd>${escapeHTML(value??'Not supplied')}</dd>`).join('')}</dl></details></article>`;
  }).join('') || '<p class="empty">Try a different keyword or collection.</p>';
  $('#conversation-prev').disabled=conversation.page===0;$('#conversation-next').disabled=conversation.page>=pages-1;
  $('#conversation-download').href=`downloads/source-${conversation.type}.csv`;
}
$('#conversation-data').addEventListener('toggle',async event=>{
  if(!event.target.open)return;
  try{await loadConversations();renderConversations();}catch(error){$('#conversation-status').textContent=error.message+' Please use the source export below.';}
});
$('#conversation-type').addEventListener('change',event=>{conversation.type=event.target.value;conversation.page=0;renderConversations();});
$('#conversation-search').addEventListener('input',event=>{conversation.query=event.target.value;conversation.page=0;renderConversations();});
$('#conversation-prev').addEventListener('click',()=>{conversation.page--;renderConversations();});
$('#conversation-next').addEventListener('click',()=>{conversation.page++;renderConversations();});

const photoDialog=$('#photo-dialog');
$$('.photo').forEach(button=>button.addEventListener('click',()=>{const img=button.querySelector('img');$('#large-photo').src=img.src;$('#large-photo').alt=img.alt;$('#photo-download').href=img.src;photoDialog.showModal();}));
$('#close-photo').addEventListener('click',()=>photoDialog.close());
photoDialog.addEventListener('click',event=>{if(event.target===photoDialog){const rect=photoDialog.getBoundingClientRect();if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)photoDialog.close();}});
switchObservations(true);

