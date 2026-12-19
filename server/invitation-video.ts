import {spawn} from 'node:child_process';
import type {IncomingMessage, ServerResponse} from 'node:http';
import {fileURLToPath} from 'node:url';
import ffmpeg from '@ffmpeg-installer/ffmpeg';
import {orbitPlate} from './invitation-qr.ts';

// Neither the room credentials nor the QR go on disk, in a URL or on argv.
// The input film has no invitation. Only this process sees the live overlay.
function render(matrix:number[][], res:ServerResponse) {
  const {size,data} = orbitPlate(matrix);
  const background = fileURLToPath(new URL('./orbit-'+matrix.length+'.mp4',import.meta.url));
  const filter = '[1:v]loop=loop=-1:size=1:start=0,setpts=N/(30*TB),format=yuva420p,'+
    'fade=in:st=2.75:d=1:alpha=1[qr];[0:v][qr]overlay=(W-w)/2:(H-h)/2:shortest=1';
  const child = spawn(ffmpeg.path,[
    '-loglevel','error','-filter_complex_threads','1','-threads','1','-i',background,
    '-f','rawvideo','-pix_fmt','rgba','-s',size+'x'+size,'-framerate','30','-i','pipe:0',
    '-filter_complex',filter,'-an','-threads','1','-c:v','libx264','-preset','ultrafast',
    '-tune','zerolatency','-crf','24','-g','114','-pix_fmt','yuv420p',
    '-movflags','frag_keyframe+empty_moov+default_base_moof','-f','mp4','pipe:1'
  ],{windowsHide:true,stdio:['pipe','pipe','inherit']});

  return new Promise<void>(resolve=>{
    const cancel = ()=>child.kill('SIGKILL');
    res.once('close',cancel);
    const timer = setTimeout(cancel,12000);
    child.on('error',error=>console.error('Invitation encoder failed',error.message));
    child.stdin.on('error',error=>{
      if (!res.destroyed) console.error('Invitation input failed',error.message);
    });
    res.setHeader('Content-Type','video/mp4');
    child.stdout.pipe(res,{end:false});
    child.once('close',(code,signal)=>{
      clearTimeout(timer);
      res.off('close',cancel);
      if (!res.destroyed) {
        if (code===0) res.end();
        else {
          console.error('Invitation encoding stopped',code,signal);
          if (res.headersSent) res.destroy();
          else res.writeHead(503).end();
        }
      }
      resolve();
    });
    child.stdin.end(data);
  });
}

// Serial admission keeps concurrent displays from spawning unbounded encoders.
// Recheck the display on admission because the invitation can expire in line.
export function invitationVideos(lookup:(ticket:string)=>number[][] | undefined) {
  const queue = new Map<string,ServerResponse>();
  let active:string | undefined;
  async function drain() {
    if (active) return;
    for (const [ticket,res] of queue) {
      queue.delete(ticket);
      const matrix = lookup(ticket);
      if (!matrix) {
        res.writeHead(404).end();
        continue;
      }
      active = ticket;
      try { await render(matrix,res); }
      finally { active = undefined; }
    }
  }

  return (req:IncomingMessage,res:ServerResponse)=>{
    const ticket = /^Bearer ([\w-]{32})$/.exec(req.headers.authorization ?? '')?.[1];
    if (!ticket || !lookup(ticket)) return res.writeHead(404).end();
    if (active===ticket || queue.has(ticket) || queue.size>=8) return res.writeHead(503).end();
    queue.set(ticket,res);
    res.once('close',()=>{ if (queue.get(ticket)===res) queue.delete(ticket); });
    void drain();
  };
}
