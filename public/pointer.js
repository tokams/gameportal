// Own exactly one pointer until release, cancellation or loss of capture.
// The control supplies its own final action (end a stroke, return a stick to neutral, etc.).
export function capturePointer(element, { start, move, release }) {
  let active = null;
  function stop() {
    if (active === null) return;
    const id = active;
    active = null;
    if (element.hasPointerCapture(id)) element.releasePointerCapture(id);
    release();
  }
  element.onpointerdown = event => {
    if (active !== null || event.button !== 0) return;
    event.preventDefault();
    element.setPointerCapture(event.pointerId);
    active = event.pointerId;
    start(event);
  };
  element.onpointermove = event => { if (active === event.pointerId) move(event); };
  element.onpointerup = event => {
    if (active !== event.pointerId) return;
    move(event);
    stop();
  };
  element.onpointercancel = element.onlostpointercapture = event => {
    if (active === event.pointerId) stop();
  };
  const abort = new AbortController();
  for (const event of ['blur', 'resize', 'pagehide']) {
    window.addEventListener(event, stop, {signal:abort.signal});
  }
  document.addEventListener('visibilitychange', stop, {signal:abort.signal});
  return {
    get active() { return active !== null; },
    destroy() {
      active = null;
      abort.abort();
      element.onpointerdown = element.onpointermove = element.onpointerup = null;
      element.onpointercancel = element.onlostpointercapture = null;
    },
  };
}
