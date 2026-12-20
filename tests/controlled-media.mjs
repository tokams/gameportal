// Local-only browser fixtures. The room and game still use the loopback WebSocket.
// Drive permission and grant timing independently of hardware and TURN.
export function controlledMedia() {
  const commands=[],tracks=[],requests=[];
  let socket,connection;
  window.WebSocket=class extends WebSocket {
    constructor(...args) {
      super(...args);
      socket=this;
    }
    send(packet) {
      const data=JSON.parse(packet);
      if(data.type==='voice') return commands.push(data);
      if(!data.type.startsWith('voice')) super.send(packet);
    }
  };
  window.RTCPeerConnection=class {
    constructor(){connection=this;this.connectionState='connected'}
    addTransceiver(){return {sender:{replaceTrack:async track=>{
      if(track.enabled) throw Error('Track enabled before grant');
    }}}}
    async createOffer(){return {sdp:'local'}}
    async setLocalDescription(){}
    close(){this.connectionState='closed'}
  };
  const packet=data=>socket.dispatchEvent(new MessageEvent('message',{data:JSON.stringify(data)}));
  const route={id:crypto.randomUUID(),room:1,ack:0};
  const me={id:'local',name:'Ada'};
  const state={type:'voiceState',multiple:true,enabled:true,rooms:[1,2],self:me.id,routes:[route]};
  navigator.mediaDevices.getUserMedia=constraints=>constraints.video?
    Promise.reject(new DOMException('Camera disabled in voice tests','NotAllowedError')):new Promise((resolve,reject)=>requests.push({resolve,reject}));
  window.media={
    commands,requests,tracks,me,route,
    start(){
      packet(state);
      packet({type:'ice',id:route.id});
    },
    permission(allowed=true){
      const request=requests.shift();
      if(!allowed) return request.reject(new DOMException('Denied','NotAllowedError'));
      const track={enabled:true,readyState:'live',stopped:false,stop(){this.stopped=true}};
      tracks.push(track);
      request.resolve({getAudioTracks:()=>[track]});
    },
    grant(fields,changes) {
      Object.assign(route,{ack:commands.at(-1)?.seq??0},fields);
      Object.assign(state,changes);
      packet(state);
    },
    connection(value) {
      connection.connectionState=value;
      connection.onconnectionstatechange();
    }
  };
}
