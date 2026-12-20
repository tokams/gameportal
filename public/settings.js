const caption=(f,value)=>f.format?f.format(value):String(value);

export function liveSettings(root,editable,fields,action){
  root.classList.add('gp-settings');
  root.innerHTML=fields.map(f=>{
    const {id,label,value}=f,current=caption(f,value);
    if(f.type==='cycle')return `<button type="button" class="gp-cycle" id="${id}" data-option="${f.key}"
      ${!editable||f.values.length<2?'disabled':''}><span>${label}</span><strong>${current}</strong></button>`;
    if(f.type==='segments')return `<div class="gp-segments" role="group" aria-label="${label}">${f.values.map(x=>
      '<button type="button" id="'+id+x+'" data-value="'+x+'" aria-pressed="'+(value===x)+'" '+(!editable?'disabled':'')+'>'+caption(f,x)+'</button>').join('')}</div>`;
    throw Error('Unknown phone setting '+f.type);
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

    }
  }
}


// Only a newer settings revision confirms an apply. Roster updates can share a revision.
export function edits(action,rejected){
  let sent,queued;
  const clear=()=>{sent=queued=undefined;};
  const reject=()=>{if(sent){clear();rejected();}};
  function send(v,payload){
    sent={rev:v.rev,game:v.game,locale:v.locale,payload};
    action('apply',payload);
  }
  return {
    clear,reject,
    get saving(){return !!sent;},
    project(v){return sent?{...v,settings:(queued??sent.payload).settings}:v;},
    submit(v,payload){
      if(sent)queued=payload;
      else send(v,payload);
    },
    receive(v){
      if(!sent)return;
      if(sent.game!==v.game || v.match || !v.host)return clear();
      if(v.rev===sent.rev)return;
      if(sent.locale!==v.locale || Object.entries(sent.payload.settings).some(([key,x])=>
        JSON.stringify(v.settings[key])!==JSON.stringify(x)))return reject();
      const next=queued;
      clear();
      if(next)send(v,next);
    }
  };
}
