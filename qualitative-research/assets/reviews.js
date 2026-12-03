const $ = selector => document.querySelector(selector);
const esc = value => String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const dimensionMap = {'Food quality':'Food quality','Service speed':'Service efficiency','Waiting time':'Service efficiency','Digital ordering':'Service efficiency','Menu fit':'Menu'};
const dimensions = ['Food quality','Service efficiency','Menu'];
const implications = {
  'Food quality':{positive:'Protect the meal qualities customers already value, and check consistency across visits.',other:'Check food preparation, taste and portion consistency before choosing which meal changes to test.'},
  'Service efficiency':{positive:'Identify which ordering and pickup practices make the visit dependable.',other:'Investigate waiting-time predictability, pickup clarity and peak-hour service.'},
  'Menu':{positive:'Identify which meal options fit the occasion and should remain available.',other:'Check whether meal variety and availability fit lunch and shared dinner needs.'}
};
const state={rows:[],filtered:[],scope:'linked',tone:'',query:'',dimension:'',index:0,timer:null};
const sourceURL = row => {try {const url=new URL(row.source_url);return /^https?:$/.test(url.protocol)?url.href:null;}catch{return null;}};
const codes = row => [...new Set([row.primary_theme,row.secondary_theme].filter(Boolean))];
const rowDimensions = row => [...new Set(codes(row).map(code=>dimensionMap[code]).filter(Boolean))];
const baseRows = () => state.rows.filter(row=>(state.scope!=='linked'||sourceURL(row))&&(!state.tone||row.coded_tone===state.tone)&&(!state.query||[row.review_paraphrase,row.primary_theme,row.secondary_theme,row.branch,row.record_id].some(value=>String(value??'').toLowerCase().includes(state.query))));
function render() {
  const base=baseRows();
  state.filtered=base.filter(row=>!state.dimension||rowDimensions(row).includes(state.dimension));
  state.index=Math.min(Math.max(0,state.index),Math.max(0,state.filtered.length-1));
  $('#review-dimensions').innerHTML=dimensions.map(dimension=>{const total=base.filter(row=>rowDimensions(row).includes(dimension)).length;return `<button class="dimension-button${state.dimension===dimension?' selected':''}" type="button" data-dimension="${dimension}" aria-pressed="${state.dimension===dimension}"><span>${dimension}<strong>${total.toLocaleString('en-US')}</strong></span><i><b style="width:${base.length?total/base.length*100:0}%"></b></i></button>`;}).join('');
  $('#review-dimensions').querySelectorAll('button').forEach(button=>button.addEventListener('click',()=>{stop();state.dimension=state.dimension===button.dataset.dimension?'':button.dataset.dimension;state.index=0;render();}));
  const contextCount=base.filter(row=>codes(row).some(code=>!dimensionMap[code])).length;
  $('#review-context').textContent=`${contextCount.toLocaleString('en-US')} records also carry price, convenience or environment context. A review can have multiple codes.`;
  $('#review-select').innerHTML=state.filtered.map((row,index)=>`<option value="${index}">${esc(row.review_id || row.record_id)} · ${esc((row.review_paraphrase||'').slice(0,72))}${(row.review_paraphrase||'').length>72?'…':''}</option>`).join('');
  $('#review-select').disabled=!state.filtered.length;
  $('#review-select').value=String(state.index);
  showExample();
}
function showExample() {
  const row=state.filtered[state.index];
  $('#review-position').textContent=state.filtered.length?`Review ${state.index+1} of ${state.filtered.length.toLocaleString('en-US')}`:'No matching reviews';
  $('#review-selection').textContent=state.dimension||'All research dimensions';
  $('#review-prev').disabled=!row||state.index===0;$('#review-next').disabled=!row||state.index===state.filtered.length-1;$('#review-autoplay').disabled=state.filtered.length<2;
  $('#review-select').value=String(state.index);
  if(!row){$('#review-example').innerHTML='<p class="empty">Try a different tone, keyword or dimension.</p>';stop();return;}
  const selectedDimensions=rowDimensions(row),url=sourceURL(row);
  const nextQuestions=selectedDimensions.length?selectedDimensions.map(d=>implications[d][row.coded_tone==='positive'?'positive':'other']):['Keep value, location and the dining environment as context when interpreting restaurant choice.'];
  $('#review-example').innerHTML=`<div class="review-text"><span class="pill">${esc(row.coded_tone||'Tone not supplied')}</span><h3>Review summary</h3><p>${esc(row.review_paraphrase)}</p><div class="review-meta">${esc(row.platform||'Platform not supplied')} · ${esc(row.branch||row.district||'Location not supplied')}<br>${esc(row.review_date||'Date not supplied')} · ${esc(row.record_id)}</div>${url?`<a class="text-link" href="${esc(url)}" target="_blank" rel="noopener noreferrer">Open original review page</a>`:'<p class="review-link-note">Original-page link not supplied in this record.</p>'}</div><div class="conversion"><div><span class="conversion-label">THEME CODES</span><p>${codes(row).map(code=>`<span class="code-tag">${esc(code)}</span>`).join('')}</p></div><div><span class="conversion-label">RESEARCH DIMENSIONS</span><p>${selectedDimensions.length?selectedDimensions.map(d=>`<strong>${esc(d)}</strong>`).join('<br>'):'Other decision context'}</p></div><div><span class="conversion-label">QUESTION FOR MANAGEMENT</span>${nextQuestions.map(text=>`<p>${esc(text)}</p>`).join('')}</div></div><details class="method-note review-source-details"><summary>Record details</summary><p><strong>Source status:</strong> ${esc(row.verification_scope||'Not supplied')}<br><strong>Quality flags:</strong> ${esc(row.quality_flags||'Not supplied')}<br><strong>Sample frame:</strong> ${esc(row.sample_frame||'Not supplied')}<br><strong>Text format:</strong> Paraphrased summary</p></details>`;
  if(!window.matchMedia('(prefers-reduced-motion: reduce)').matches) $('#review-example').animate([{opacity:.35,transform:'translateY(5px)'},{opacity:1,transform:'translateY(0)'}],{duration:250,easing:'ease-out'});
}
function stop(){if(state.timer){clearInterval(state.timer);state.timer=null;}$('#review-autoplay').textContent='Play examples';$('#review-autoplay').setAttribute('aria-pressed','false');}
for(const [id,key] of [['review-scope','scope'],['review-tone','tone']]) $('#'+id).addEventListener('change',event=>{stop();state[key]=event.target.value;state.index=0;render();});
$('#review-search').addEventListener('input',event=>{stop();state.query=event.target.value.trim().toLowerCase();state.index=0;render();});
$('#review-reset').addEventListener('click',()=>{stop();state.dimension='';state.index=0;render();});
$('#review-select').addEventListener('change',event=>{stop();state.index=Number(event.target.value);showExample();});
$('#review-prev').addEventListener('click',()=>{stop();state.index--;showExample();});
$('#review-next').addEventListener('click',()=>{stop();state.index++;showExample();});
$('#review-autoplay').addEventListener('click',()=>{if(state.timer){stop();return;}$('#review-autoplay').textContent='Pause examples';$('#review-autoplay').setAttribute('aria-pressed','true');state.timer=setInterval(()=>{state.index=(state.index+1)%state.filtered.length;showExample();},5500);});
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
async function init(){try{const response=await fetch('data/conversations.json');if(!response.ok)throw new Error('Could not load review records.');const data=(await response.json())['review-summaries'];state.rows=data.rows.map(row=>Object.fromEntries(data.columns.map((key,index)=>[key,row[index]])));render();}catch(error){$('#review-position').textContent=error.message+' The CSV download remains available.';}}
const observer=new IntersectionObserver(entries=>{if(entries.some(entry=>entry.isIntersecting)){observer.disconnect();init();}},{rootMargin:'500px'});observer.observe($('#online-reviews'));
