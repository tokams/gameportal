import {translator} from '../i18n.js';

export async function language() {
  const response = await fetch('./catalog.json',{signal:AbortSignal.timeout(10000)});
  if (!response.ok) throw Error('Catalog '+response.status);
  const bundle = await response.json();
  let saved;
  try {
    saved = globalThis.localStorage?.getItem('gameportal.locale');
  } catch (error) {
    if (error.name!=='SecurityError') throw error;
  }
  const host = new URLSearchParams(location.search).get('lang');
  const locale = [host,saved,navigator.language.split('-')[0],'en']
    .find(value=>Object.hasOwn(bundle.race,value));
  const translate = translator(bundle,locale);
  const t = id=>translate('race.'+id);
  return {locale,t,title:t('title')};
}

export function menuRows(race,t) {
  return race.rows.map(([label,value])=>[t(label),value.key ? t(value.key) : value]);
}
