import assert from 'node:assert/strict';

// A bounding box alone can extend below a scrolling ancestor or behind the mic.
export async function checkTargets(page,selector) {
  const results=await page.locator(selector).evaluateAll(elements=>elements.map(el=>{
    const {top,bottom,left,right,width,height}=el.getBoundingClientRect();
    const box={target:el.id||el.className,top,bottom,left,right};
    const v=visualViewport;
    if(!width || !height || top<v.offsetTop-1 || bottom>v.offsetTop+v.height+1 ||
        left<v.offsetLeft-1 || right>v.offsetLeft+v.width+1) return {...box,clipped:'viewport'};
    for(let p=el.parentElement;p;p=p.parentElement) {
      const style=getComputedStyle(p),rect=p.getBoundingClientRect();
      const x=rect.left+p.clientLeft,y=rect.top+p.clientTop;
      if((style.overflowY!=='visible' && (top<y-1 || bottom>y+p.clientHeight+1)) ||
         (style.overflowX!=='visible' && (left<x-1 || right>x+p.clientWidth+1)))
        return {...box,clipped:p.className||p.tagName};
    }
    for(const y of [top+3,top+height/2,bottom-3]){
      const hit=document.elementFromPoint(left+width/2,y);
      if(!el.contains(hit)) return {...box,covered:hit?.className||hit?.tagName};
    }
    return null;
  }));
  assert.ok(results.length,selector);
  assert.deepEqual(results.filter(Boolean),[],selector+' should be visible and reachable');
}

// Hold width constant, as when a phone keyboard covers the lower viewport.
export async function checkKeyboard(page,field,controls,exercise) {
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
  await resize({...full,height:285});
  assert.deepEqual(await measure(),before);
  await checkTargets(page,field);
  if(exercise) await exercise();
  await resize(full);
  assert.deepEqual(await measure(),before);
}
