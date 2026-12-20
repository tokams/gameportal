// Render these records in the shared settings components with t(key). Keep the server authoritative.
export const times=Object.freeze({rush:[15,30,45],classic:[10,15,30,45]})
const timeKey=s=>s.mode==='classic'?'classicSeconds':'seconds'
export function optionsFor(view){
  const s=view.settings, o=view.options, active=new Set(o.playable)
  const ids=o.categories.filter(k=>active.has(k))
  const chosen=new Set(s.categories??ids)
  return {
    modes:['rush','classic'].map(id=>({id,key:'rush.'+id,selected:id===s.mode})),
    rows:[
      {id:'rounds',key:'rush.rounds',kind:'number',min:1,max:24,value:s.rounds},
      {id:'time',key:'rush.time',kind:'cycle',field:timeKey(s),values:times[s.mode],value:s[timeKey(s)],unit:'rush.duration'},
      {id:'spelling',key:'rush.spelling',kind:'cycle',values:o.spelling,value:s.spelling},
      {id:'categories',key:'rush.categories',kind:'multi',selected:ids.filter(k=>chosen.has(k)).length,total:ids.length,
       items:o.categories.map(id=>({id,key:'rush.'+id,disabled:!active.has(id),checked:active.has(id)&&chosen.has(id)}))}
    ]
  }
}
// Keep a new Set in the category modal. Cancel discards it. Never implicitly drop unavailable choices.
export function buildApply(view,field,value){
  const {settings:s,options:o}=view
  if(!view.host||view.game!=='category-rush'||view.match||view.phase!=='lobby') throw Error('notHostLobby')
  if(!['mode','time','rounds','spelling','categories'].includes(field))throw Error('unknownField')
  const next={...s,[field==='time'?timeKey(s):field]:value}
  if(!['rush','classic'].includes(next.mode)||!times.rush.includes(next.seconds)||!times.classic.includes(next.classicSeconds)||
     !Number.isInteger(next.rounds)||next.rounds<1||next.rounds>24||!o.spelling.includes(next.spelling))throw Error('invalidValue')
  const ids=next.categories??o.playable
  if(!Array.isArray(ids)||!ids.length||new Set(ids).size!==ids.length||ids.some(id=>!o.playable.includes(id)||!o.categories.includes(id)))throw Error('rush.selection')
  if(next.categories)next.categories=o.categories.filter(k=>ids.includes(k))
  return {settings:next} // action('apply', buildApply(view,...)) attaches rev in platform.js
}
