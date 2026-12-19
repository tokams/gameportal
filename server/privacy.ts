import {translator} from '../public/i18n.js';
import {privacyArticle,privacyPath} from '../public/privacy.js';
import type {catalogs} from './catalog.ts';

export function privacyPages(messages:ReturnType<typeof catalogs>) {
  const pages=new Map<string,string>();
  for(const lang of ['en','pl']) {
    const other=lang==='en'?'pl':'en';
    const t=translator(messages,lang);
    pages.set(privacyPath(lang),`<!doctype html>
<html lang="${lang}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${t('privacyTitle')}</title>
  <link rel="icon" href="/icon.png">
  <link rel="stylesheet" href="/privacy.css">
</head>
<body class="privacy-page">
  <main>
    <header>
      <img src="/wordmark.png" alt="Gameportal" width="502" height="84">
      <a lang="${other}" hreflang="${other}" href="${privacyPath(other)}">${t(other)}</a>
    </header>
    ${privacyArticle(t,true)}
  </main>
</body>
</html>`);
  }
  return pages;
}
