const express=require('express'), http=require('http'), path=require('path'), fs=require('fs');
const session=require('express-session'), bcrypt=require('bcryptjs');
const {Server}=require('socket.io');
const app=express(), server=http.createServer(app), io=new Server(server);
const PORT=process.env.PORT||3000, OWNER_SECRET=process.env.OWNER_SECRET||'change-this-owner-secret';
const DB=path.join(__dirname,'data.json');
const blank={users:{},families:{},churches:{},moments:[],messages:[],tags:[],bids:[],rooms:{}};
let db=fs.existsSync(DB)?JSON.parse(fs.readFileSync(DB)):blank;
function save(){fs.writeFileSync(DB,JSON.stringify(db,null,2))}
app.use(express.json({limit:'1mb'}));
app.use(session({secret:process.env.SESSION_SECRET||'change-this-session-secret',resave:false,saveUninitialized:false,cookie:{httpOnly:true,sameSite:'lax'}}));
app.use(express.static(path.join(__dirname,'public')));
function user(req,res,next){const u=db.users[req.session.uid];if(!u)return res.status(401).json({error:'Sign in first'});req.user=u;next()}
function admin(req,res,next){if(!['owner','admin'].includes(req.user.role))return res.status(403).json({error:'Admin only'});next()}
function safe(u){return {id:u.id,name:u.name,age:u.age,country:u.country,bio:u.bio,avatar:u.avatar,role:u.role,coins:u.coins||0,familyId:u.familyId||null,createdAt:u.createdAt}}
app.post('/api/register',async(req,res)=>{let {name,password,ownerKey}=req.body;if(!name||!password||password.length<6)return res.status(400).json({error:'Name and password (6+ characters) required'});let id=String(name).trim().toLowerCase();if(db.users[id])return res.status(409).json({error:'Name already used'});let role=ownerKey===OWNER_SECRET?'owner':'member';db.users[id]={id,name:String(name).trim().slice(0,24),password:await bcrypt.hash(password,10),age:'',country:'',bio:'',avatar:'',role,coins:100,createdAt:Date.now()};req.session.uid=id;save();res.json({user:safe(db.users[id])})});
app.post('/api/login',async(req,res)=>{let {name,password}=req.body,u=db.users[String(name||'').trim().toLowerCase()];if(!u||!await bcrypt.compare(password||'',u.password))return res.status(401).json({error:'Wrong name or password'});req.session.uid=u.id;res.json({user:safe(u)})});
app.post('/api/logout',(req,res)=>req.session.destroy(()=>res.json({ok:true})));
app.get('/api/me',user,(req,res)=>res.json({user:safe(req.user)}));
app.patch('/api/profile',user,(req,res)=>{for(let k of ['name','age','country','bio','avatar'])if(req.body[k]!==undefined)req.user[k]=String(req.body[k]).slice(0,k==='bio'?180: k==='name'?24:80);save();res.json({user:safe(req.user)})});
app.get('/api/users',user,(req,res)=>res.json({users:Object.values(db.users).map(safe).sort((a,b)=>(b.coins||0)-(a.coins||0))}));
app.post('/api/admin/role',user,admin,(req,res)=>{let target=db.users[String(req.body.userId||'').toLowerCase()];if(!target)return res.status(404).json({error:'User not found'});if(req.user.role!=='owner'||target.role==='owner')return res.status(403).json({error:'Only owner can change member/admin roles'});target.role=req.body.role==='admin'?'admin':'member';save();res.json({user:safe(target)})});
app.post('/api/admin/coins',user,admin,(req,res)=>{let target=db.users[String(req.body.userId||'').toLowerCase()],amount=Math.max(-100000,Math.min(100000,Number(req.body.amount)||0));if(!target)return res.status(404).json({error:'User not found'});target.coins=Math.max(0,(target.coins||0)+amount);save();res.json({user:safe(target)})});
app.post('/api/families',user,(req,res)=>{let name=String(req.body.name||'').trim().slice(0,30);if(!name)return res.status(400).json({error:'Family name required'});let id='f'+Date.now();db.families[id]={id,name,owner:req.user.id,members:[req.user.id]};req.user.familyId=id;save();res.json({family:db.families[id]})});
app.post('/api/families/join',user,(req,res)=>{let f=db.families[req.body.id];if(!f)return res.status(404).json({error:'Family not found'});if(!f.members.includes(req.user.id))f.members.push(req.user.id);req.user.familyId=f.id;save();res.json({family:f})});
app.get('/api/families',user,(req,res)=>res.json({families:Object.values(db.families)}));
app.post('/api/churches',user,(req,res)=>{let name=String(req.body.name||'').trim().slice(0,40);if(!name)return res.status(400).json({error:'Church name required'});let id='ch'+Date.now();db.churches[id]={id,name,owner:req.user.id,members:[req.user.id]};save();res.json({church:db.churches[id]})});
app.post('/api/churches/join',user,(req,res)=>{let c=db.churches[req.body.id];if(!c)return res.status(404).json({error:'Church not found'});if(!c.members.includes(req.user.id))c.members.push(req.user.id);save();res.json({church:c})});
app.get('/api/churches',user,(req,res)=>res.json({churches:Object.values(db.churches)}));
app.post('/api/moments',user,(req,res)=>{let body=String(req.body.text||'').trim().slice(0,240);if(!body)return res.status(400).json({error:'Write a moment'});let m={id:'m'+Date.now(),userId:req.user.id,text:body,at:Date.now()};db.moments.unshift(m);db.moments=db.moments.slice(0,200);save();io.emit('moment',m);res.json({moment:m})});
app.get('/api/moments',user,(req,res)=>res.json({moments:db.moments}));
app.get('/api/tags',user,(req,res)=>res.json({tags:db.tags,bids:db.bids.slice(-50)}));
app.post('/api/tags',user,admin,(req,res)=>{let name=String(req.body.name||'').trim().slice(0,24);if(!name)return res.status(400).json({error:'Tag name required'});db.tags.push({id:'t'+Date.now(),name,startingBid:Math.max(1,Number(req.body.startingBid)||10),owner:null,active:true});save();res.json({tags:db.tags})});
app.post('/api/bid',user,(req,res)=>{let tag=db.tags.find(t=>t.id===req.body.tagId&&t.active);let amount=Math.floor(Number(req.body.amount));if(!tag||!Number.isFinite(amount)||amount<=0)return res.status(400).json({error:'Invalid auction'});let highest=db.bids.filter(b=>b.tagId===tag.id).sort((a,b)=>b.amount-a.amount)[0];let minimum=highest?highest.amount+1:tag.startingBid;if(amount<minimum)return res.status(400).json({error:'Bid must be at least '+minimum});if(req.user.coins<amount)return res.status(400).json({error:'Not enough coins'});req.user.coins-=amount;let bid={id:'b'+Date.now(),tagId:tag.id,userId:req.user.id,amount,at:Date.now()};db.bids.push(bid);tag.owner=req.user.id;save();io.emit('auction',bid);res.json({bid,user:safe(req.user)})});
io.use((socket,next)=>{let uid=socket.request.session?.uid;if(!uid||!db.users[uid])return next(new Error('Sign in first'));socket.userId=uid;next()});
const wrap=require('express-session'); // share the HTTP session with Socket.IO
const sessionMiddleware=app._router.stack.find(x=>x.name==='session').handle;
io.engine.use(sessionMiddleware);
io.on('connection',socket=>{
 const uid=socket.userId;
 socket.emit('chat:history',db.messages.slice(-60));
 socket.on('room:join',({room})=>{room=String(room||'').trim().slice(0,30);if(!room)return;let members=io.sockets.adapter.rooms.get('voice:'+room);if(members&&members.size>=8){socket.emit('room:error','Room is full (8 people maximum)');return}for(const r of socket.rooms)if(r.startsWith('voice:'))socket.leave(r);socket.join('voice:'+room);socket.data.voiceRoom=room;socket.to('voice:'+room).emit('peer:joined',{id:socket.id,user:safe(db.users[uid])});socket.emit('room:joined',{room,peers:[...(io.sockets.adapter.rooms.get('voice:'+room)||[])].filter(id=>id!==socket.id).map(id=>({id,user:safe(db.users[io.sockets.sockets.get(id)?.userId])}))});});
 socket.on('room:leave',()=>leave(socket));
 socket.on('webrtc:signal',({to,signal})=>{if(to&&signal)io.to(to).emit('webrtc:signal',{from:socket.id,signal})});
 socket.on('chat:send',({text})=>{text=String(text||'').trim().slice(0,500);if(!text)return;let m={id:'c'+Date.now()+Math.random(),userId:uid,name:db.users[uid].name,text,at:Date.now()};db.messages.push(m);db.messages=db.messages.slice(-300);save();io.emit('chat:message',m)});
 socket.on('disconnect',()=>leave(socket));
});
function leave(s){let r=s.data.voiceRoom;if(r){s.to('voice:'+r).emit('peer:left',{id:s.id});s.leave('voice:'+r);s.data.voiceRoom=null}}
app.get('*',(req,res)=>res.sendFile(path.join(__dirname,'public','index.html')));
server.listen(PORT,()=>console.log(`NF PARTY running on http://localhost:${PORT}`));
