const express=require('express');
const path=require('path');
const fs=require('fs');
const crypto=require('crypto');
const session=require('express-session');
const multer=require('multer');
require('dotenv').config();
const app=express(),PORT=process.env.PORT||3000;
const PROD=process.env.NODE_ENV==='production';
const ROOT=__dirname,PUBLIC=path.join(ROOT,'public'),PLUGINS=path.join(PUBLIC,'plugins');
fs.mkdirSync(PLUGINS,{recursive:true});
const SESSION_SECRET=process.env.SESSION_SECRET||(()=>{if(PROD)throw new Error('SESSION_SECRET wajib diset di environment production.');return crypto.randomBytes(32).toString('hex')})();
const PLUGIN_ADMIN_PIN=process.env.PLUGIN_ADMIN_PIN||'';
app.use(express.json({limit:'2mb'}));
if(PROD)app.set('trust proxy',1);
app.use(session({secret:SESSION_SECRET,resave:false,saveUninitialized:false,cookie:{httpOnly:true,sameSite:'lax',secure:PROD}}));
app.use(express.static(PUBLIC));
const spotifyAuth = require("./server/spotify-auth");
app.use(spotifyAuth);
const upload=multer({
  storage:multer.diskStorage({destination:(req,file,cb)=>cb(null,PLUGINS),filename:(req,file,cb)=>{const safe=path.basename(file.originalname).replace(/[^a-zA-Z0-9._-]/g,'_');cb(null,Date.now()+'-'+safe)}}),
  limits:{fileSize:512*1024,files:1},
  fileFilter:(req,file,cb)=>{if(!/\.js$/i.test(path.basename(file.originalname)))return cb(new Error('Hanya plugin .js yang diizinkan'));cb(null,true)}
});
function admin(req,res,next){if(req.session.pluginAdmin)return next();res.status(401).json({error:'Plugin Storage membutuhkan PIN admin.'})}
function timingSafeEqual(a,b){const ba=Buffer.from(String(a)),bb=Buffer.from(String(b));if(ba.length!==bb.length)return false;return crypto.timingSafeEqual(ba,bb)}
const loginAttempts=new Map();
function throttled(ip){const rec=loginAttempts.get(ip);if(!rec)return false;if(Date.now()-rec.first>15*60*1000){loginAttempts.delete(ip);return false}return rec.count>=10}
function recordAttempt(ip){const rec=loginAttempts.get(ip);if(!rec||Date.now()-rec.first>15*60*1000)return loginAttempts.set(ip,{count:1,first:Date.now()});rec.count++}
app.post('/api/plugin/login',(req,res)=>{
  if(!PLUGIN_ADMIN_PIN)return res.status(503).json({error:'PLUGIN_ADMIN_PIN belum dikonfigurasi.'});
  const ip=req.ip||'unknown';
  if(throttled(ip))return res.status(429).json({error:'Terlalu banyak percobaan. Coba lagi nanti.'});
  if(timingSafeEqual(req.body.pin||'',PLUGIN_ADMIN_PIN)){loginAttempts.delete(ip);req.session.pluginAdmin=true;return res.json({ok:true})}
  recordAttempt(ip);
  res.status(403).json({error:'PIN salah'})
});
app.post('/api/plugins/upload',admin,(req,res)=>{upload.single('plugin')(req,res,err=>{if(err)return res.status(400).json({error:err.message});if(!req.file)return res.status(400).json({error:'File kosong'});res.json({ok:true,file:req.file.filename})})});
app.get('/api/plugins',(req,res)=>{const files=fs.readdirSync(PLUGINS).filter(x=>x.endsWith('.js')).map(x=>({name:x,url:'/plugins/'+x}));res.json(files)});
app.delete('/api/plugins/:name',admin,(req,res)=>{const n=path.basename(req.params.name);const p=path.join(PLUGINS,n);if(path.dirname(p)!==PLUGINS||!fs.existsSync(p))return res.status(404).json({error:'Tidak ditemukan'});fs.unlinkSync(p);res.json({ok:true})});
app.get('/api/me',(req,res)=>res.json({user:req.session.user||null}));
const OAUTH_URLS={google:process.env.GOOGLE_AUTH_URL,github:process.env.GITHUB_AUTH_URL,facebook:process.env.FACEBOOK_AUTH_URL};
app.get('/auth/:provider',(req,res)=>{
  const p=req.params.provider,base=OAUTH_URLS[p];
  if(!base)return res.status(503).send('OAuth '+p+' belum dikonfigurasi di .env');
  const state=crypto.randomBytes(24).toString('hex');
  req.session.oauth={provider:p,state};
  const url=new URL(base);url.searchParams.set('state',state);
  res.redirect(url.toString())
});
app.get('/auth/:provider/callback',(req,res)=>{
  const pending=req.session.oauth;
  delete req.session.oauth;
  if(!pending||pending.provider!==req.params.provider||!req.query.state||!timingSafeEqual(req.query.state,pending.state))return res.status(400).send('OAuth state tidak valid.');
  if(!req.query.code)return res.status(400).send('OAuth code tidak ada.');
  req.session.user={provider:req.params.provider,name:'PANCAA'};
  res.redirect('/#home')
});
async function proxy(url,res){try{const r=await fetch(url);const t=await r.text();res.status(r.status).type(r.headers.get('content-type')||'application/json').send(t)}catch(e){res.status(502).json({error:e.message})}}
app.get('/api/quran/surat',(q,r)=>proxy('https://equran.id/api/v2/surat',r));
app.get('/api/quran/surat/:id',(q,r)=>proxy('https://equran.id/api/v2/surat/'+encodeURIComponent(q.params.id),r));
app.get('/api/quran/tafsir/:id',(q,r)=>proxy('https://equran.id/api/v2/tafsir/'+encodeURIComponent(q.params.id),r));
app.get('*',(req,res)=>res.sendFile(path.join(PUBLIC,'index.html')));
app.listen(PORT,'0.0.0.0',()=>console.log(`🚀 PANCAA V4.6 → http://127.0.0.1:${PORT}`));
