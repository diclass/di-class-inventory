import {readFileSync, mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createDecipheriv} from 'node:crypto';
import {spawn,spawnSync} from 'node:child_process';
try {
  const key=Buffer.from(process.env.APP_RELEASE_KEY||'', 'hex');
  if(key.length!==32)throw Error('missing release key');
  const box=Buffer.from(readFileSync(new URL('./app.sealed',import.meta.url),'utf8'),'base64');
  const decipher=createDecipheriv('aes-256-gcm',key,box.subarray(0,12));
  decipher.setAuthTag(box.subarray(12,28));
  const tar=Buffer.concat([decipher.update(box.subarray(28)),decipher.final()]);
  const work=mkdtempSync(join(tmpdir(),'service-'));
  process.umask(0o077);
  const env={...process.env, APP_ORIGIN:process.env.APP_ORIGIN||process.env.RENDER_EXTERNAL_URL, HOST:'0.0.0.0', NODE_ENV:'production'};
  delete env.APP_RELEASE_KEY;
  if(spawnSync('tar',['-xz','-C',work,'-f','-'],{input:tar,env:{PATH:process.env.PATH}}).status!==0)throw Error('archive extraction failed');
  const safeEnv={PATH:process.env.PATH,HOME:work,CI:'true',npm_config_cache:join(work,'.npm')};
  if(spawnSync('npm',['ci','--omit=dev','--ignore-scripts','--no-audit','--no-fund'],{cwd:work,env:safeEnv,stdio:'inherit'}).status!==0)throw Error('dependency installation failed');
  const app=spawn(process.execPath,['server.mjs'],{cwd:work,env,stdio:'inherit'});
  for(const signal of ['SIGTERM','SIGINT'])process.on(signal,()=>app.kill(signal));
  app.on('exit',(code)=>process.exit(code??1));
  app.on('error',()=>process.exit(1));
} catch (e) {
  console.error('Sealed service startup failed:',e.message);
  process.exit(1);
}
