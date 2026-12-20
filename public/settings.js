import {button,panel} from './ui.js';

// Game definitions hold typed values and translated captions. A form retains
// unsubmitted edits across presence updates. Live controls only show server state.
const caption=(f,value)=>f.format?f.format(value):String(value);
const hint=f=>f.help?' title="'+f.help.replaceAll('"','&quot;')+'"':'';
const name=f=>'<span id="'+f.key+'"'+hint(f)+'>'+f.label+'</span>';
const choice=(f,value,on,disabled=false)=>{
  const multiple=f.type==='multiple';
  return `<label><input type="${multiple?'checkbox':'radio'}" id="${multiple?'pick':f.key}-${value}" name="${f.key}"
    value="${value}" ${on?'checked':''} ${disabled?'disabled':''}><span>${caption(f,value)}</span></label>`;
};
function field(f,value,t){
  if(f.type==='apply')return `<small>${f.help}</small><button id="apply" class="primary">${t('apply')}</button>`;
  if(f.type==='rounds'||f.type==='number'){
    return `<label for="${f.key}"${hint(f)}>${f.label}</label><div class="stepper">
      <button type="button" data-step="-1" aria-label="${f.less}">−</button>
      <input type="number" id="${f.key}" name="${f.key}" inputmode="numeric" required min="${f.min}" max="${f.max}" value="${value}">
      <button type="button" data-step="1" aria-label="${f.more}">+</button></div>`;
  }
  if(f.type==='select'){
    return `<label for="${f.key}">${f.label}</label><select id="${f.key}" name="${f.key}"${hint(f)}>${f.values.map(x=>
      '<option value="'+x+'" '+(value===x?'selected':'')+'>'+caption(f,x)+'</option>').join('')}</select>`;
  }
  if(f.type==='multiple'){
    return `<div class="setting"><strong>${f.label} · <output></output></strong>
      <div><button type="button" id="all" data-fill="all">${t('selectAll')}</button>
      <button type="button" id="clear" data-fill="none">${t('clearAll')}</button></div></div>
      <div class="setting gp-choices" role="group" aria-label="${f.label}">${f.values.map(x=>
        choice(f,x,value.includes(x),!f.available.includes(x))).join('')}</div>`;
  }
  if(!['switch','segments','time'].includes(f.type))throw Error('Unknown setting '+f.type);
  return name(f)+'<div role="radiogroup" aria-labelledby="'+f.key+'">'+
    f.values.map(x=>choice(f,x,value===x)).join('')+'</div>';
}

export function preferences(v,t,fields){
  const controls=fields.map((f,i)=>`<div data-field-index="${i}" class="${f.type==='multiple'?'gp-many':'setting'}">
    ${field(f,v.settings[f.key]??f.initial,t)}</div>`).join('');
  return panel(`<header>${button('cancel','‹  '+t('lobby'))}<h2>${t(v.namespace+'.title')}</h2><b>${t('settings')}</b></header>
    <form id="settings" class="tile">
      <div class="setting">${t('sessionLanguage')}<b>${t(v.locale)}</b></div>${controls}
      <output class="gp-validation" role="alert"></output>
    </form>`,'scroll preferences');
}
export function bindSettings(form,fields,draft,submit){
  if(draft)for(const el of form.elements){
    if(!el.name)continue;
    if(el.type==='checkbox'||el.type==='radio')el.checked=draft.getAll(el.name).includes(el.value);
    else if(draft.has(el.name))el.value=draft.get(el.name);
  }
  function refresh(){
    const data=new FormData(form);
    for(const [i,f] of fields.entries()){
      const root=form.querySelector('[data-field-index="'+i+'"]');
      root.hidden=!!f.when&&!f.when(data);
      if(f.type==='multiple'){
        const selected=data.getAll(f.key);
        root.querySelector('output').textContent=selected.length+' / '+f.available.length;
      }
    }
  }
  form.onclick=e=>{
    const key=e.target.closest('button')?.dataset;
    if(key?.step)e.target.closest('.stepper').querySelector('input').stepUp(Number(key.step));
    if(key?.fill)for(const el of e.target.closest('.gp-many').querySelectorAll('input:enabled'))el.checked=key.fill==='all';
    if(key?.fill||key?.step)refresh();
  };
  form.onchange=refresh;
  form.onsubmit=e=>{
    e.preventDefault();
    const data=new FormData(form),result={};
    for(const f of fields){
      if(f.type==='apply')continue;
      const raw=data.get(f.key);
      result[f.key]=f.type==='multiple'?data.getAll(f.key):
        f.values?f.values.find(x=>String(x)===raw):Number(raw);
      const error=f.validate?.(result[f.key]);
      if(error){
        form.querySelector('.gp-validation').textContent=error;
        form.querySelector('[name="'+f.key+'"]:enabled').focus();
        return;
      }
    }
    submit(result);
  };
  refresh();
}

export function liveSettings(root,editable,fields,action){
  root.classList.add('gp-settings');
  root.innerHTML=fields.map(f=>{
    const {id,label,value}=f,current=caption(f,value);
    if(f.type==='cycle')return `<button type="button" class="gp-cycle" id="${id}" data-option="${f.key}"${hint(f)}
      ${!editable||f.values.length<2?'disabled':''}><span>${label}</span><strong>${current}</strong></button>`;
    if(f.type==='segments')return `<div class="gp-segments" role="group" aria-label="${label}">${f.values.map(x=>
      '<button type="button" id="'+id+x+'" data-value="'+x+'" aria-pressed="'+(value===x)+'" '+(!editable?'disabled':'')+'>'+caption(f,x)+'</button>').join('')}</div>`;
    if(f.type!=='step')throw Error('Unknown live setting '+f.type);
    const step=dir=>{
      const glyph=f.values?(dir===1?'›':'‹'):(dir===1?'+':'−');
      return `<button type="button" id="${id}${dir===1?'Plus':'Minus'}" aria-label="${label} ${glyph} · ${current}"
        ${!editable||f.disabled?.(dir)?'disabled':''}>${glyph}</button>`;
    };
    return `<div class="gp-step"${hint(f)}><span>${label}</span>${step(-1)}<output>${current}</output>${step(1)}</div>`;
  }).join('');
  if(!editable)return;
  const send=input=>action('configure',{input});
  for(const f of fields){
    const get=id=>root.querySelector('#'+id);
    const change=dir=>{
      const values=f.values;
      const value=values?.[(values.indexOf(f.value)+dir+values.length)%values.length];
      send(f.command(value,dir));
    };
    if(f.type==='cycle'){
      const el=get(f.id);
      el.onclick=e=>change(e.detail&&e.clientX<el.getBoundingClientRect().left+el.clientWidth*.33?-1:1);
      el.onkeydown=e=>{
        if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return;
        e.preventDefault();change(e.key==='ArrowLeft'?-1:1);
      };
    }else if(f.type==='segments'){
      for(const x of f.values)get(f.id+x).onclick=()=>send(f.command(x));
    }else{
      get(f.id+'Minus').onclick=()=>change(-1);
      get(f.id+'Plus').onclick=()=>change(1);
    }
  }
}
