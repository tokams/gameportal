const root=document.querySelector('#studio'),copy=JSON.parse(root.dataset.copy);
const query=new URLSearchParams(location.search),lang=document.documentElement.lang;
const view=query.get('view')||'overview',locale=query.get('locale')||'pl';
const views=['overview','records','imports','review','reports','tester','releases'];
const t=k=>copy[k]??k;
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const link=(view,params={})=>'?'+new URLSearchParams({lang,locale,view,...params});
const a=(view,text,params)=>`<a href="${esc(link(view,params))}">${esc(text)}</a>`;
const field=(name,value='',attrs='')=>`<label>${t(name)}<input name="${name}" value="${esc(value)}" ${attrs}></label>`;
const check=(name,checked)=>`<label><input type="checkbox" name="${name}" ${checked?'checked':''}>${t(name)}</label>`;
const select=(name,values,value=query.get(name))=>`<label>${t(name)}<select name="${name}">${values.map(v=>
  `<option value="${esc(v)}" ${value===String(v)?'selected':''}>${esc(v?t(v):t('allValues'))}</option>`).join('')}</select></label>`;
const button=(label,style='')=>`<button class="${style}">${t(label)}</button>`;
const form=(op,html,label,style='')=>`<form data-op="${op}" class="${style}">${html}${button(label,'primary')}</form>`;
const table=(keys,rows)=>`<div class="scroll"><table><thead><tr>${keys.map(k=>`<th>${t(k)}</th>`).join('')}</tr></thead>
  <tbody>${rows.map(row=>'<tr>'+row.map(cell=>`<td>${cell}</td>`).join('')+'</tr>').join('')}</tbody></table></div>`;
const evidence=r=>{
  const record=JSON.parse(r.evidence);
  const link=record.evidence_url.startsWith('http')?
    `<a href="${esc(record.evidence_url)}" target="_blank" rel="noopener noreferrer">${t('openEvidence')} ↗</a>`:'';
  return link+data({id:r.id,normalized:r.normalized,evidence:record,manifest:JSON.parse(r.manifest)});
};
const data=value=>`<pre>${esc(JSON.stringify(value,null,2))}</pre>`;
const details=(label,body)=>`<details><summary>${esc(label)}</summary>${body}</details>`;
const limit=50,page=Number(query.get('page')||0);
const pages=rows=>{
  const params={...Object.fromEntries(query),view};
  return `<div class="row">${page?a(view,t('previous'),{...params,page:page-1}):''}
    ${rows.length>limit?a(view,t('moreRows'),{...params,page:page+1}):''}</div>`;
};
const param=name=>query.get(name)||'';
const hidden=(name,value)=>`<input type="hidden" name="${name}" value="${esc(value)}">`;
function error(code) {
  const [name,line]=code.split(' ');
  return (copy['error_'+name]??copy.error)+(line&&/^\d+$/.test(line)?' · '+t('line')+' '+line:'');
}
async function action(op,fields={}) {
  const result=await fetch(location.pathname+'/action',{method:'POST',body:JSON.stringify({op,...fields}),
    headers:{'Content-Type':'application/json','X-CSRF-Token':document.querySelector('meta[name=csrf]').content}});
  if(result.status===401) {location.reload();throw Error(t('expired'));}
  if(result.status===403 || result.status===503) throw Error(t('expired'));
  const json=await result.json();
  if(!result.ok) throw Error(error(json.error));
  return json;
}

root.innerHTML=`<nav>${views.map(k=>`<a ${view===k?'aria-current="page"':''} href="${esc(link(k))}">${t(k)}</a>`).join('')}</nav>
  <output role="alert" id="status"></output><section id="content" aria-live="polite">${t('loading')}</section>`;
const content=root.querySelector('#content'),status=root.querySelector('#status');
const showError=e=>{status.textContent=e.message;};
const membership=r=>({category:r.category,locale:r.locale});
const language=()=>select('locale',['pl','en'],locale);
const letter=(name='initial')=>field(name,param(name),'pattern="[A-Za-z]?" maxlength="1" size="4"');
const jobsTable=jobs=>table(['id','at','status','progress','changes'],jobs.map(j=>{
  const stats=j.report?JSON.parse(j.report):null;
  const totals=stats?Object.entries(stats).map(([k,v])=>`${t(k)} ${Array.isArray(v)?v.join(', ')||'—':typeof v==='boolean'?t(v?'yes':'no'):v}`).join(' · '):'';
  const ready=['preview','staged'].includes(j.status) && (!j.bundle||['staged','preview'].includes(j.parent));
  return [j.bundle?j.id+' · '+t('part')+' '+j.part:j.id,esc(j.at)+' · '+esc(j.actor),t(j.status),j.checkpoint+' / '+(j.total??'…'),
    `${j.error?'<output>'+esc(error(j.error))+'</output>':''} ${esc(totals)}
    ${ready?a('review',t('inspect'),{id:j.id}):j.parent==='complete'?t('complete'):j.bundle?t('retryFolder'):form('retry',hidden('id',j.id),'retry')}`];
}));
function bundlePanel(b) {
  const ready=b.status==='staged'&&!b.stale && b.pending.added;
  const counts=Object.entries(b.pending).map(([kind,n])=>
    a('review',t(kind)+' '+n,{bundle:b.id,kind})).join(' · ');
  return `<section class="panel"><h2>${t('bundle')} #${b.id} · ${esc(b.version)}</h2>
    <p>${t(b.status)} · ${esc(b.actor)} · ${b.children.filter(j=>['preview','staged'].includes(j.status)).length} / ${b.children.length}</p>
    <p>${counts}</p>${details(t('summary'),data({digest:b.digest,totals:b.totals,approved:b.approved,error:b.error}))}
    ${b.stale&&b.status!=='complete'?'<output>'+t('error_stale')+'</output>':''}
    ${ready?form('approveAdditions',hidden('id',b.id)+hidden('revision',b.revision)+
      '<label><input type="checkbox" name="confirm" required>'+t('confirmAdditions')+' ('+b.pending.added+')</label>','approveAdditions'):''}
    </section>`;
}
function coverage(rows) {
  return table(['category','locale','answers','aliases','letters','missing','reports'],rows.map(r=>{
    const args=membership(r);
    return [t(r.category),r.locale.toUpperCase(),a('records',r.answers,{...args,status:'primary'}),
      a('records',r.aliases,{...args,status:'aliases'}),r.letters?a('records',r.letters,args):t('awaiting'),
      a('records',r.missing||'—',args),a('reports',r.reports,args)];
  }));
}
function download(name,value,type) {
  const url=URL.createObjectURL(new Blob([value],{type}));
  const el=document.createElement('a');
  el.download=name;el.href=url;el.click();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
}
async function render() {
  const info=await action(view==='overview'?'overview':'settings');
  const categories=info.rules.filter(r=>r.locale==='pl').map(r=>r.category);
  const category=(optional=false)=>select('category',optional?['',...categories]:categories);
  if(view==='overview') {
    content.innerHTML=`<section class="cards">${['active','pending','review'].map(k=>
      `<div class="panel">${t(k)}<strong class="metric">${a(k==='review'?'review':'releases',info[k])}</strong></div>`).join('')}</section>
      ${info.latest?'<h2>'+t('latest')+'</h2>'+jobsTable([info.latest]):''}
      <h2>${t('live')}</h2>${coverage(info.coverage)}`;
  } else if(view==='records') {
    const filters={locale,category:param('category')||undefined,initial:param('initial').toUpperCase(),source:param('source'),
      search:param('search'),status:param('status')||'all',page};
    const rows=await action('records',filters);
    const rule=info.rules.find(r=>r.category===filters.category&&r.locale===locale);
    content.innerHTML=form('filter',language()+category(true)+letter()+field('search',filters.search)+field('source',filters.source)+
      select('status',['all','enabled','disabled','aliases','overrides','primary']),'filter','panel')+
      (rule?details(t('rule'),form('rule',hidden('category',rule.category)+check('enabled',rule.enabled)+field('excluded',rule.excluded),'save')):'')+
      `<p>${t('draft')} · ${t('evidenceHelp')}</p>`+rows.slice(0,limit).map(r=>details(
        [t(r.category),r.label,r.alias?t('aliases'):'',r.enabled?'':t('disabled'),r.override?t('overrides'):''].filter(Boolean).join(' · '),
        form('edit',hidden('id',r.id)+field('label',r.label,'required maxlength="96"')+
          field('priority',r.priority,'type="number" min="0" max="1000000" required')+field('entity',r.entity,'required')+
          check('enabled',r.enabled),'save')+evidence(r))).join('')+
      (rows.length?'':t('empty'))+pages(rows);
  } else if(view==='imports') {
    const jobs=await action('jobs');
    const bundles=await action('bundles');
    content.innerHTML=bundles.map(bundlePanel).join('')+`<h2>${t('stageHelp')}</h2>`+form('import',select('reader',['legacy','csv'])+
      select('locale',['','pl','en'])+category(true)+field('csv','','type="file" accept=".csv"')+
      field('manifest','','type="file" accept=".json"')+select('operation',['preview','stage']),'run','panel')+
      '<h2>'+t('export')+'</h2>'+form('export',language()+category()+letter()+field('source','legacy','required')+
      select('format',['csv','manifest']),'download','panel')+jobsTable(jobs);
    if(jobs.some(j=>['queued','running'].includes(j.status))) setTimeout(()=>poll().catch(showError),750);
  } else if(view==='review') {
    const jobs=(await action('jobs')).filter(j=>['staged','preview'].includes(j.status)&&
      (!j.bundle||['staged','preview'].includes(j.parent)));
    if(!jobs.length) {content.innerHTML=a('imports',t('imports'));return;}
    const bundle=Number(param('bundle'));
    const id=Number(bundle||param('id')||jobs.find(j=>j.status==='staged')?.id||jobs[0].id);
    const rows=await action('changes',{id,bundle:!!bundle,kind:param('kind')||'all',page});
    const current=jobs.find(j=>bundle?j.bundle===id:j.id===id);
    content.innerHTML=form('filter',(bundle?hidden('bundle',bundle)+t('bundle')+' #'+bundle:select('id',jobs.map(j=>j.id),String(id)))+select('kind',['all','added','changed','ambiguous','removed','protected','grouping','assisted','discrepancy','evidence','alias']),'filter')+
      (current&&!bundle?jobsTable([current]):'')+(rows.length?(bundle?'':details(t('manifest'),data(JSON.parse(rows[0].manifest))))+
      `<form data-op="review">${table(['kind','before','proposal'],rows.slice(0,limit).map(r=>[
        `<label><input type="checkbox" name="ids" value="${r.id}">${t(r.kind)}</label>`,
        r.conflicts?data(JSON.parse(r.conflicts)):r.before?data(JSON.parse(r.before)):'—',r.proposal?data(JSON.parse(r.proposal))+(bundle?details(t('manifest'),data(JSON.parse(r.manifest))):''):'—']))}
        ${current?.status==='staged'?'<button type="button" id="batch">'+t('all')+'</button>'+select('decision',['approve','reject','keep'])+button('save','primary'):''}</form>`+pages(rows):t('empty'));
    const batch=root.querySelector('#batch');
    if(batch) batch.onclick=()=>root.querySelectorAll('[name=ids]').forEach(el=>el.checked=true);
  } else if(view==='reports') {
    const rows=await action('reports',{locale,category:param('category')||undefined,page});
    content.innerHTML=form('filter',language()+category(true),'filter')+table(['category','initial','guess','frequency','last','inspect'],rows.slice(0,limit).map(r=>[
      t(r.category),r.initial,esc(r.normalized),r.count,esc(r.last),a('records',t('records'),{...membership(r),initial:r.initial})+' · '+
      a('tester',t('tester'),{...membership(r),initial:r.initial,guess:r.normalized})+form('resolve',hidden('id',r.id),'resolve')
    ]))+pages(rows);
  } else if(view==='tester') {
    content.innerHTML=form('test',language()+category()+letter()+field('guess',param('guess'),'required maxlength="192"')+
      select('spelling',['strict','normal','relaxed'],'normal')+select('version',['live','draft']),'run','panel')+'<section id="result"></section>';
  } else if(view==='releases') {
    const r=await action('releases');
    content.innerHTML=`<h2>${t('active')} #${r.active}</h2>`+form('validate','','validate')+'<section id="result"></section>'+
      details(t('changes'),data(r.changes)+data(r.rules.filter((rule,i)=>JSON.stringify(rule)!==JSON.stringify(r.live[i]))))+
      form('publish',field('summary','','required maxlength="512"'),'publish','panel')+
      table(['id','summary','at','user','rollback'],r.history.map(h=>[h.id,esc(h.summary),esc(h.at),esc(h.actor),
        h.id===r.active?t('active'):form('rollback',hidden('id',h.id),'rollback')]))+
      details(t('audit'),data(r.audit));
  } else throw Error(t('error'));
}
async function poll() {
  const jobs=await action('jobs');
  content.querySelector('.scroll').outerHTML=jobsTable(jobs);
  if(jobs.some(j=>['queued','running'].includes(j.status))) setTimeout(()=>poll().catch(showError),1000);
}

async function submit(target) {
  const op=target.dataset.op,fields=new FormData(target),p=Object.fromEntries(fields);
  if(op==='filter') return location.assign(link(view,p));
  if(op==='import') {
    const input={dry:p.operation==='preview',locales:p.locale?[p.locale]:undefined,categories:p.category?[p.category]:undefined};
    if(p.reader==='csv') {
      if(!p.csv.size||!p.manifest.size||p.csv.size>4194304||p.manifest.size>65536) throw Error(error('size'));
      const csv=new TextDecoder('utf8',{fatal:true,ignoreBOM:true}).decode(await p.csv.arrayBuffer());
      input.file={csv,manifest:JSON.parse(await p.manifest.text())};
    }
    await action(op,input);
  } else if(op==='export') {
    const pkg=await action(op,{locale:p.locale,category:p.category,initial:p.initial.toUpperCase(),source:p.source});
    if(p.format==='csv') download('answers.csv',pkg.csv,'text/csv');
    else download('manifest.json',JSON.stringify(pkg.manifest,null,2),'application/json');
    return;
  } else if(op==='test') {
    const {version,...values}=p;
    const r=await action(op,{...values,initial:p.initial.toUpperCase(),draft:version==='draft'});
    content.querySelector('#result').innerHTML=table(['normalized','initial','answer','distance','group','decision'],
      [[esc(r.key),esc(r.letter),esc(r.answer||'—'),r.distance??'—',esc(r.group||'—'),t(r.decision==='initial'?'wrongLetter':r.decision)]]);
    return;
  } else if(op==='validate') {
    content.querySelector('#result').innerHTML=coverage(await action(op));return;
  } else if(op==='edit') await action(op,{...p,priority:Number(p.priority),enabled:fields.has('enabled')});
  else if(op==='rule') await action(op,{...p,locale,enabled:fields.has('enabled'),excluded:p.excluded.toUpperCase()});
  else if(op==='approveAdditions') {
    status.textContent=t('loading');
    await action(op,{id:Number(p.id),revision:Number(p.revision),confirm:fields.has('confirm')});
  }
  else if(op==='review') await action(op,{decision:p.decision,ids:fields.getAll('ids').map(Number)});
  else if(op==='publish') await action(op,p);
  else await action(op,{id:Number(p.id)});
  await render();
  status.textContent=t('done');
}
root.onsubmit=async event=>{
  event.preventDefault();
  status.textContent='';
  const button=event.submitter;
  if(button) button.disabled=true;
  try {await submit(event.target);}
  catch(e) {showError(e);}
  finally {if(button) button.disabled=false;}
};
render().catch(showError);
