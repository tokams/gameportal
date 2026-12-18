import assert from 'node:assert/strict';

const target=process.env.GAMEPORTAL_LIVE;
if(target) assert.ok(['dev','yes'].includes(target),'Use dev or yes for live checks');
export const liveOrigin=target==='dev'?'https://dev-gameportal.hereme.no':
  target==='yes'?'https://gameportal.hereme.no':undefined;
