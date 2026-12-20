export const privacyPath=locale=>locale==='pl'?'/privacy/pl':'/privacy';

// The public document and the TV reader use the same copy. The WebView cannot open mail apps.
export function privacyArticle(t,linkEmail) {
  const address='tom.gli@icloud.com';
  const email=linkEmail?`<a href="mailto:${address}">${address}</a>`:address;
  return `<article class="privacy-copy">
    <h1>${t('privacyTitle')}</h1>
    <small>${t('privacyUpdated')}</small>
    <p>${t('privacyIntro')}</p>
    <h2>${t('privacyPlay')}</h2>
    <p>${t('privacyPlayers')}</p>
    <p>${t('privacySession')}</p>
    <p>${t('privacyCamera')}</p>
    <h2>${t('privacyVoice')}</h2>
    <p>${t('privacyMicrophone')}</p>
    <h2>${t('privacyNetwork')}</h2>
    <p>${t('privacySecurity')}</p>
    <p>${t('privacyProviders')}</p>
    <h2>${t('privacyDevice')}</h2>
    <p>${t('privacyStorage')}</p>
    <h2>${t('privacyRequests')}</h2>
    <p>${t('privacyContact',{email})}</p>
  </article>`;
}
