// Resolve the route once, before importing either role's UI or opening a socket.
export function intent({path,tv,display,controller,touch,coarse,edge,agent}) {
  if(path==='/join')return 'controller';
  if(tv || display || /Android TV|GoogleTV|SmartTV|HbbTV|CrKey|TV Bro|\bAFT\w+|\bBRAVIA\b/i.test(agent))return 'display';
  if(controller)return 'controller';
  if(!touch || !coarse)return 'display';
  if(edge<600)return 'controller';
  return edge<=1024?'choose':'display';
}

export function route() {
  const query=new URLSearchParams(location.search);
  const role=intent({path:location.pathname,tv:query.has('tv')||query.has('display'),
    display:performance.getEntriesByType('navigation')[0]?.type==='reload'&&sessionStorage.getItem('gameportal.display'),
    controller:sessionStorage.getItem('gameportal.controller'),
    touch:navigator.maxTouchPoints>0,coarse:matchMedia('(pointer: coarse)').matches,
    edge:Math.min(screen.width,screen.height),agent:navigator.userAgent});
  if(role==='controller' && location.pathname==='/')history.replaceState(null,'','/join');
  return role;
}
