const express=require('express');
const path=require('path');
const fs=require('fs');
const session=require('express-session');
const multer=require('multer');
require('dotenv').config();
const app=express(),PORT=process.env.PORT||3000;
const ROOT=__dirname,PUBLIC=path.join(ROOT,'public'),PLUGINS=path.join(PUBLIC,'plugins');
fs.mkdirSync(PLUGINS,{recursive:true});
app.use(express.json({limit:'2mb'}));
app.use(session({secret:process.env.SESSION_SECRET||'panca-local-secret',resave:false,saveUninitialized:false,cookie:{httpOnly:true,sameSite:'lax'}}));
app.use(express.static(PUBLIC));
const spotifyAuth = require("./server/spotify-auth");
app.use(spotifyAuth);
const upload=multer({storage:multer.diskStorage({destination:(req,file,cb)=>cb(null,PLUGINS),filename:(req,file,cb)=>{const safe=path.basename(file.originalname).replace(/[^a-zA-Z0-9._-]/g,'_');cb(null,Date.now()+'-'+safe)}}),limits:{fileSize:512*1024}});
function admin(req,res,next){if(req.session.pluginAdmin)return next();res.status(401).json({error:'Plugin Storage membutuhkan PIN admin.'})}
app.post('/api/plugin/login',(req,res)=>{if(String(req.body.pin||'')===String(process.env.PLUGIN_ADMIN_PIN||'123456')){req.session.pluginAdmin=true;return res.json({ok:true})}res.status(403).json({error:'PIN salah'})});
app.post('/api/plugins/upload',admin,upload.single('plugin'),(req,res)=>{if(!req.file)return res.status(400).json({error:'File kosong'});if(!/\.js$/i.test(req.file.originalname))return res.status(400).json({error:'Hanya plugin .js yang diizinkan'});res.json({ok:true,file:req.file.filename})});
app.get('/api/plugins',(req,res)=>{const files=fs.readdirSync(PLUGINS).filter(x=>x.endsWith('.js')).map(x=>({name:x,url:'/plugins/'+x}));res.json(files)});
app.delete('/api/plugins/:name',admin,(req,res)=>{const n=path.basename(req.params.name);const p=path.join(PLUGINS,n);if(!p.startsWith(PLUGINS)||!fs.existsSync(p))return res.status(404).json({error:'Tidak ditemukan'});fs.unlinkSync(p);res.json({ok:true})});
app.get('/api/me',(req,res)=>res.json({user:req.session.user||null}));
app.get('/auth/:provider',(req,res)=>{const p=req.params.provider;const url={google:process.env.GOOGLE_AUTH_URL,github:process.env.GITHUB_AUTH_URL,facebook:process.env.FACEBOOK_AUTH_URL}[p];if(!url)return res.status(503).send('OAuth '+p+' belum dikonfigurasi di .env');res.redirect(url)});
app.get('/auth/:provider/callback',(req,res)=>{req.session.user={provider:req.params.provider,name:'PANCAA'};res.redirect('/#home')});
async function proxy(url,res){try{const r=await fetch(url);const t=await r.text();res.status(r.status).type(r.headers.get('content-type')||'application/json').send(t)}catch(e){res.status(502).json({error:e.message})}}
function proxyRoute(route,buildUrl){app.get(route,(req,res)=>proxy(buildUrl(req),res))}
const EQURAN='https://equran.id/api/v2/';
proxyRoute('/api/quran/surat',()=>EQURAN+'surat');
proxyRoute('/api/quran/surat/:id',req=>EQURAN+'surat/'+encodeURIComponent(req.params.id));
proxyRoute('/api/quran/tafsir/:id',req=>EQURAN+'tafsir/'+encodeURIComponent(req.params.id));
app.get('*',(req,res)=>res.sendFile(path.join(PUBLIC,'index.html')));
app.listen(PORT,'0.0.0.0',()=>console.log(`🚀 PANCAA V4.6 → http://127.0.0.1:${PORT}`));
