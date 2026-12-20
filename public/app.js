import {route} from './intent.js';
import {translator} from './i18n.js';

let invitation;
async function launch() {
  const retry=document.querySelector('#retry');
  retry.onclick=()=>location.reload();
  const role=route(),phone=role==='controller';
  if(role==='display') {
    const {portal}=await import('./portal-host.js');
    invitation=portal(document.querySelector('#screen'));
  }
  const response=await fetch('/catalog.json',{signal:AbortSignal.timeout(12000)});
  if(!response.ok) throw Error('Catalog '+response.status);
  const bundle=await response.json();
  const saved=JSON.parse(sessionStorage.getItem(phone?'gameportal.controller':'gameportal.display'));
  const locale=saved?.locale || (!phone && localStorage.getItem('gameportal.locale')) ||
    (navigator.language.startsWith('pl')?'pl':'en');
  const t=translator(bundle,locale);
  if(role==='choose') {
    const choices=document.createElement('section');
    choices.className='center';
    for(const [key,url] of [['scanHeading','/join'],['scanDisplay','/?tv']]){
      const link=document.createElement('a');
      link.className='primary join-link';
      link.href=url;
      link.textContent=t(key);
      choices.append(link);
    }
    retry.replaceWith(choices);
    return;
  }
  retry.textContent=phone && !saved?t('retryCode'):t('retry');
  // Load every released controller before opening a seat. Switching never waits on a module download.
  const [{mount},draw,reactor,rush,tower,snout]=await Promise.all([import('./platform.js'),import('./draw.js'),import('./reactor.js'),import('./rush.js'),import('./tower.js'),import('./snout.js')]);
  for(const catalog of Object.values(bundle)) {
    if(catalog!==bundle.shared && (!catalog.en.title || !catalog.pl.title)) throw Error('Incomplete game catalog');
  }
  await mount({'draw-and-guess':draw,'dont-press-it':reactor,'category-rush':rush,'tower-drop':tower,'snout-scouts':snout},bundle,invitation,
    {race:()=>import('./fjord-run/portal.js')});
}

launch().catch(error=>{
  invitation?.stop();
  console.error(error);
  document.querySelector('#retry').hidden=false;
  document.querySelector('#retry').focus();
});
