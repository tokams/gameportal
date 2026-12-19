import {createHash,randomUUID} from 'node:crypto';
import {linkSync,readFileSync,statSync,unlinkSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import type {ServerResponse} from 'node:http';

// Only the signed, origin-specific TV release can be published. No APK is built into the web image.
const releases = new Map([
  ['https://dev-gameportal.hereme.no','4eaa93b9462136cd83186f069abd83b6f424735fe576efacd8253f35c18bfc4b'],
  ['https://gameportal.hereme.no','5cb2351e9a7fc0163b7d16a1d12c6bfada1ae4d7f841c35863685545c43702e9'],
]);
const lifetime=24*60*60*1000;

export function installer(origin:string, directory='/dev/shm') {
  const digest=releases.get(origin);
  if(!digest) return;
  return installerWindow(directory,digest);
}

export function installerWindow(directory:string,digest:string) {
  if(!/^[a-f0-9]{64}$/.test(digest)) throw Error('Invalid installer digest');
  const file=join(directory,digest+'.apk');
  function verify(bytes:Buffer) {
    if(createHash('sha256').update(bytes).digest('hex')!==digest)
      throw Error('TV installer does not match the approved SHA-256');
  }
  function expires() {
    const stat=statSync(file,{throwIfNoEntry:false});
    return stat ? Math.floor(stat.mtimeMs)+lifetime : 0;
  }
  function expire() {
    const end=expires();
    if(end && Date.now()>=end) unlinkSync(file);
  }
  function publish(bytes:Buffer) {
    verify(bytes);
    const pending=file+'.'+randomUUID();
    writeFileSync(pending,bytes,{flag:'wx',mode:0o400});
    try {
      // Atomic, and a duplicate publication cannot extend an active window.
      linkSync(pending,file);
    } finally {
      unlinkSync(pending);
    }
    return {digest,expires:new Date(expires()).toISOString()};
  }
  function serve(res:ServerResponse) {
    let bytes:Buffer;
    try {
      if(Date.now()>=expires()) return res.writeHead(404).end();
      bytes=readFileSync(file);
      verify(bytes);
    } catch(error) {
      console.error('TV installer unavailable',error);
      return res.writeHead(503).end();
    }
    res.writeHead(200,{
      'Content-Type':'application/vnd.android.package-archive',
      'Content-Disposition':'attachment; filename="gameportal.apk"',
      'Content-Length':bytes.length,
      'X-Robots-Tag':'noindex, nofollow',
    }).end(bytes);
  }
  return {publish,serve,expire,verify};
}

// Invoked over the operator's authenticated container stdin. No HTTP upload surface.
if(import.meta.main) {
  const [origin,revision]=process.argv.slice(2);
  const target=installer(origin);
  if(!target || origin!==process.env.PORTAL_ORIGIN || !revision || revision!==process.env.REVISION)
    throw Error('TV installer target or revision mismatch');
  const chunks:Buffer[]=[];
  for await(const chunk of process.stdin) chunks.push(chunk);
  console.log(JSON.stringify({origin,...target.publish(Buffer.concat(chunks))}));
}
