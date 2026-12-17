import assert from 'node:assert/strict';

// Hold width constant, as when a phone keyboard covers the lower viewport.
export async function checkKeyboard(page,field,controls,height=285) {
  const full=page.viewportSize();
  const measure=()=>page.locator(controls).evaluateAll(elements=>elements.map(el=>{
    const {x,y,width,height}=el.getBoundingClientRect();
    return {x,y,width,height};
  }));
  const resize=async size=>{
    await page.setViewportSize(size);
    await page.waitForFunction(h=>document.querySelector('main').getBoundingClientRect().height===h,size.height);
  };
  await page.locator(field).focus();
  const before=await measure();
  assert.ok(before.length);
  await resize({...full,height});
  assert.deepEqual(await measure(),before);
  const box=await page.locator(field).boundingBox();
  assert.ok(box.y>=0 && box.y+box.height<=height);
  await resize(full);
  assert.deepEqual(await measure(),before);
}
