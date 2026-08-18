const express=require('express');
const path=require('path');
const fs=require('fs');
const session=require('express-session');
const multer=require('multer');
require('dotenv').config();
const app=express(),PORT=process.env.PORT||3000;
const ROOT=__dirname,PUBLIC=path.join(ROOT,'public'),PLUGINS=path.join(PUBLIC,'plugins');
const INDEX=path.join(PUBLIC,'index.html');

try{
  fs.mkdirSync(PLUGINS,{recursive:true});
}catch(e){
  console.error('[fatal] Tidak bisa membuat direktori plugin '+PLUGINS+': '+e.message);
  process.exit(1);
}

app.use(express.json({limit:'2mb'}));
app.use(session({secret:process.env.SESSION_SECRET||'panca-local-secret',resave:false,saveUninitialized:false,cookie:{httpOnly:true,sameSite:'lax'}}));
app.use(express.static(PUBLIC));

// The Spotify auth router is optional: mount it when present, but never hide a
// real failure coming from inside the module itself.
const SPOTIFY_AUTH='./server/spotify-auth';
try{
  app.use(require(SPOTIFY_AUTH));
}catch(e){
  if(e&&e.code==='MODULE_NOT_FOUND'&&String(e.message).includes(SPOTIFY_AUTH)){
    console.warn('[warn] '+SPOTIFY_AUTH+' tidak ditemukan; endpoint Spotify dinonaktifkan.');
  }else{
    throw e;
  }
}

const upload=multer({
  storage:multer.diskStorage({
    destination:(req,file,cb)=>cb(null,PLUGINS),
    filename:(req,file,cb)=>{const safe=path.basename(file.originalname).replace(/[^a-zA-Z0-9._-]/g,'_');cb(null,Date.now()+'-'+safe)}
  }),
  limits:{fileSize:512*1024},
  fileFilter:(req,file,cb)=>{
    if(!/\.js$/i.test(file.originalname)){
      const err=new Error('Hanya plugin .js yang diizinkan');
      err.status=400;
      return cb(err);
    }
    cb(null,true);
  }
});

function admin(req,res,next){if(req.session.pluginAdmin)return next();res.status(401).json({error:'Plugin Storage membutuhkan PIN admin.'})}

app.post('/api/plugin/login',(req,res)=>{if(String(req.body?.pin||'')===String(process.env.PLUGIN_ADMIN_PIN||'123456')){req.session.pluginAdmin=true;return res.json({ok:true})}res.status(403).json({error:'PIN salah'})});

app.post('/api/plugins/upload',admin,upload.single('plugin'),(req,res)=>{
  if(!req.file)return res.status(400).json({error:'File kosong'});
  res.json({ok:true,file:req.file.filename});
});

app.get('/api/plugins',(req,res,next)=>{
  let files;
  try{
    files=fs.readdirSync(PLUGINS);
  }catch(e){
    return next(e);
  }
  res.json(files.filter(x=>x.endsWith('.js')).map(x=>({name:x,url:'/plugins/'+x})));
});

app.delete('/api/plugins/:name',admin,(req,res,next)=>{
  const n=path.basename(req.params.name);
  const p=path.join(PLUGINS,n);
  if(path.dirname(p)!==PLUGINS||!n.endsWith('.js'))return res.status(400).json({error:'Nama plugin tidak valid'});
  try{
    fs.unlinkSync(p);
  }catch(e){
    if(e.code==='ENOENT')return res.status(404).json({error:'Tidak ditemukan'});
    return next(e);
  }
  res.json({ok:true});
});

app.get('/api/me',(req,res)=>res.json({user:req.session.user||null}));
app.get('/auth/:provider',(req,res)=>{const p=req.params.provider;const url={google:process.env.GOOGLE_AUTH_URL,github:process.env.GITHUB_AUTH_URL,facebook:process.env.FACEBOOK_AUTH_URL}[p];if(!url)return res.status(503).send('OAuth '+p+' belum dikonfigurasi di .env');res.redirect(url)});
app.get('/auth/:provider/callback',(req,res)=>{req.session.user={provider:req.params.provider,name:'PANCAA'};res.redirect('/#home')});

async function proxy(url,res){
  let r,body;
  try{
    r=await fetch(url);
    body=await r.text();
  }catch(e){
    console.error('[proxy] '+url+' gagal: '+(e.message||e));
    return res.status(502).json({error:'Upstream tidak dapat dihubungi: '+(e.message||'unknown error'),url});
  }
  res.status(r.status).type(r.headers.get('content-type')||'application/json').send(body);
}

app.get('/api/quran/surat',(q,r)=>proxy('https://equran.id/api/v2/surat',r));
app.get('/api/quran/surat/:id',(q,r)=>proxy('https://equran.id/api/v2/surat/'+encodeURIComponent(q.params.id),r));
app.get('/api/quran/tafsir/:id',(q,r)=>proxy('https://equran.id/api/v2/tafsir/'+encodeURIComponent(q.params.id),r));

app.use('/api',(req,res)=>res.status(404).json({error:'Endpoint tidak ditemukan: '+req.method+' /api'+req.path}));

app.get('*',(req,res,next)=>{
  res.sendFile(INDEX,e=>{
    if(!e)return;
    if(e.code==='ENOENT')return res.status(404).type('text/plain').send('public/index.html belum ada. Jalankan npm run setup.');
    next(e);
  });
});

app.use((err,req,res,next)=>{
  const status=err.status||err.statusCode||(err instanceof multer.MulterError?(err.code==='LIMIT_FILE_SIZE'?413:400):500);
  if(status>=500)console.error('[error] '+req.method+' '+req.originalUrl+': '+(err.stack||err.message));
  else console.warn('[warn] '+req.method+' '+req.originalUrl+': '+err.message);
  if(res.headersSent)return next(err);
  const message=err.code==='LIMIT_FILE_SIZE'?'Ukuran plugin melebihi batas 512 KB':(status>=500?'Terjadi kesalahan internal':err.message);
  res.status(status).json({error:message});
});

process.on('unhandledRejection',reason=>{
  console.error('[unhandledRejection] '+((reason&&reason.stack)||reason));
});
process.on('uncaughtException',e=>{
  console.error('[uncaughtException] '+(e.stack||e.message));
  process.exit(1);
});

const server=app.listen(PORT,'0.0.0.0',()=>console.log(`🚀 PANCAA V4.6 → http://127.0.0.1:${PORT}`));
server.on('error',e=>{
  if(e.code==='EADDRINUSE')console.error('[fatal] Port '+PORT+' sudah dipakai. Set PORT lain di .env.');
  else console.error('[fatal] Server gagal start: '+(e.stack||e.message));
  process.exit(1);
});
