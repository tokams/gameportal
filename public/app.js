import {translator} from './i18n.js';

async function launch() {
  const retry=document.querySelector('#retry');
  retry.onclick=()=>location.reload();
  const response=await fetch('/catalog.json',{signal:AbortSignal.timeout(12000)});
  if(!response.ok) throw Error('Catalog '+response.status);
  const bundle=await response.json();
  const phone=location.pathname==='/join';
  const saved=JSON.parse(sessionStorage.getItem(phone?'gameportal.controller':'gameportal.display'));
  const locale=saved?.locale || (!phone && localStorage.getItem('gameportal.locale')) ||
    (navigator.language.startsWith('pl')?'pl':'en');
  const t=translator(bundle,locale);
  retry.textContent=phone && !saved?t('retryCode'):t('retry');
  // Load every released controller before opening a seat. Switching never waits on a module download.
  const [{mount},draw]=await Promise.all([import('./platform.js'),import('./draw.js')]);
  if(!bundle.draw.en.title || !bundle.draw.pl.title) throw Error('Incomplete game catalog');
  mount({'draw-and-guess':draw},bundle);
}

launch().catch(error=>{
  console.error(error);
  document.querySelector('#retry').hidden=false;
});
