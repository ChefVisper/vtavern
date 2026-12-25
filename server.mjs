// Loopback-only local server. No build or runtime dependencies.
import {createServer} from 'node:http';
import {createReadStream,readdirSync} from 'node:fs';
import {dirname,extname,join} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=dirname(fileURLToPath(import.meta.url));
const game=join(root,'game');
const assets=join(root,'web','assets');
const paths=new Map([['/',join(game,'index.html')],['/index.html',join(game,'index.html')]]);
for(const name of readdirSync(game)){
  if(/^[a-z-]+\.(js|css|html|svg)$/.test(name))paths.set('/game/'+name,join(game,name));
}
for(const name of readdirSync(assets)){
  if(name.endsWith('.woff2'))paths.set('/assets/'+name,join(assets,name));
}
const type={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml','.woff2':'font/woff2'};
const port=Number(process.env.PORT||5173);
createServer((req,res)=>{
  const path=paths.get(req.url.split('?')[0]);
  if(!path||!['GET','HEAD'].includes(req.method))return res.writeHead(404).end();
  res.setHeader('Content-Type',type[extname(path)]);
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Cache-Control',path.endsWith('.woff2')?'public,max-age=31536000,immutable':'no-cache');
  if(req.method==='HEAD')return res.end();
  createReadStream(path).on('error',()=>res.writeHead(404).end()).pipe(res);
}).on('error',err=>{
  console.error(err.code==='EADDRINUSE'?'Port '+port+' is busy. Stop the other server or set PORT.':err.message);
  process.exitCode=1;
}).listen(port,'127.0.0.1',()=>console.log('vTavern · http://127.0.0.1:'+port+' · Ctrl+C to stop'));
