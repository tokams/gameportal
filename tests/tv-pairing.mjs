import assert from 'node:assert/strict';

export const click=(page,id)=>page.locator('[data-act="'+id+'"]').click();
export const menu=p=>click(p,'tvs');
export const back=p=>p.keyboard.press('Escape');
const submissions=new WeakMap();
export function observePage(page,errors) {
  submissions.set(page,0);
  page.on('websocket',socket=>socket.on('framesent',({payload})=>{
    if(JSON.parse(payload).type==='pair') submissions.set(page,submissions.get(page)+1);
  }));
  const reject=dialog=>{
    errors.push('Unexpected '+dialog.type()+' dialog');
    return dialog.dismiss();
  };
  page.on('dialog',reject);
  return ()=>page.off('dialog',reject);
}
export async function attach(host,tv){
  const count=Number(await host.locator('[data-act=tvs]').textContent() || 1)+1;
  await menu(host);
  await click(host,'inviteTV');
  const code=(await host.locator('.tv-code').innerText()).replace(' ','');
  assert.match(code,/^\d{8}$/);
  await menu(tv);
  assert.equal(await tv.locator('.game-code:visible').count(),0);
  const before=submissions.get(tv);
  for(const digit of code) await tv.keyboard.press(digit);
  for(const page of [tv,host]){
    await page.locator('.televisions').waitFor({state:'hidden'});
    await page.locator('[data-act=tvs]:focus').filter({hasText:String(count)}).waitFor();
  }
  assert.equal(submissions.get(tv),before+1);
}
