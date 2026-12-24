import {useEffect,useRef,useState} from 'react';
import type {FormEvent} from 'react';
import WebApp from '@twa-dev/sdk';
import {Award,BookOpen,Check,ChevronRight,Gamepad2,MessageCircle,RefreshCw,Search,Send,ShieldCheck,Star,Trophy,UserPlus,Users,LogOut,ArrowLeft,Medal,Settings2,Pin,WifiOff,Heart} from 'lucide-react';
import type {AppUser,StudentProfileSummary,SocialOverview,SocialPerson,ChatMessage,ZakovatOverview,ZakovatTeam} from './lib/api';
import {getStudentProfile,getSocialOverview,searchSocialStudents,sendSocialFriendRequest,respondSocialFriendRequest,openSocialChat,getSocialChatMessages,sendSocialChatMessage,getStudentZakovat} from './lib/api';

type View='overview'|'activity'|'friends'|'chats';
export default function StudentProfile({user,onNavigate}:{user:AppUser;onNavigate:(tab:'tests'|'games')=>void}){
 const [view,setView]=useState<View>('overview');
 const [profile,setProfile]=useState<StudentProfileSummary|null>(null);
 const [social,setSocial]=useState<SocialOverview|null>(null);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState('');
 const [details,setDetails]=useState(false);
 const [search,setSearch]=useState('');
 const [results,setResults]=useState<SocialPerson[]>([]);
 const [searching,setSearching]=useState(false);
 const [busy,setBusy]=useState('');
 const [activeRoom,setActiveRoom]=useState('');
 const [activePerson,setActivePerson]=useState<SocialPerson|null>(null);
 const [chatViewMode,setChatViewMode]=useState<'list'|'private'|'team'|'states'>('list');
 const [chatSearch,setChatSearch]=useState('');
 const [chatFilter,setChatFilter]=useState<'all'|'private'|'team'|'unread'>('all');
 const [teamOverview,setTeamOverview]=useState<ZakovatOverview|null>(null);
 const [activeTeamId,setActiveTeamId]=useState('');
 const [teamLoading,setTeamLoading]=useState(false);
 const [messages,setMessages]=useState<ChatMessage[]>([]);
 const [message,setMessage]=useState('');
 const [chatError,setChatError]=useState('');
 const bottomRef=useRef<HTMLDivElement|null>(null);

 async function refresh(){
  setLoading(true);setError('');
  try{const [p,s]=await Promise.all([getStudentProfile(),getSocialOverview()]);setProfile(p);setSocial(s);}
  catch(e){setError(e instanceof Error?e.message:'Profil ma’lumotlarini yuklash amalga oshmadi.');}
  finally{setLoading(false);}
 }
 useEffect(()=>{void refresh();},[user.id]);
 useEffect(()=>{
  if(view!=='friends'||search.trim().length<2){setResults([]);return;}
  let live=true;setSearching(true);
  const timer=window.setTimeout(()=>{searchSocialStudents(search.trim()).then(data=>{if(live)setResults(data);}).catch(e=>{if(live)setChatError(e instanceof Error?e.message:'Qidiruv amalga oshmadi.');}).finally(()=>{if(live)setSearching(false);});},350);
  return()=>{live=false;window.clearTimeout(timer);};
 },[search,view]);
 useEffect(()=>{if(view!=='chats')return;let live=true;const pull=async()=>{try{const [socialData,teamsData]=await Promise.all([getSocialOverview(),getStudentZakovat()]);if(live){setSocial(socialData);setTeamOverview(teamsData);}}catch(e){if(live)setChatError(e instanceof Error?e.message:'Chat ma’lumotlarini yangilab bo‘lmadi.');}};setTeamLoading(true);void pull().finally(()=>{if(live)setTeamLoading(false);});const timer=window.setInterval(()=>void pull(),30000);return()=>{live=false;window.clearInterval(timer);};},[view,user.id]);
useEffect(()=>{
  if(!activeRoom)return;
  let live=true;
  const pull=()=>getSocialChatMessages(activeRoom).then(data=>{if(live){setMessages(data);setChatError('');}}).catch(e=>{if(live)setChatError(e instanceof Error?e.message:'Xabarlar yuklanmadi.');});
  void pull();const timer=window.setInterval(pull,5000);
  return()=>{live=false;window.clearInterval(timer);};
 },[activeRoom]);
 useEffect(()=>{bottomRef.current?.scrollIntoView({behavior:'smooth',block:'end'});},[messages.length,activeRoom]);
 async function requestFriend(person:SocialPerson){
  setBusy(person.id);setChatError('');
  try{await sendSocialFriendRequest(person.id);await refresh();if(search.trim().length>=2)setResults(await searchSocialStudents(search.trim()));}
  catch(e){setChatError(e instanceof Error?e.message:'Do‘stlik so‘rovini yuborib bo‘lmadi.');}
  finally{setBusy('');}
 }
 async function answerRequest(id:string,decision:'accept'|'decline'){
  setBusy(id);setChatError('');
  try{await respondSocialFriendRequest(id,decision);const next=await getSocialOverview();setSocial(next);}
  catch(e){setChatError(e instanceof Error?e.message:'So‘rovga javob berilmadi.');}
  finally{setBusy('');}
 }
 async function startChat(person:SocialPerson){
  setBusy(person.id);setChatError('');
  try{const result=await openSocialChat(person.id);setActiveRoom(result.roomId);setActivePerson(person);setActiveTeamId('');setChatViewMode('private');setMessages([]);setView('chats');setSocial(await getSocialOverview());}
  catch(e){setChatError(e instanceof Error?e.message:'Chatni ochib bo‘lmadi.');}
  finally{setBusy('');}
 }
 async function openExistingChat(roomId:string,person:SocialPerson|null){
  setActiveRoom(roomId);setActivePerson(person);setActiveTeamId('');setChatViewMode('private');setMessages([]);setChatError('');
  try{setSocial(await getSocialOverview());}catch(e){setChatError(e instanceof Error?e.message:'Chatlar ro‘yxatini yangilab bo‘lmadi.');}
 }
 async function submitMessage(e:FormEvent){
  e.preventDefault();if(!activeRoom||!message.trim()||busy)return;
  const value=message.trim();setBusy('send');setChatError('');
  try{await sendSocialChatMessage(activeRoom,value);setMessage('');setMessages(await getSocialChatMessages(activeRoom));if(social){const next=await getSocialOverview();setSocial(next);}}
  catch(e){setChatError(e instanceof Error?e.message:'Xabar yuborilmadi.');}
  finally{setBusy('');}
 }
 const isOnline=(person:SocialPerson|null|undefined)=>Boolean(person?.lastSeenAt&&Date.now()-new Date(person.lastSeenAt).getTime()<120000);
 async function openTeamChat(team:ZakovatTeam){if(!team.chatRoomId)return;setActiveRoom(team.chatRoomId);setActivePerson(null);setActiveTeamId(team.id);setChatViewMode('team');setMessages([]);setChatError('');}
 const displayName=[profile?.profile.firstName??user.firstName,profile?.profile.lastName??user.lastName].filter(Boolean).join(' ')||'O‘quvchi';
 const initials=displayName.split(' ').slice(0,2).map(x=>x[0]).join('').toUpperCase();
 const fmt=(value:string)=>new Date(value).toLocaleString('uz-UZ',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'});
 const views:[View,string][]=[['overview','Umumiy'],['activity','Faollik'],['friends','Do‘stlar'],['chats','Chatlar']];
 return <section className="sub profile-page profile-stitch">
  <div className="profile-stitch-head">
   <div className="profile-stitch-identity">
    <div className="profile-stitch-avatar">{initials||'O‘'}</div>
    <div><small>SHAXSIY KABINET</small><h1>{displayName}</h1><p>@{profile?.profile.nickname??user.nickname??'foydalanuvchi'} · {profile?.profile.className??'Sinf belgilanmagan'}</p></div>
    <span className="profile-stitch-verified"><ShieldCheck size={17}/></span>
   </div>
   <button type="button" className="profile-logout" onClick={()=>WebApp.close()}><LogOut size={16}/> Ilovadan chiqish</button>
  </div>
  <div className="profile-stitch-tabs" role="tablist" aria-label="Profil bo‘limlari">
   {views.map(([id,label])=><button key={id} type="button" role="tab" aria-selected={view===id} className={view===id?'active':''} onClick={()=>{setView(id);setChatError('');}}>{label}{id==='chats'&&!!social?.chats.reduce((sum,c)=>sum+c.unread,0)&&<i>{social.chats.reduce((sum,c)=>sum+c.unread,0)}</i>}</button>)}
  </div>
  {error&&<div className="profile-error" role="alert">{error}<button onClick={()=>void refresh()}>Qayta urinish</button></div>}
  {chatError&&<div className="profile-error" role="alert">{chatError}<button onClick={()=>setChatError('')}>Yopish</button></div>}
  {loading&&!profile?<div className="profile-loading"><RefreshCw className="admin-spin"/> Profil ma’lumotlari yuklanmoqda…</div>:null}
  {view==='overview'&&profile&&<>
   <article className="profile-level-card">
    <div className="profile-level-top"><span className="profile-level-emblem"><Medal size={24}/></span><div><small>JORIY DARAJA</small><b>{profile.level.name}</b><span>{profile.totalStars.toLocaleString('uz-UZ')} yulduz</span></div><div className="profile-rank-pill"><Trophy size={16}/><b>#{profile.schoolRank}</b><small>maktabda</small></div></div>
    <div className="profile-level-track"><span style={{width:profile.level.progress+'%'}}/></div>
    <div className="profile-level-foot"><span>{profile.level.name}</span><span>{profile.level.nextName?profile.level.starsRemaining+' yulduz qoldi · '+profile.level.nextName:'Eng yuqori daraja'}</span></div>
   </article>
   <div className="profile-level-path"><div className="profile-level-path-heading"><small>DARAJA YO‘LI</small><b>Keyingi marralar</b></div><div className="profile-level-path-items">{profile.levelPath.map((level,index)=><div key={level.name} className={level.unlocked?'unlocked':''}><span>{level.unlocked?<Check size={14}/>:index+1}</span><b>{level.name}</b><small>{level.requiredStars.toLocaleString('uz-UZ')} ★</small></div>)}</div></div>
   <div className="profile-quick-stats">
    <article><span className="gold"><Star size={17}/></span><b>{profile.totalStars.toLocaleString('uz-UZ')}</b><small>Yulduzlar</small></article>
    <article><span><Trophy size={17}/></span><b>#{profile.schoolRank}</b><small>Umumiy o‘rin</small></article>
    <article><span><BookOpen size={17}/></span><b>{profile.tests.completed}</b><small>Yakunlangan test</small></article>
    <article><span><Gamepad2 size={17}/></span><b>{profile.games.completed}</b><small>Yakunlangan o‘yin</small></article><article><span><BookOpen size={17}/></span><b>{profile.booksRead}</b><small>O‘qilgan kitob</small></article>
   </div>
   <div className="profile-follow-stats"><article><b>{profile.followers}</b><small>Kuzatuvchilar</small></article><article><b>{profile.following}</b><small>Kuzatilmoqda</small></article><article><b>{profile.friends}</b><small>Do‘stlar</small></article></div>
   <button type="button" className="profile-stat-expand" onClick={()=>setDetails(!details)}>{details?'Statistikani yopish':'Batafsil statistikani ko‘rish'} <ChevronRight size={17} className={details?'rotate':''}/></button>
   {details&&<div className="profile-detail-card">
    <div><span>O‘quvchilar orasidagi o‘rin</span><b>#{profile.schoolRank} / {profile.totalStudents}</b></div>
    <div><span>Yig‘ilgan yulduzlar</span><b>{profile.totalStars.toLocaleString('uz-UZ')}</b></div>
    <div><span>Daraja</span><b>{profile.level.name}</b></div>
    <div><span>Keyingi darajagacha</span><b>{profile.level.nextName?profile.level.starsRemaining+' yulduz':'Maksimal daraja'}</b></div>
    <div><span>Kuzatuvchilar</span><b>{profile.followers}</b></div>
    <div><span>Kuzatilayotganlar</span><b>{profile.following}</b></div>
    <div><span>Do‘stlar</span><b>{profile.friends}</b></div>
    <div><span>O‘yinlar</span><b>{profile.games.completed} yakunlangan · {profile.games.inProgress.length} jarayonda</b></div>
    <div><span>Testlar</span><b>{profile.tests.completed} yakunlangan · {profile.tests.inProgress.length} jarayonda</b></div><div><span>O‘qilgan kitoblar</span><b>{profile.booksRead} ta</b></div>
   </div>}
   <div className="profile-section-heading"><div><small>DAVOM ETAYOTGAN ISHLAR</small><h2>O‘qishni davom ettiring</h2></div></div>
   <div className="profile-progress-list">
    {profile.tests.inProgress.map(item=><article key={item.id}><span className="profile-progress-icon"><BookOpen size={18}/></span><div><b>{item.title}</b><small>Test · {fmt(item.startedAt)}</small></div><button onClick={()=>onNavigate('tests')}>Davom etish</button></article>)}
    {profile.games.inProgress.map(item=><article key={item.id}><span className="profile-progress-icon"><Gamepad2 size={18}/></span><div><b>{item.title}</b><small>O‘yin · {item.startedAt?fmt(item.startedAt):'Jarayonda'}</small></div><button onClick={()=>onNavigate('games')}>Davom etish</button></article>)}
    {!profile.tests.inProgress.length&&!profile.games.inProgress.length&&<p className="profile-muted-empty">Hozircha davom etayotgan test yoki o‘yin yo‘q.</p>}
   </div>
   <div className="profile-social-shortcuts"><button onClick={()=>setView('friends')}><Users size={18}/><span><b>Do‘stlar</b><small>{profile.friends} nafar</small></span><ChevronRight/></button><button onClick={()=>setView('chats')}><MessageCircle size={18}/><span><b>Chatlar</b><small>{social?.chats.length??0} ta suhbat</small></span><ChevronRight/></button></div>
  </>}
  {view==='activity'&&profile&&<>
   <div className="profile-section-heading"><div><small>SHAXSIY NATIJALAR</small><h2>Faollik tarixi</h2></div><button onClick={()=>void refresh()} aria-label="Yangilash"><RefreshCw size={16}/></button></div>
   <div className="profile-detail-card profile-activity-summary"><div><span>Yakunlangan testlar</span><b>{profile.tests.completed}</b></div><div><span>Yakunlangan o‘yinlar</span><b>{profile.games.completed}</b></div><div><span>O‘qilgan kitoblar</span><b>{profile.booksRead}</b></div><div><span>Jami yulduzlar</span><b>{profile.totalStars}</b></div><div><span>Maktabdagi o‘rin</span><b>#{profile.schoolRank}</b></div></div>
   <div className="profile-section-heading"><div><small>YULDUZLAR</small><h2>Yulduzlar tarixi</h2></div></div>
   <div className="profile-history-list">{profile.starHistory.map(item=><article key={item.id}><span className="profile-history-icon"><Star size={17}/></span><div><b>{item.reason||({test:'Test natijasi',game:'O‘yin natijasi',achievement:'Yutuq',admin_adjustment:'Administrator mukofoti'} as Record<string,string>)[item.activityType]||'Faollik'}</b><small>{item.activityType} · {fmt(item.createdAt)}</small></div><strong className={item.amount>=0?'positive':'negative'}>{item.amount>0?'+':''}{item.amount}</strong></article>)}{!profile.starHistory.length&&<p className="profile-muted-empty">Yulduzlar tarixi hozircha bo‘sh.</p>}</div>
   <div className="profile-section-heading"><div><small>ERISHILGAN NATIJALAR</small><h2>Yutuqlar va sertifikatlar</h2></div></div>
   <div className="profile-achievement-grid">{profile.achievements.map(item=><article key={item.id}><span><Award size={18}/></span><div><b>{item.achievement?.title??'Yutuq'}</b><small>{item.achievement?.description??'Erishilgan yutuq'} · {fmt(item.awardedAt)}</small></div></article>)}{!profile.achievements.length&&<p className="profile-muted-empty">Hozircha yutuqlar berilmagan.</p>}</div>
   <div className="profile-certificate-list">{profile.certificates.map(item=><article key={item.id}><span><ShieldCheck size={18}/></span><div><b>{item.title}</b><small>{item.description??'Maktab sertifikati'} · {fmt(item.issuedAt)}</small></div></article>)}{!profile.certificates.length&&<p className="profile-muted-empty">Sertifikatlar hali mavjud emas.</p>}</div>
  </>}
  {view==='friends'&&social&&<>
   <div className="profile-section-heading"><div><small>MAKTAB JAMOASI</small><h2>Do‘stlar va qidiruv</h2></div><span>{social.friends.length} do‘st</span></div>
   <label className="profile-search"><Search size={18}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Ism, familiya yoki nickname bo‘yicha qidiring"/></label>
   {social.incoming.length>0&&<div className="profile-social-group"><h3>Kelgan so‘rovlar · {social.incoming.length}</h3>{social.incoming.map(req=><article key={req.id}><span className="profile-person-avatar">{(req.user.firstName??'O')[0]}</span><div><b>{[req.user.firstName,req.user.lastName].filter(Boolean).join(' ')||'O‘quvchi'}</b><small>@{req.user.nickname} · {req.user.className??'Sinf ko‘rsatilmagan'}</small></div><button disabled={!!busy} onClick={()=>void answerRequest(req.id,'accept')}><Check size={15}/> Qabul</button><button className="subtle" disabled={!!busy} onClick={()=>void answerRequest(req.id,'decline')}>Rad etish</button></article>)}</div>}
   {search.trim().length>=2&&<div className="profile-social-group"><h3>Qidiruv natijalari</h3>{searching?<p className="profile-muted-empty">Qidirilmoqda…</p>:results.map(person=><article key={person.id}><span className="profile-person-avatar">{(person.firstName??'O')[0]}</span><div><b>{[person.firstName,person.lastName].filter(Boolean).join(' ')||'O‘quvchi'}</b><small>@{person.nickname} · {person.className??'Sinf ko‘rsatilmagan'}</small></div>{person.relationship==='friend'?<button onClick={()=>void startChat(person)}><MessageCircle size={15}/> Xabar</button>:person.relationship==='sent'?<span className="profile-request-status">Yuborilgan</span>:person.relationship==='incoming'?<span className="profile-request-status">So‘rov yuborgan</span>:<button disabled={!!busy} onClick={()=>void requestFriend(person)}><UserPlus size={15}/> Do‘st bo‘lish</button>}</article>)}{!searching&&!results.length&&<p className="profile-muted-empty">Mos o‘quvchi topilmadi.</p>}</div>}
   <div className="profile-social-group"><h3>Mening do‘stlarim</h3>{social.friends.map(person=><article key={person.id}><span className="profile-person-avatar">{(person.firstName??'O')[0]}</span><div><b>{[person.firstName,person.lastName].filter(Boolean).join(' ')||'O‘quvchi'}</b><small>@{person.nickname} · {person.className??'Sinf ko‘rsatilmagan'}</small></div><button onClick={()=>void startChat(person)}><MessageCircle size={15}/> Xabar</button></article>)}{!social.friends.length&&<p className="profile-muted-empty">Hali do‘stlar yo‘q. Qidiruv orqali sinfdoshlaringizni toping.</p>}</div>
   {social.outgoing.length>0&&<div className="profile-social-group"><h3>Yuborilgan so‘rovlar</h3>{social.outgoing.map(req=><article key={req.id}><span className="profile-person-avatar">{(req.user.firstName??'O')[0]}</span><div><b>{[req.user.firstName,req.user.lastName].filter(Boolean).join(' ')}</b><small>@{req.user.nickname}</small></div><span className="profile-request-status">Javob kutilmoqda</span></article>)}</div>}
  </>}
  {view==='chats'&&social&&<>
   {activeRoom?<div className="profile-chat-view">
    <header><button type="button" onClick={()=>{setActiveRoom('');setActivePerson(null);setMessages([]);void refresh();}}><ArrowLeft size={18}/></button><span className="profile-person-avatar">{(activePerson?.firstName??'O')[0]}</span><div><b>{[activePerson?.firstName,activePerson?.lastName].filter(Boolean).join(' ')||'Suhbat'}</b><small>@{activePerson?.nickname??'foydalanuvchi'}</small></div></header>
    <div className="profile-chat-messages">{messages.map(item=><article key={item.id} className={item.sender_id===user.id?'mine':''}><p>{item.body}</p><small>{new Date(item.created_at).toLocaleTimeString('uz-UZ',{hour:'2-digit',minute:'2-digit'})} {item.sender_id===user.id?(item.isRead?'✓✓':'✓'):''}</small></article>)}{!messages.length&&<p className="profile-muted-empty">Suhbatni boshlash uchun xabar yozing.</p>}<div ref={bottomRef}/></div>
    <form className="profile-chat-composer" onSubmit={submitMessage}><input value={message} onChange={e=>setMessage(e.target.value)} maxLength={2000} placeholder="Xabar yozing…" aria-label="Xabar matni"/><button disabled={!message.trim()||busy==='send'}><Send size={18}/></button></form>
   </div>:<div className="profile-chat-list"><div className="profile-section-heading"><div><small>SHAXSIY SUHBATLAR</small><h2>Chatlar markazi</h2></div><button onClick={()=>void refresh()}><RefreshCw size={16}/></button></div>{social.chats.map(chat=><button key={chat.id} type="button" onClick={()=>void openExistingChat(chat.id,chat.user)}><span className="profile-person-avatar">{(chat.user?.firstName??'O')[0]}</span><span><b>{[chat.user?.firstName,chat.user?.lastName].filter(Boolean).join(' ')||'O‘quvchi'}</b><small>{chat.lastMessage?.body??'Suhbatni boshlang'}</small></span><small>{chat.lastMessage?new Date(chat.lastMessage.createdAt).toLocaleTimeString('uz-UZ',{hour:'2-digit',minute:'2-digit'}):''}</small>{chat.unread>0&&<i>{chat.unread}</i>}</button>)}{!social.chats.length&&<p className="profile-muted-empty">Hozircha chatlar yo‘q. Avval do‘st qo‘shing, keyin suhbatni boshlashingiz mumkin.</p>}</div>}
  </>}
  {!loading&&view!=='overview'&&!profile&&<p className="profile-muted-empty">Profil yuklanmadi.</p>}
 </section>;
}
