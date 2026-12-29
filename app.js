const $=id=>document.getElementById(id), worker=new Worker('worker.js');let filters={},page=0,total=0,fullCount=0,busy=true,ready=false;
const txt=(tag,value,parent)=>{const el=document.createElement(tag);el.textContent=value??'';parent.append(el);return el};
const value=x=>x??'';
function constantsCell(r,tr){
 const td=txt('td','',tr);td.className='constants';
 const fields=[['K1VAL','K1'],['K2VAL','K2'],['B2VAL','B2'],['BETA1',''],['BETA2',''],['BETA3',''],['BETA4','']];
 for(const [key,label] of fields){
  const v=r[key];if(v==null||String(v).trim()==='')continue;
  const line=txt('div',label?label+'='+v:v,td);line.className='constant-value';line.dataset.field=key;
 }
 if(!td.childElementCount)txt('span','—',td).title='No constant in the seven dedicated fields; consult comments.';
 return td;
}
function updateControls(){ $('filters').disabled=!ready||busy;$('export').disabled=!ready||busy||total===0||total>=fullCount||!Object.values(filters).some(Boolean);$('export-note').textContent=ready&&total>=fullCount?'Refine your search to enable CSV export.':'';$('prev').disabled=busy||page===0;$('next').disabled=busy||(page+1)*50>=total;}
function search(p=0){if(!ready||busy)return;busy=true;page=p;updateControls();$('count').textContent='Searching…';$('status').textContent='Database ready. Searches run on this device.';worker.postMessage({kind:'search',filters,page})}
function detail(r){const root=$('detailbody');root.replaceChildren();txt('h3',r.metal+' · '+(r.short_name||r.formula)+' · Experiment '+r.experiment_id,root);
 const section=(title,entries)=>{const s=txt('section','',root);s.className='detailsection';txt('h3',title,s);for(const [label,v] of entries){if(v===null||v==='')continue;const p=txt('p','',s);txt('strong',label+': ',p);p.append(document.createTextNode(v))}};
 const raw=r.ligand_text??'', split=raw.match(/^(.*?) {2,}([+]?H{0,2}(?:[0-9]+|n)?L[+-]?)\s*$/s);
 const description=split?split[1].trim():raw.trim().replace(/ {2,}/g,' ');
 section('Ligand',[['Original ID',r.ligand_id],['Formula',r.formula],['Original description',description],['Ligand notation (original)',split?split[2]:''],['CAS',r.cas],['Class',r.ligand_class]]);
 section('Experimental conditions',[['Method',(r.method||'Unknown')+' ['+r.method_code+']'],['Medium',(r.medium||'Unknown')+' ['+r.medium_code+']'],['Temperature (original)',r.temperature_raw],['Concentration (original)',r.concentration_raw],['Calibration code',r.calibration_code],['Evaluation code',r.evaluation_code],['Flags', ['T','I','H','M'].filter((_,i)=>r['IFLAG'+(i+1)]==='T').join(' ')||'None']]);
 section('Equilibrium constants',['K1VAL','K2VAL','B2VAL','BETA1','BETA2','BETA3','BETA4'].map(k=>[k,r[k]]));
 section('Comments',[['COMM1',r.COMM1],['COMM2',r.COMM2]]);
 section('Reference',[['Code',r.reference_code],['Year',/^\d{4}/.test(r.reference_code??'')?r.reference_code.slice(0,4):''],['Authors',r.reference_authors||'No matching reference in source'],['Publication',r.reference_publication]]);$('detail').showModal()}
worker.onmessage=({data:d})=>{busy=false;if(d.kind==='ready'){ready=true;fullCount=d.fullCount;window.loadMetrics=d.metrics;for(const k of ['metal','method','medium'])for(const x of d[k]){const o=txt('option',x.label,$(k));o.value=x.value}$('status').textContent='Database ready. Searches run on this device.';search();return}
 if(d.kind==='results'){window.lastQuery=d;total=d.count;page=d.page;$('count').textContent=total.toLocaleString()+' experiments · '+(total? (page*50+1)+'–'+Math.min(total,(page+1)*50):'0')+' shown';$('page').textContent='Page '+(page+1)+' of '+Math.max(1,Math.ceil(total/50));$('rows').replaceChildren();for(const r of d.rows){const tr=txt('tr','',$('rows'));for(const v of [r.experiment_id,r.metal])txt('td',v,tr);const td=txt('td',r.short_name||r.ligand_text.split(';')[0]||r.formula,tr);txt('small',r.formula+' · ligand '+r.ligand_id,td);txt('td',(r.method||'Code '+r.method_code)+' / '+(r.medium||'Code '+r.medium_code),tr);txt('td',r.temperature_raw+' / '+r.concentration_raw,tr);constantsCell(r,tr);txt('td',r.reference_code,tr);const b=txt('button','View',txt('td','',tr));b.className='secondary';b.onclick=()=>detail(r)}}
 else if(d.kind==='csv'){window.lastExport={count:d.count,ms:d.ms,bytes:d.blob.size};const a=document.createElement('a');a.href=URL.createObjectURL(d.blob);a.download='SC_query.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000);$('status').textContent='CSV prepared: '+d.count.toLocaleString()+' experiments.'}
 else if(d.kind==='exportBlocked'){$('status').textContent=d.message}
 else if(d.kind==='error'){$('status').textContent='Error: '+d.message;$('count').textContent='Request failed.'}updateControls()};
worker.onerror=e=>{busy=false;$('status').textContent='Database worker error: '+e.message;updateControls()};
$('search').onsubmit=e=>{e.preventDefault();filters=Object.fromEntries([...new FormData(e.target)].map(([k,v])=>[k,v.trim()]));search()};
$('clearBtn').onclick=()=>{HTMLFormElement.prototype.reset.call($('search'));filters={};search()};
$('prev').onclick=()=>search(page-1);$('next').onclick=()=>search(page+1);$('export').onclick=()=>{if($('export').disabled)return;busy=true;updateControls();$('status').textContent='Preparing complete CSV…';worker.postMessage({kind:'export',filters})};$('close').onclick=()=>$('detail').close();
worker.postMessage({kind:'init'});
