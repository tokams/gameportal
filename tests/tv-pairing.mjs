import assert from 'node:assert/strict';

export const click=(page,id)=>page.locator('[data-act="'+id+'"]').click();
export const menu=async p=>{await click(p,'gear');await click(p,'tvs')};
export const back=async p=>{await p.keyboard.press('Escape')};
export async function attach(host,tv){
  await menu(host);
  await click(host,'inviteTV');
  const code=(await host.locator('.televisions>h2').innerText()).replace(' ','');
  assert.match(code,/^\d{8}$/);
  await menu(tv);
  await click(tv,'linkTV');
  for(const digit of code) await tv.keyboard.press(digit);
  await click(tv,'pair');
  await host.locator('[data-act=approveTV]').waitFor();
  await tv.locator('[data-act=cancelTV]').waitFor();
  assert.equal(await tv.locator('.televisions>h2').innerText(),await host.locator('.televisions>h2').innerText());
  await host.locator('[data-act=approveTV]:focus').waitFor();
  await host.keyboard.press('Enter');
  await tv.locator('[data-act=confirmTV]:focus').waitFor();
  await tv.keyboard.press('Enter');
  await tv.locator('.televisions').waitFor({state:'hidden'});
  await host.locator('[data-act=remove-2]').waitFor();
  await back(host);await back(host);
}
