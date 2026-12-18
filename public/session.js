export function session({phone,locale,onView,onEvent,onLost,onEnd}) {
  const storage = phone ? 'gameportal.controller' : 'gameportal.display';
  const [room,key]=location.hash.slice(1).split('.');
  let invite=phone && room && key ? {type:'resolve',room,key} : null;
  const navigation=performance.getEntriesByType('navigation')[0];
  let identity=phone || navigation?.type==='reload' ? JSON.parse(sessionStorage.getItem(storage)) : null;
  if(invite && identity?.room!==room) identity=null;
  // A camera can navigate an existing /join document by changing only its fragment.
  if(phone) window.addEventListener('hashchange',()=>location.reload());
  let ws, retry, watchdog, lostAt, received, version=0;
  let active=true, lastInvite;
  const clear=()=>{ clearTimeout(watchdog);clearTimeout(retry); };
  const send=data=>{
    if(ws?.readyState===WebSocket.OPEN && ws.bufferedAmount<65536) ws.send(JSON.stringify(data));
    else if(ws) disconnect(ws);
  };
  function end(reason) {
    active=false;
    identity=null;
    sessionStorage.removeItem(storage);
    if(phone) history.replaceState(null,'','/join');
    clear();
    onEnd(reason);
  }
  function disconnect(socket,reason) {
    if(ws!==socket) return;
    ws=null;
    clear();
    socket.close();
    if(reason==='lost' && phone && identity) {
      // A seat may have expired while its display and invitation are still live.
      identity=null;
      version=0;
      lostAt=null;
      sessionStorage.removeItem(storage);
      if(invite) return connect();
      return onEnd('seatLost');
    }
    if(!identity && phone && invite && ['badCode','fullCode','invalid'].includes(reason)) {
      lastInvite=invite;
      if(reason==='badCode' && invite.type==='resolve') reason='invalid';
      invite=null;
      version=0;
      history.replaceState(null,'','/join');
      return onEnd(reason);
    }
    if(reason && !(reason==='occupied' && identity && !phone && lostAt)) {
      if(!identity && phone && !version) {
        invite=null;
        history.replaceState(null,'','/join');
        onEnd(reason);
        return;
      }
      return end(reason);
    }
    lostAt??=Date.now();
    if(Date.now()-lostAt>65000) return end('lost');
    onLost();
    if(!document.hidden || !phone) retry=setTimeout(connect,900);
  }
  function connect() {
    if(!active || ws) return;
    clear();
    if(lostAt && Date.now()-lostAt>65000) return end('lost');
    if(!identity && !invite && phone) return onEnd();
    const socket=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/socket');
    ws=socket;
    let delivery=0,waitingForView=false;
    function arm(ms) {
      clearTimeout(watchdog);
      watchdog=setTimeout(()=>disconnect(socket),ms);
    }
    arm(10000);
    socket.onopen=()=>{
      if(ws===socket) send(identity ? {type:'resume',room:identity.room,key:identity.key} : invite || {type:'create',locale});
    };
    socket.onclose=e=>disconnect(socket,e.code===4001 ? e.reason : undefined);
    socket.onmessage=e=>{
      if(ws!==socket) return;
      received=performance.now();
      arm(16000);
      const data=JSON.parse(e.data);
      if(data.type==='pulse') return;
      if(data.type==='session') {
        version=0;
        identity={room:data.room,key:data.key,locale:data.locale};
        sessionStorage.setItem(storage,JSON.stringify(identity));
        invite=null;
        if(phone) history.replaceState(null,'','/join');
        return;
      }
      if(data.delivery) {
        if(data.type==='view') waitingForView=false;
        else if(waitingForView) return;
        else if(data.delivery!==delivery+1){
          waitingForView=true;
          send({type:'sync',rev:1});
          return;
        }
        delivery=data.delivery;
      }
      if(data.version && data.version<=version) return;
      if(data.version) version=data.version;
      if(data.type==='view') {
        lostAt=null;
        if(phone && identity && invite) {
          invite=null;
          history.replaceState(null,'','/join');
        }
        if(identity && identity.locale!==data.locale) {
          identity.locale=data.locale;
          sessionStorage.setItem(storage,JSON.stringify(identity));
        }
        onView(data);
      } else onEvent(data);
    };
  }
  function suspend() {
    if(ws && (identity || invite)) disconnect(ws);
  }
  function resume() {
    if(!active || document.hidden || !(identity || invite)) return;
    if(phone && !ws) lostAt=null;
    if(ws && performance.now()-received>10000) suspend();
    if(!ws) connect();
  }
  window.addEventListener('offline',suspend);
  window.addEventListener('pagehide',suspend);
  window.addEventListener('pageshow',resume);
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden && phone) suspend();
    else resume();
  });
  return {
    start:connect,send,
    cancel() {
      const socket=ws;
      ws=null;
      socket?.close();
      clear();
      invite=lastInvite=null;
      version=0;
      lostAt=null;
    },
    recheck() {
      if(ws) disconnect(ws);
      connect();
    },
    retry() {
      if(!invite && !identity && lastInvite) invite=lastInvite;
      connect();
    },
    code(code) {
      if(ws) return;
      let device=localStorage.getItem('gameportal.device');
      if(!device) {
        device=Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
        localStorage.setItem('gameportal.device',device);
      }
      invite={type:'code',code,device};
      connect();
    }
  };
}
