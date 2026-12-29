import {useEffect,useRef,useState} from 'react';
import StudentPosts from './StudentPosts';
import StudentProfileSettings from './StudentProfileSettings';
import StudentSupport from './StudentSupport';
import ChatMessageList from './ChatMessageList';
import type {FormEvent} from 'react';
import WebApp from '@twa-dev/sdk';
import {Award,BookOpen,Check,ChevronRight,Gamepad2,MessageCircle,RefreshCw,Search,Send,ShieldCheck,Settings,Star,Trophy,UserPlus,Users,LogOut,ArrowLeft,Medal,Pin,WifiOff,ImagePlus,Mic,Square,Paperclip,Ban,X,Smile} from 'lucide-react';
import type {AppUser,StudentProfileSummary,SocialOverview,SocialPerson,ChatMessage,ZakovatOverview,ZakovatTeam,StudentPost,StudentGroupChat} from './lib/api';
import {getStudentProfile,getSocialOverview,getOnlineSchoolStudents,getStudentPosts,getStudentGroups,createStudentGroup,addStudentGroupMembers,searchSocialStudents,sendSocialFriendRequest,respondSocialFriendRequest,getSocialFollows,toggleSocialFollow,openSocialChat,getSocialChatMessages,sendSocialChatMessage,sendSocialChatMedia,getStudentZakovat,editSocialChatMessage,deleteSocialChatMessage,forwardSocialChatMessage,reportSocialChatMessage,blockSocialStudent} from './lib/api';

type View='overview'|'activity'|'friends'|'chats'|'posts'|'support'|'settings';
export default function StudentProfile({user,onNavigate,initialChatPerson,onChatOpened,initialView,onInitialViewHandled}:{user:AppUser;onNavigate:(tab:'tests'|'games'|'zakovat'|'ranking')=>void;initialChatPerson?:SocialPerson|null;onChatOpened?:()=>void;initialView?:'chats'|'overview';onInitialViewHandled?:()=>void}){
 const [view,setView]=useState<View>('overview');
 const [profile,setProfile]=useState<StudentProfileSummary|null>(null);
 const [social,setSocial]=useState<SocialOverview|null>(null);
 const [studentPosts,setStudentPosts]=useState<StudentPost[]>([]);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState('');
 const [details,setDetails]=useState(false);
 const [search,setSearch]=useState('');
 const [results,setResults]=useState<SocialPerson[]>([]);
 const [followTab,setFollowTab]=useState<'friends'|'followers'|'following'>('friends');
 const [followPeople,setFollowPeople]=useState<SocialPerson[]>([]);
 const [followLoading,setFollowLoading]=useState(false);
 const [searching,setSearching]=useState(false);
 const [busy,setBusy]=useState('');
 const [activeRoom,setActiveRoom]=useState('');
 const [activePerson,setActivePerson]=useState<SocialPerson|null>(null);
 const [chatViewMode,setChatViewMode]=useState<'list'|'private'|'team'|'states'>('list');
 const [chatSearch,setChatSearch]=useState('');
 const [chatFilter,setChatFilter]=useState<'all'|'private'|'team'|'unread'>('all');
 const [teamOverview,setTeamOverview]=useState<ZakovatOverview|null>(null);
 const [groupChats,setGroupChats]=useState<StudentGroupChat[]>([]);
 const [onlineStudents,setOnlineStudents]=useState<SocialPerson[]>([]);
 const [onlineClasses,setOnlineClasses]=useState<{id:string;name:string}[]>([]);
 const [onlineClassId,setOnlineClassId]=useState('');
 const [activeGroupId,setActiveGroupId]=useState('');
 const [groupName,setGroupName]=useState('');
 const [groupMemberIds,setGroupMemberIds]=useState<string[]>([]);
 const [groupCreating,setGroupCreating]=useState(false);
 const [groupAddOpen,setGroupAddOpen]=useState(false);
 const [groupAddIds,setGroupAddIds]=useState<string[]>([]);
 const [groupAddBusy,setGroupAddBusy]=useState(false);
 const [chatNotice,setChatNotice]=useState('');
 const [activeTeamId,setActiveTeamId]=useState('');
 const [teamLoading,setTeamLoading]=useState(false);
 const [mediaBusy,setMediaBusy]=useState(false);
 const [recording,setRecording]=useState(false);
 const mediaInputRef=useRef<HTMLInputElement|null>(null);
 const recorderRef=useRef<MediaRecorder|null>(null);
 const streamRef=useRef<MediaStream|null>(null);
 const voiceChunksRef=useRef<BlobPart[]>([]);
 const [messages,setMessages]=useState<ChatMessage[]>([]);
 const [message,setMessage]=useState('');
 const [chatError,setChatError]=useState('');
 const [replyTarget,setReplyTarget]=useState<ChatMessage|null>(null);
 const [forwardMessageId,setForwardMessageId]=useState('');
 const [emojiOpen,setEmojiOpen]=useState(false);
 const [networkOnline,setNetworkOnline]=useState(true);
 const bottomRef=useRef<HTMLDivElement|null>(null);
 const initialChatHandledRef=useRef('');

 async function refresh(){
  if(!profile)setLoading(true);
  setError('');
  try{
   const p=await getStudentProfile();
   setProfile(p);
   setLoading(false);
   getStudentPosts().then(setStudentPosts).catch(e=>setError(e instanceof Error?e.message:'Postlar ro‘yxatini yuklash amalga oshmadi.'));
  }catch(e){setError(e instanceof Error?e.message:'Profil ma’lumotlarini yuklash amalga oshmadi.');}
  finally{setLoading(false);}
 }
 useEffect(()=>{void refresh();},[user.id]);
 useEffect(()=>{if(view!=='friends'||social)return;let live=true;getSocialOverview().then(data=>{if(live)setSocial(data);}).catch(e=>{if(live)setChatError(e instanceof Error?e.message:'Do‘stlar ma’lumotlarini yuklash amalga oshmadi.');});return()=>{live=false;};},[view,user.id,social]);
 useEffect(()=>{const online=()=>setNetworkOnline(true),offline=()=>setNetworkOnline(false);setNetworkOnline(navigator.onLine);window.addEventListener('online',online);window.addEventListener('offline',offline);return()=>{window.removeEventListener('online',online);window.removeEventListener('offline',offline);};},[]);
 useEffect(()=>{
  if(view!=='friends'||search.trim().length<2){setResults([]);return;}
  let live=true;setSearching(true);
  const timer=window.setTimeout(()=>{searchSocialStudents(search.trim()).then(data=>{if(live)setResults(data);}).catch(e=>{if(live)setChatError(e instanceof Error?e.message:'Qidiruv amalga oshmadi.');}).finally(()=>{if(live)setSearching(false);});},350);
  return()=>{live=false;window.clearTimeout(timer);};
 },[search,view]);
 useEffect(()=>{if(view!=='chats')return;let live=true;const pull=async()=>{try{const [socialData,teamsData,groupsData,onlineData]=await Promise.all([getSocialOverview(),getStudentZakovat(),getStudentGroups(),getOnlineSchoolStudents()]);if(live){setSocial(socialData);setTeamOverview(teamsData);setGroupChats(groupsData);setOnlineStudents(onlineData.students);setOnlineClasses(onlineData.classes);}}catch(e){if(live)setChatError(e instanceof Error?e.message:'Chat ma’lumotlarini yangilab bo‘lmadi.');}};setTeamLoading(true);void pull().finally(()=>{if(live)setTeamLoading(false);});const timer=window.setInterval(()=>void pull(),30000);return()=>{live=false;window.clearInterval(timer);};},[view,user.id]);
useEffect(()=>{
  if(!activeRoom)return;
  let live=true;
  const pull=()=>getSocialChatMessages(activeRoom).then(data=>{if(live){setMessages(data);setChatError('');}}).catch(e=>{if(live)setChatError(e instanceof Error?e.message:'Xabarlar yuklanmadi.');});
  void pull();const timer=window.setInterval(pull,15000);
  return()=>{live=false;window.clearInterval(timer);};
 },[activeRoom]);
 useEffect(()=>{bottomRef.current?.scrollIntoView({behavior:'smooth',block:'end'});},[messages.length,activeRoom]);
 async function loadFollows(direction:'followers'|'following'){
  setView('friends');setFollowTab(direction);setFollowLoading(true);setChatError('');
  try{setFollowPeople(await getSocialFollows(direction));}
  catch(e){setChatError(e instanceof Error?e.message:'Kuzatuvchilar ro‘yxatini yuklash amalga oshmadi.');}
  finally{setFollowLoading(false);}
 }
 async function toggleFollow(person:SocialPerson){
  setBusy('follow-'+person.id);setChatError('');
  try{const result=await toggleSocialFollow(person.id);setResults(items=>items.map(item=>item.id===person.id?{...item,isFollowing:result.following}:item));setFollowPeople(items=>result.following?items.map(item=>item.id===person.id?{...item,isFollowing:true}:item):followTab==='following'?items.filter(item=>item.id!==person.id):items.map(item=>item.id===person.id?{...item,isFollowing:false}:item));await refresh();}
  catch(e){setChatError(e instanceof Error?e.message:'Kuzatish holatini o‘zgartirib bo‘lmadi.');}
  finally{setBusy('');}
 }
 async function requestFriend(person:SocialPerson){
  setBusy(person.id);setChatError('');
  try{await sendSocialFriendRequest(person.id);await refresh();await startChat(person);if(search.trim().length>=2)setResults(await searchSocialStudents(search.trim()));}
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
  try{const result=await openSocialChat(person.id);setActiveRoom(result.roomId);setActivePerson(person);setActiveTeamId('');setActiveGroupId('');setChatViewMode('private');setMessages([]);setView('chats');setSocial(await getSocialOverview());}
  catch(e){setChatError(e instanceof Error?e.message:'Chatni ochib bo‘lmadi.');}
  finally{setBusy('');}
 }
 useEffect(()=>{if(!initialView)return;setView(initialView);onInitialViewHandled?.();},[initialView]);
 useEffect(()=>{if(!initialChatPerson){initialChatHandledRef.current='';return;}if(initialChatHandledRef.current===initialChatPerson.id)return;initialChatHandledRef.current=initialChatPerson.id;void startChat(initialChatPerson).finally(()=>onChatOpened?.());},[initialChatPerson?.id]);
 async function openExistingChat(roomId:string,person:SocialPerson|null){
  setActiveRoom(roomId);setActivePerson(person);setActiveTeamId('');setActiveGroupId('');setChatViewMode('private');setMessages([]);setReplyTarget(null);setForwardMessageId('');setChatError('');
  try{setSocial(await getSocialOverview());}catch(e){setChatError(e instanceof Error?e.message:'Chatlar ro‘yxatini yangilab bo‘lmadi.');}
 }
 async function sendMediaFile(file:File,messageType:'image'|'voice'|'file'){
  if(!activeRoom||mediaBusy)return;
  const allowed=messageType==='image'?['image/jpeg','image/png','image/webp']:messageType==='voice'?['audio/webm','audio/ogg','audio/mpeg']:['application/pdf','text/plain','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/msword'];
  const maxBytes=3*1024*1024;
  if(!allowed.includes(file.type)||file.size>maxBytes){setChatError(messageType==='image'?'Rasm JPEG, PNG yoki WebP bo‘lishi va 3 MB dan oshmasligi kerak.':messageType==='voice'?'Ovozli xabar WebM, OGG yoki MP3 bo‘lishi va 3 MB dan oshmasligi kerak.':'PDF, DOC, DOCX yoki TXT fayl 3 MB dan oshmasligi kerak.');return;}
  setMediaBusy(true);setChatError('');
  try{
   const bytes=new Uint8Array(await file.arrayBuffer());let binary='';
   for(let offset=0;offset<bytes.length;offset+=0x8000)binary+=String.fromCharCode(...bytes.subarray(offset,Math.min(offset+0x8000,bytes.length)));
   await sendSocialChatMedia(activeRoom,btoa(binary),file.name,file.type,messageType);
   setMessages(await getSocialChatMessages(activeRoom));
  }catch(e){setChatError(e instanceof Error?e.message:'Media xabar yuborilmadi.');}
  finally{setMediaBusy(false);}
 }
 async function toggleVoiceRecording(){
  if(recording){recorderRef.current?.stop();setRecording(false);return;}
  if(!navigator.mediaDevices?.getUserMedia||typeof MediaRecorder==='undefined'){setChatError('Bu qurilmada ovoz yozish qo‘llab-quvvatlanmaydi.');return;}
  try{
   const stream=await navigator.mediaDevices.getUserMedia({audio:true});streamRef.current=stream;
   const mimeType=MediaRecorder.isTypeSupported('audio/webm')?'audio/webm':MediaRecorder.isTypeSupported('audio/ogg')?'audio/ogg':'';
   const recorder=mimeType?new MediaRecorder(stream,{mimeType}):new MediaRecorder(stream);
   recorderRef.current=recorder;voiceChunksRef.current=[];
   recorder.ondataavailable=event=>{if(event.data.size>0)voiceChunksRef.current.push(event.data);};
   recorder.onstop=()=>{stream.getTracks().forEach(track=>track.stop());streamRef.current=null;const normalizedType=(recorder.mimeType||'audio/webm').split(';')[0];const blob=new Blob(voiceChunksRef.current,{type:normalizedType});const extension=blob.type.includes('ogg')?'ogg':'webm';void sendMediaFile(new File([blob],'voice-message.'+extension,{type:blob.type}),'voice');};
   recorder.start();setRecording(true);setChatError('');
  }catch(e){streamRef.current?.getTracks().forEach(track=>track.stop());streamRef.current=null;setRecording(false);setChatError(e instanceof Error?e.message:'Mikrofonga ruxsat berilmadi.');}
 }
 async function submitMessage(e:FormEvent){
  e.preventDefault();if(!activeRoom||!message.trim()||busy)return;
  const value=message.trim();setBusy('send');setChatError('');
  try{await sendSocialChatMessage(activeRoom,value,replyTarget?.id);setMessage('');setReplyTarget(null);setMessages(await getSocialChatMessages(activeRoom));if(social){const next=await getSocialOverview();setSocial(next);}if(activeGroupId)setGroupChats(await getStudentGroups());}
  catch(e){setChatError(e instanceof Error?e.message:'Xabar yuborilmadi.');}
  finally{setBusy('');}
 }
 async function editMessage(item:ChatMessage){const value=window.prompt('Xabarni tahrirlash',item.body??'');if(value===null||!value.trim())return;try{await editSocialChatMessage(item.id,value.trim());setMessages(await getSocialChatMessages(activeRoom));}catch(e){setChatError(e instanceof Error?e.message:'Xabar tahrirlanmadi.');}}
 async function removeMessage(item:ChatMessage){if(!window.confirm('Xabarni o‘chirishni tasdiqlaysizmi?'))return;try{await deleteSocialChatMessage(item.id);setMessages(await getSocialChatMessages(activeRoom));}catch(e){setChatError(e instanceof Error?e.message:'Xabar o‘chirilmadi.');}}
 async function reportMessage(item:ChatMessage){const reason=window.prompt('Shikoyat sababini yozing','Nojo‘ya yoki haqoratli xabar');if(!reason?.trim())return;try{await reportSocialChatMessage(item.id,reason.trim());setChatError('Shikoyat administratorga yuborildi.');}catch(e){setChatError(e instanceof Error?e.message:'Shikoyat yuborilmadi.');}}
 async function forwardMessage(targetRoomId:string){if(!forwardMessageId||!activeRoom)return;try{await forwardSocialChatMessage(activeRoom,targetRoomId,forwardMessageId);setForwardMessageId('');setChatError('Xabar tanlangan chatga yo‘naltirildi.');}catch(e){setChatError(e instanceof Error?e.message:'Xabar yo‘naltirilmadi.');}}
 async function forwardToFriend(person:SocialPerson){if(!forwardMessageId||!activeRoom)return;try{const room=await openSocialChat(person.id);await forwardSocialChatMessage(activeRoom,room.roomId,forwardMessageId);setForwardMessageId('');setChatError('Xabar do‘stingizga yo‘naltirildi.');}catch(e){setChatError(e instanceof Error?e.message:'Xabar yo‘naltirilmadi.');}}
 async function blockActivePerson(){if(!activePerson||!window.confirm('Ushbu foydalanuvchini bloklaysizmi? U sizga xabar yubora olmaydi.'))return;try{await blockSocialStudent(activePerson.id);setActiveRoom('');setActivePerson(null);setMessages([]);setChatError('Foydalanuvchi bloklandi.');await refresh();}catch(e){setChatError(e instanceof Error?e.message:'Foydalanuvchi bloklanmadi.');}}
 const messageActions={onReply:(item:ChatMessage)=>setReplyTarget(item),onForward:(item:ChatMessage)=>setForwardMessageId(item.id),onReport:(item:ChatMessage)=>void reportMessage(item),onEdit:(item:ChatMessage)=>void editMessage(item),onDelete:(item:ChatMessage)=>void removeMessage(item)};
 const isOnline=(person:SocialPerson|null|undefined)=>Boolean(person?.lastSeenAt&&Date.now()-new Date(person.lastSeenAt).getTime()<120000);
 async function openTeamChat(team:ZakovatTeam){if(!team.chatRoomId)return;setActiveRoom(team.chatRoomId);setActivePerson(null);setActiveTeamId(team.id);setActiveGroupId('');setChatViewMode('team');setMessages([]);setReplyTarget(null);setForwardMessageId('');setChatError('');}
 async function openStudentGroupChat(group:StudentGroupChat){setActiveRoom(group.id);setActivePerson(null);setActiveTeamId('');setActiveGroupId(group.id);setChatViewMode('team');setMessages([]);setReplyTarget(null);setForwardMessageId('');setChatError('');}
 async function createGroupChat(){if(groupCreating||!groupName.trim()||groupMemberIds.length===0)return;setGroupCreating(true);setChatError('');try{const result=await createStudentGroup(groupName.trim(),groupMemberIds);const groups=await getStudentGroups();setGroupChats(groups);const created=groups.find(group=>group.id===result.roomId);setGroupName('');setGroupMemberIds([]);if(created)await openStudentGroupChat(created);else{setActiveRoom(result.roomId);setActiveGroupId(result.roomId);setChatViewMode('team');setMessages([]);}}catch(e){setChatError(e instanceof Error?e.message:'Guruh yaratilmadi.');}finally{setGroupCreating(false);}}
 async function addMembersToGroup(){const group=groupChats.find(item=>item.id===activeGroupId);const ids=groupAddIds.filter(id=>!group?.members.some(member=>member.id===id));if(!activeGroupId||!ids.length||groupAddBusy)return;setGroupAddBusy(true);setChatError('');setChatNotice('');try{await addStudentGroupMembers(activeGroupId,ids);setGroupChats(await getStudentGroups());setGroupAddIds([]);setGroupAddOpen(false);setChatNotice(ids.length+' nafar o‘quvchi guruhga qo‘shildi.');}catch(e){setChatError(e instanceof Error?e.message:'Guruhga o‘quvchi qo‘shilmadi.');}finally{setGroupAddBusy(false);}}

 const displayName=[profile?.profile.firstName??user.firstName,profile?.profile.lastName??user.lastName].filter(Boolean).join(' ')||'O‘quvchi';
 const initials=displayName.split(' ').slice(0,2).map(x=>x[0]).join('').toUpperCase();
 const fmt=(value:string)=>new Date(value).toLocaleString('uz-UZ',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'});
 const views:[View,string][]=[['overview','Umumiy'],['activity','Faollik'],['friends','Do‘stlar'],['chats','Chatlar']];
 const fullScreenChat=view==='support'||(view==='chats'&&!!activeRoom&&(chatViewMode==='private'||chatViewMode==='team'));
 return <section className={'sub profile-page profile-stitch profile-theme-'+(profile?.profile.profileTheme??'emerald')+(fullScreenChat?' profile-chat-fullscreen':'')}>
  {!fullScreenChat&&<div className="profile-stitch-head">
   <div className="profile-stitch-identity">
    <div className="profile-stitch-avatar">{profile?.profile.avatarUrl?<img src={profile.profile.avatarUrl} alt="Profil rasmi"/>:initials||'O‘'}</div>
    <div><small>SHAXSIY KABINET</small><h1>{displayName}</h1><p>@{profile?.profile.nickname??user.nickname??'foydalanuvchi'} · {profile?.profile.className??'Sinf belgilanmagan'}</p></div>
    <span className="profile-stitch-verified"><ShieldCheck size={17}/></span>
   </div>
   <div className="profile-head-actions"><button type="button" className="profile-edit-button" onClick={()=>setView('settings')} aria-label="Profil sozlamalari" title="Profil sozlamalari"><Settings size={19}/></button><button type="button" className="profile-logout" onClick={()=>WebApp.close()}><LogOut size={16}/> Ilovani yopish</button></div>
  </div>}
  {!fullScreenChat&&<div className="profile-stitch-tabs" role="tablist" aria-label="Profil bo‘limlari">
   {views.map(([id,label])=><button key={id} type="button" role="tab" aria-selected={view===id} className={view===id?'active':''} onClick={()=>{setView(id);setChatError('');}}>{label}{id==='chats'&&!!((social?.chats.reduce((sum,c)=>sum+c.unread,0)??0)+groupChats.reduce((sum,c)=>sum+c.unread,0))&&<i>{(social?.chats.reduce((sum,c)=>sum+c.unread,0)??0)+groupChats.reduce((sum,c)=>sum+c.unread,0)}</i>}</button>)}
  </div>}
  {!fullScreenChat&&error&&<div className="profile-error" role="alert">{error}<button onClick={()=>void refresh()}>Qayta urinish</button></div>}
  {chatError&&<div className="profile-error" role="alert">{chatError}<button onClick={()=>setChatError('')}>Yopish</button></div>}
  {!fullScreenChat&&loading&&!profile?<div className="profile-loading"><RefreshCw className="admin-spin"/> Profil ma’lumotlari yuklanmoqda…</div>:null}
  {view==='settings'&&profile&&<StudentProfileSettings profile={profile} onBack={()=>setView('overview')} onSaved={async()=>{await refresh();setView('overview');}}/>}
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
   <div className="profile-follow-stats"><button type="button" onClick={()=>void loadFollows('followers')}><b>{profile.followers}</b><small>Kuzatuvchilar</small></button><button type="button" onClick={()=>void loadFollows('following')}><b>{profile.following}</b><small>Kuzatilmoqda</small></button><button type="button" onClick={()=>{setFollowTab('friends');setView('friends');}}><b>{profile.friends}</b><small>Do‘stlar</small></button></div>
   {profile.profile.bio&&<p className="profile-bio-text">{profile.profile.bio}</p>}
   {profile.profile.selectedBadges.length>0&&<div className="profile-selected-badges">{profile.profile.selectedBadges.map(id=>{const item=profile.achievements.find(x=>x.id===id);return item?.achievement?<span key={id}>{item.achievement.title}</span>:null;})}</div>}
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
   <div className="profile-social-shortcuts"><button onClick={()=>setView('friends')}><Users size={18}/><span><b>Do‘stlar</b><small>{profile.friends} nafar</small></span><ChevronRight/></button><button onClick={()=>setView('chats')}><MessageCircle size={18}/><span><b>Chatlar</b><small>{social?.chats.length??0} ta suhbat</small></span><ChevronRight/></button></div><div className="profile-social-shortcuts"><button onClick={()=>setView('posts')}><ImagePlus size={18}/><span><b>Ijodiy postlarim</b><small>Rasm va yangilik ulashing</small></span><ChevronRight/></button><button onClick={()=>setView('support')}><ShieldCheck size={18}/><span><b>Administratorga yozish</b><small>Maxfiy murojaat</small></span><ChevronRight/></button></div><div className="profile-creative-section"><div className="profile-section-heading"><div><small>SHAXSIY IJOD</small><h2>Ijodiy ishlarim</h2></div><button type="button" aria-label="Yangi post yaratish" title="Yangi post yaratish" onClick={()=>setView('posts')}><ImagePlus size={17}/></button></div><div className="profile-creative-grid">{studentPosts.filter(post=>post.author_id===user.id).slice(0,4).map(post=><button type="button" key={post.id} onClick={()=>setView('posts')}>{post.imageUrl?<img src={post.imageUrl} alt="Mening ijodiy postim"/>:<span>Rasm</span>}<small>{post.caption||'Ijodiy post'}</small></button>)}{!studentPosts.some(post=>post.author_id===user.id)&&<div className="profile-creative-empty"><ImagePlus size={22}/><b>Hali post joylamagansiz</b><small>Surat yoki ijodiy ishingizni boshqalar bilan ulashing.</small><button type="button" aria-label="Birinchi postni joylash" title="Birinchi postni joylash" onClick={()=>setView('posts')}><ImagePlus size={16}/></button></div>}</div></div>
  </>}
  {view==='friends'&&!social&&<div className="profile-loading"><RefreshCw className="admin-spin"/> Do‘stlar ma’lumotlari yuklanmoqda…</div>}
  {view==='posts'&&<StudentPosts userId={user.id} onBack={()=>{setView('overview');void refresh();}}/>}
  {view==='support'&&<StudentSupport onBack={()=>setView('overview')}/>}
  {view==='activity'&&profile&&<>
   <div className="profile-section-heading"><div><small>SHAXSIY NATIJALAR</small><h2>Faollik tarixi</h2></div><button onClick={()=>void refresh()} aria-label="Yangilash"><RefreshCw size={16}/></button></div>
   <div className="profile-detail-card profile-activity-summary"><div><span>Yakunlangan testlar</span><b>{profile.tests.completed}</b></div><div><span>Yakunlangan o‘yinlar</span><b>{profile.games.completed}</b></div><div><span>O‘qilgan kitoblar</span><b>{profile.booksRead}</b></div><div><span>Jami yulduzlar</span><b>{profile.totalStars}</b></div><div><span>Maktabdagi o‘rin</span><b>#{profile.schoolRank}</b></div></div>
   <div className="profile-score-panels">
    <section className="profile-score-panel">
     <header><div><small>TEST NATIJALARI</small><h3>So‘nggi testlar</h3></div><b>{profile.tests.completed} ta</b></header>
     {profile.tests.recent.length?<div className="profile-history-list">{profile.tests.recent.map(item=><article key={item.id}><span className="profile-history-icon"><BookOpen size={17}/></span><div><b>{item.title}</b><small>{item.correctCount}/{item.totalQuestions} ta to‘g‘ri javob · {fmt(item.finishedAt)}</small></div><strong>{item.score}%</strong></article>)}</div>:<p className="profile-muted-empty">Hozircha yakunlangan test natijasi yo‘q.</p>}
    </section>
    <section className="profile-score-panel">
     <header><div><small>O‘YIN NATIJALARI</small><h3>So‘nggi o‘yinlar</h3></div><b>{profile.games.completed} ta</b></header>
     {profile.games.recent.length?<div className="profile-history-list">{profile.games.recent.map(item=><article key={item.id}><span className="profile-history-icon"><Gamepad2 size={17}/></span><div><b>{item.title}</b><small>{fmt(item.finishedAt)}</small></div><strong>{item.score}%</strong></article>)}</div>:<p className="profile-muted-empty">Hozircha yakunlangan o‘yin natijasi yo‘q.</p>}
    </section>
   </div>
   <div className="profile-section-heading"><div><small>YULDUZLAR</small><h2>Yulduzlar tarixi</h2></div></div>
   <div className="profile-history-list">{profile.starHistory.map(item=><article key={item.id}><span className="profile-history-icon"><Star size={17}/></span><div><b>{item.reason||({test:'Test natijasi',game:'O‘yin natijasi',achievement:'Yutuq',admin_adjustment:'Administrator mukofoti'} as Record<string,string>)[item.activityType]||'Faollik'}</b><small>{item.activityType} · {fmt(item.createdAt)}</small></div><strong className={item.amount>=0?'positive':'negative'}>{item.amount>0?'+':''}{item.amount}</strong></article>)}{!profile.starHistory.length&&<p className="profile-muted-empty">Yulduzlar tarixi hozircha bo‘sh.</p>}</div>
   <div className="profile-section-heading"><div><small>ERISHILGAN NATIJALAR</small><h2>Yutuqlar va sertifikatlar</h2></div></div>
   <div className="profile-achievement-grid">{profile.achievements.map(item=><article key={item.id}><span><Award size={18}/></span><div><b>{item.achievement?.title??'Yutuq'}</b><small>{item.achievement?.description??'Erishilgan yutuq'} · {fmt(item.awardedAt)}</small></div></article>)}{!profile.achievements.length&&<p className="profile-muted-empty">Hozircha yutuqlar berilmagan.</p>}</div>
   <div className="profile-certificate-list">{profile.certificates.map(item=><article key={item.id}><span><ShieldCheck size={18}/></span><div><b>{item.title}</b><small>{item.description??'Maktab sertifikati'} · {fmt(item.issuedAt)}</small></div></article>)}{!profile.certificates.length&&<p className="profile-muted-empty">Sertifikatlar hali mavjud emas.</p>}</div>
  </>}
  {view==='friends'&&social&&<>
   <div className="profile-section-heading"><div><small>MAKTAB JAMOASI</small><h2>Do‘stlar va qidiruv</h2></div><span>{social.friends.length} do‘st</span></div>
   <div className="profile-follow-tabs"><button type="button" className={followTab==='friends'?'active':''} onClick={()=>setFollowTab('friends')}>Do‘stlar</button><button type="button" className={followTab==='followers'?'active':''} onClick={()=>void loadFollows('followers')}>Kuzatuvchilar</button><button type="button" className={followTab==='following'?'active':''} onClick={()=>void loadFollows('following')}>Kuzatilmoqda</button></div>
   {followTab!=='friends'&&<div className="profile-social-group"><h3>{followTab==='followers'?'Kuzatuvchilar':'Kuzatilayotganlar'} · {followPeople.length}</h3>{followLoading?<p className="profile-muted-empty">Yuklanmoqda…</p>:followPeople.map(person=><article key={person.id}><span className="profile-person-avatar profile-presence-avatar">{(person.firstName??'O')[0]}{isOnline(person)&&<i/>}</span><div><b>{[person.firstName,person.lastName].filter(Boolean).join(' ')||'O‘quvchi'}</b><small>@{person.nickname} · {person.className??'Sinf ko‘rsatilmagan'}</small></div><button className={person.isFollowing?'subtle':'profile-follow-action'} disabled={!!busy} onClick={()=>void toggleFollow(person)}>{person.isFollowing?'Kuzatilmoqda':'Kuzatish'}</button></article>)}{!followLoading&&!followPeople.length&&<p className="profile-muted-empty">Ro‘yxat hozircha bo‘sh.</p>}</div>}
   {followTab==='friends'&&<>
   <label className="profile-search"><Search size={18}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Ism, familiya yoki nickname bo‘yicha qidiring"/></label>
   {social.incoming.length>0&&<div className="profile-social-group"><h3>Kelgan so‘rovlar · {social.incoming.length}</h3>{social.incoming.map(req=><article key={req.id}><span className="profile-person-avatar profile-presence-avatar">{(req.user.firstName??'O')[0]}{isOnline(req.user)&&<i/>}</span><div><b>{[req.user.firstName,req.user.lastName].filter(Boolean).join(' ')||'O‘quvchi'}</b><small>@{req.user.nickname} · {req.user.className??'Sinf ko‘rsatilmagan'}</small></div><button disabled={!!busy} onClick={()=>void answerRequest(req.id,'accept')}><Check size={15}/> Qabul</button><button className="subtle" disabled={!!busy} onClick={()=>void answerRequest(req.id,'decline')}>Rad etish</button></article>)}</div>}
   {search.trim().length>=2&&<div className="profile-social-group"><h3>Qidiruv natijalari</h3>{searching?<p className="profile-muted-empty">Qidirilmoqda…</p>:results.map(person=><article key={person.id}><span className="profile-person-avatar profile-presence-avatar">{(person.firstName??'O')[0]}{isOnline(person)&&<i/>}</span><div><b>{[person.firstName,person.lastName].filter(Boolean).join(' ')||'O‘quvchi'}</b><small>@{person.nickname} · {person.className??'Sinf ko‘rsatilmagan'}</small></div>{person.relationship==='friend'?<button onClick={()=>void startChat(person)}><MessageCircle size={15}/> Xabar</button>:person.relationship==='sent'?<span className="profile-request-status">Yuborilgan</span>:person.relationship==='incoming'?<span className="profile-request-status">So‘rov yuborgan</span>:<button disabled={!!busy} onClick={()=>void requestFriend(person)}><UserPlus size={15}/> Do‘st qo‘shish</button>}<button type="button" className={person.isFollowing?'subtle':'profile-follow-action'} disabled={!!busy} onClick={()=>void toggleFollow(person)}>{person.isFollowing?'Kuzatilmoqda':'Kuzatish'}</button></article>)}{!searching&&!results.length&&<p className="profile-muted-empty">Mos o‘quvchi topilmadi.</p>}</div>}
   <div className="profile-social-group"><h3>Mening do‘stlarim</h3>{social.friends.map(person=><article key={person.id}><span className="profile-person-avatar profile-presence-avatar">{(person.firstName??'O')[0]}{isOnline(person)&&<i/>}</span><div><b>{[person.firstName,person.lastName].filter(Boolean).join(' ')||'O‘quvchi'}</b><small>@{person.nickname} · {person.className??'Sinf ko‘rsatilmagan'}</small></div><button onClick={()=>void startChat(person)}><MessageCircle size={15}/> Xabar</button></article>)}{!social.friends.length&&<p className="profile-muted-empty">Hali do‘stlar yo‘q. Qidiruv orqali sinfdoshlaringizni toping.</p>}</div>
   {social.outgoing.length>0&&<div className="profile-social-group"><h3>Yuborilgan so‘rovlar</h3>{social.outgoing.map(req=><article key={req.id}><span className="profile-person-avatar profile-presence-avatar">{(req.user.firstName??'O')[0]}{isOnline(req.user)&&<i/>}</span><div><b>{[req.user.firstName,req.user.lastName].filter(Boolean).join(' ')}</b><small>@{req.user.nickname}</small></div><span className="profile-request-status">Javob kutilmoqda</span></article>)}</div>}
   </>}
  </>}
  {view==='chats'&&social&&<>
   <section className="chat-stitch">
    <header className="chat-stitch-context"><button type="button" onClick={()=>setView('friends')}><ArrowLeft size={16}/> Do‘stlar</button><h2>Chatlar markazi</h2><button type="button" aria-label="Chatlarni yangilash" onClick={()=>{void refresh();}}><RefreshCw size={16}/></button></header>
    <nav className="chat-stitch-modes" aria-label="Chat ko‘rinishlari">
     {([['list','Ro‘yxat'],['private','Shaxsiy'],['team','Jamoa'],['states','Holatlar']] as const).map(([mode,label])=><button type="button" key={mode} className={chatViewMode===mode?'active':''} onClick={()=>setChatViewMode(mode)}>{label}</button>)}
    </nav>
    {chatViewMode==='list'&&<>
     <section className="chat-school-online">
      <header><div><b>Butun maktab online</b><small>{onlineStudents.length} nafar o‘quvchi hozir faol</small></div><select aria-label="Online o‘quvchilar sinfi" value={onlineClassId} onChange={e=>setOnlineClassId(e.target.value)}><option value="">Barcha sinflar</option>{onlineClasses.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></header>
      <div className="chat-school-online-list">{onlineStudents.filter(person=>!onlineClassId||person.classId===onlineClassId).map(person=><button type="button" key={person.id} onClick={()=>void startChat(person)} disabled={busy===person.id}><span className="chat-school-online-avatar">{(person.firstName??'O')[0]}<i/></span><span><b>{[person.firstName,person.lastName].filter(Boolean).join(' ')||'O‘quvchi'}</b><small>{person.className??'Sinf ko‘rsatilmagan'} · @{person.nickname??'nickname yo‘q'}</small></span><MessageCircle size={16}/></button>)}{!onlineStudents.filter(person=>!onlineClassId||person.classId===onlineClassId).length&&<p>{onlineStudents.length?'Tanlangan sinfda hozir online o‘quvchi yo‘q.':'Hozircha online o‘quvchi topilmadi.'}</p>}</div>
     </section>
     <label className="chat-stitch-search"><Search size={17}/><input value={chatSearch} onChange={e=>setChatSearch(e.target.value)} placeholder="Chatlardan qidirish…"/></label>
     <div className="chat-stitch-filters">
      <button className={chatFilter==='all'?'active':''} onClick={()=>setChatFilter('all')}>Barchasi ({social.chats.length+(teamOverview?.teams.filter(t=>t.status==='approved'&&t.chatRoomId).length??0)+groupChats.length})</button>
      <button className={chatFilter==='private'?'active':''} onClick={()=>setChatFilter('private')}>Shaxsiy</button>
      <button className={chatFilter==='team'?'active':''} onClick={()=>setChatFilter('team')}>Jamoa</button>
      <button className={chatFilter==='unread'?'active gold':''} onClick={()=>setChatFilter('unread')}>O‘qilmagan ({social.chats.reduce((sum,item)=>sum+item.unread,0)+groupChats.reduce((sum,item)=>sum+item.unread,0)})</button>
     </div>
     {(chatFilter==='all'||chatFilter==='private'||chatFilter==='unread')&&social.chats.filter(chat=>chatFilter!=='unread'||chat.unread>0).filter(chat=>{const name=[chat.user?.firstName,chat.user?.lastName,chat.user?.nickname].filter(Boolean).join(' ').toLowerCase();return !chatSearch.trim()||name.includes(chatSearch.toLowerCase())||(chat.lastMessage?.body??'').toLowerCase().includes(chatSearch.toLowerCase());}).map(chat=><button className="chat-stitch-row" key={chat.id} type="button" onClick={()=>void openExistingChat(chat.id,chat.user)}>
      <span className="chat-stitch-avatar"><span>{(chat.user?.firstName??'O')[0]}</span>{isOnline(chat.user)&&<i/>}</span>
      <span className="chat-stitch-row-copy"><span><b>{[chat.user?.firstName,chat.user?.lastName].filter(Boolean).join(' ')||'O‘quvchi'}</b><small>{chat.lastMessage?new Date(chat.lastMessage.createdAt).toLocaleTimeString('uz-UZ',{hour:'2-digit',minute:'2-digit'}):'Yangi suhbat'}</small></span><span><small>{chat.lastMessage?.body??'Suhbatni boshlang'}</small>{chat.unread>0&&<i>{chat.unread}</i>}</span></span>
     </button>)}
     {(chatFilter==='all'||chatFilter==='team')&&(teamOverview?.teams??[]).filter(team=>team.status==='approved'&&team.chatRoomId).filter(team=>!chatSearch.trim()||team.name.toLowerCase().includes(chatSearch.toLowerCase())).map(team=><button className="chat-stitch-row team" key={team.id} type="button" onClick={()=>void openTeamChat(team)}><span className="chat-stitch-avatar team-avatar"><Users size={19}/><i/></span><span className="chat-stitch-row-copy"><span><b>{team.name}</b><small>Zakovat jamoasi · {team.memberCount} a’zo</small></span><span><small>Jamoa suhbatini ochish</small><Pin size={13}/></span></span></button>)}
     {(chatFilter==='all'||chatFilter==='unread')&&groupChats.filter(group=>chatFilter!=='unread'||group.unread>0).filter(group=>!chatSearch.trim()||group.name.toLowerCase().includes(chatSearch.toLowerCase())||(group.lastMessage?.body??'').toLowerCase().includes(chatSearch.toLowerCase())).map(group=><button className="chat-stitch-row team" key={group.id} type="button" onClick={()=>void openStudentGroupChat(group)}><span className="chat-stitch-avatar team-avatar"><Users size={19}/></span><span className="chat-stitch-row-copy"><span><b>{group.name}</b><small>Guruh suhbati · {group.memberCount} a’zo</small></span><span><small>{group.lastMessage?.body??'Suhbatni boshlang'}</small>{group.unread>0&&<i>{group.unread}</i>}</span></span></button>)}
     {!social.chats.length&&!(teamOverview?.teams??[]).some(t=>t.status==='approved'&&t.chatRoomId)&&!groupChats.length&&<div className="chat-stitch-empty"><MessageCircle size={25}/><b>Hozircha chatlar yo‘q</b><p>Do‘stlaringiz bilan suhbat boshlang yoki Zakovat jamoasiga qo‘shiling.</p><button type="button" onClick={()=>setView('friends')}>Do‘stlarni topish</button></div>}
    </>}
    {chatViewMode==='private'&&<>{activeRoom&&!activeTeamId? <div className="chat-stitch-conversation">
      <header><button type="button" className="chat-back-button" onClick={()=>{setActiveRoom('');setActivePerson(null);setMessages([]);}}><ArrowLeft size={20}/><span>Orqaga</span></button><span className="chat-stitch-avatar"><span>{(activePerson?.firstName??'O')[0]}</span>{isOnline(activePerson)&&<i/>}</span><div><b>{[activePerson?.firstName,activePerson?.lastName].filter(Boolean).join(' ')||'Shaxsiy suhbat'}</b><small>{isOnline(activePerson)?'Onlayn':activePerson?.lastSeenAt?'Oxirgi faollik: '+fmt(activePerson.lastSeenAt):'Hozir oflayn'}</small></div><button type="button" className="chat-block-button" onClick={()=>void blockActivePerson()} aria-label="Foydalanuvchini bloklash"><Ban size={16}/></button></header>
      <ChatMessageList messages={messages} userId={user.id} {...messageActions}/>{!messages.length&&<div className="chat-stitch-empty"><MessageCircle size={24}/><b>Bo‘sh chat</b><p>Hali xabarlar yo‘q. Birinchi bo‘lib salom yozing!</p></div>}<div ref={bottomRef}/>
      {forwardMessageId&&<div className="chat-forward-picker"><div><b>Xabarni qaysi chatga yo‘naltirasiz?</b><button type="button" onClick={()=>setForwardMessageId('')}><X size={15}/></button></div>{(activeTeamId?[]:social.chats.filter(chat=>chat.id!==activeRoom)).map(chat=><button type="button" key={chat.id} onClick={()=>void forwardMessage(chat.id)}>{[chat.user?.firstName,chat.user?.lastName].filter(Boolean).join(' ')||'Shaxsiy chat'}</button>)}{!activeTeamId&&social.friends.filter(person=>!social.chats.some(chat=>chat.user?.id===person.id)).map(person=><button type="button" key={person.id} onClick={()=>void forwardToFriend(person)}>{[person.firstName,person.lastName].filter(Boolean).join(' ')||person.nickname||'Do‘st'} · yangi chat</button>)}{(activeTeamId?(teamOverview?.teams??[]).filter(team=>team.status==='approved'&&team.chatRoomId&&team.chatRoomId!==activeRoom):[]).map(team=><button type="button" key={team.id} onClick={()=>void forwardMessage(team.chatRoomId!)}>{team.name} · Zakovat</button>)}{!social.chats.some(chat=>chat.id!==activeRoom)&&!(teamOverview?.teams??[]).some(team=>team.chatRoomId&&team.chatRoomId!==activeRoom)&&<small>Hozir boshqa chat topilmadi.</small>}</div>}{replyTarget&&<div className="chat-reply-preview"><div><small>Javob berilmoqda</small><b>{replyTarget.body??(replyTarget.message_type==='image'?'Rasm':replyTarget.message_type==='voice'?'Ovozli xabar':'Fayl')}</b></div><button type="button" onClick={()=>setReplyTarget(null)} aria-label="Javobni bekor qilish"><X size={16}/></button></div>}<div className="chat-stitch-gallery"><b>Umumiy media</b><div>{messages.filter(item=>item.message_type==='image'&&item.mediaUrl).slice(-4).map(item=><img key={item.id} src={item.mediaUrl!} alt="Umumiy media"/>)}{messages.filter(item=>item.message_type==='image'&&item.mediaUrl).length===0&&<small>Hali umumiy rasm yo‘q</small>}</div></div>{emojiOpen&&<div className="chat-emoji-picker">{['😀','😃','😄','😁','😂','😊','😍','👍','👏','🔥','⭐','🎉','❤️','🤝','🙏','💡'].map(emoji=><button type="button" key={emoji} onClick={()=>{setMessage(value=>value+emoji);setEmojiOpen(false);}}>{emoji}</button>)}</div>}<form className="chat-stitch-composer" onSubmit={submitMessage}><button type="button" aria-label="Emoji va stikerlar" onClick={()=>setEmojiOpen(!emojiOpen)}><Smile size={17}/></button><input ref={mediaInputRef} type="file" accept="image/jpeg,image/png,image/webp,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain" hidden onChange={e=>{const file=e.target.files?.[0];if(file)void sendMediaFile(file,file.type.startsWith('image/')?'image':'file');e.currentTarget.value='';}}/><button type="button" aria-label="Rasm yuborish" disabled={mediaBusy} onClick={()=>mediaInputRef.current?.click()}><Paperclip size={17}/></button><button type="button" aria-label={recording?'Ovoz yozishni to‘xtatish':'Ovoz yozish'} className={recording?'recording':''} disabled={mediaBusy} onClick={()=>void toggleVoiceRecording()}>{recording?<Square size={15}/>:<Mic size={17}/>}</button><input value={message} onChange={e=>setMessage(e.target.value)} maxLength={2000} placeholder="Xabar yozing…" aria-label="Xabar matni"/><button type="submit" disabled={!message.trim()||busy==='send'||mediaBusy}><Send size={17}/></button></form>
     </div>:<div className="chat-stitch-list"><h3>Shaxsiy suhbatlar</h3>{social.chats.map(chat=><button className="chat-stitch-row" key={chat.id} type="button" onClick={()=>void openExistingChat(chat.id,chat.user)}><span className="chat-stitch-avatar"><span>{(chat.user?.firstName??'O')[0]}</span>{isOnline(chat.user)&&<i/>}</span><span className="chat-stitch-row-copy"><span><b>{[chat.user?.firstName,chat.user?.lastName].filter(Boolean).join(' ')||'O‘quvchi'}</b><small>{chat.lastMessage?.body??'Suhbatni boshlang'}</small></span>{chat.unread>0&&<i>{chat.unread}</i>}</span></button>)}{!social.chats.length&&<div className="chat-stitch-empty"><MessageCircle size={24}/><b>Shaxsiy chatlar yo‘q</b><p>Avval do‘st qo‘shing, so‘ng xabar yuboring.</p><button type="button" onClick={()=>setView('friends')}>Do‘stlarni topish</button></div>}</div>}</>}
    {chatViewMode==='team'&&!activeGroupId&&<>{activeRoom&&activeTeamId? <div className="chat-stitch-conversation">
      <header><button type="button" className="chat-back-button" onClick={()=>{setActiveRoom('');setActiveTeamId('');setMessages([]);}}><ArrowLeft size={20}/><span>Orqaga</span></button><span className="chat-stitch-avatar team-avatar"><img src="https://raw.githubusercontent.com/botirov-15/Paxtaobod-IM/main/talaba_chatlar_markazi/images/image_1.png" alt="Zakovat jamoasi"/></span><div><b>{teamOverview?.teams.find(t=>t.id===activeTeamId)?.name??'Zakovat jamoasi'}</b><small>Zakovat · {teamOverview?.teams.find(t=>t.id===activeTeamId)?.memberCount??0} a’zo</small></div></header>
      <ChatMessageList messages={messages} userId={user.id} {...messageActions}/>{!messages.length&&<div className="chat-stitch-empty"><MessageCircle size={24}/><b>Jamoa suhbati bo‘sh</b><p>Jamoangiz bilan fikr almashishni boshlang.</p></div>}<div ref={bottomRef}/>
      {forwardMessageId&&<div className="chat-forward-picker"><div><b>Xabarni qaysi chatga yo‘naltirasiz?</b><button type="button" onClick={()=>setForwardMessageId('')}><X size={15}/></button></div>{(activeTeamId?[]:social.chats.filter(chat=>chat.id!==activeRoom)).map(chat=><button type="button" key={chat.id} onClick={()=>void forwardMessage(chat.id)}>{[chat.user?.firstName,chat.user?.lastName].filter(Boolean).join(' ')||'Shaxsiy chat'}</button>)}{(activeTeamId?(teamOverview?.teams??[]).filter(team=>team.status==='approved'&&team.chatRoomId&&team.chatRoomId!==activeRoom):[]).map(team=><button type="button" key={team.id} onClick={()=>void forwardMessage(team.chatRoomId!)}>{team.name} · Zakovat</button>)}{!social.chats.some(chat=>chat.id!==activeRoom)&&!(teamOverview?.teams??[]).some(team=>team.chatRoomId&&team.chatRoomId!==activeRoom)&&<small>Hozir boshqa chat topilmadi.</small>}</div>}{replyTarget&&<div className="chat-reply-preview"><div><small>Javob berilmoqda</small><b>{replyTarget.body??(replyTarget.message_type==='image'?'Rasm':replyTarget.message_type==='voice'?'Ovozli xabar':'Fayl')}</b></div><button type="button" onClick={()=>setReplyTarget(null)} aria-label="Javobni bekor qilish"><X size={16}/></button></div>}<div className="chat-stitch-gallery"><b>Jamoa umumiy media</b><div>{messages.filter(item=>item.message_type==='image'&&item.mediaUrl).slice(-4).map(item=><img key={item.id} src={item.mediaUrl!} alt="Jamoa media"/>)}{messages.filter(item=>item.message_type==='image'&&item.mediaUrl).length===0&&<small>Hali jamoa rasmlari yo‘q</small>}</div></div>{emojiOpen&&<div className="chat-emoji-picker">{['😀','😃','😄','😁','😂','😊','😍','👍','👏','🔥','⭐','🎉','❤️','🤝','🙏','💡'].map(emoji=><button type="button" key={emoji} onClick={()=>{setMessage(value=>value+emoji);setEmojiOpen(false);}}>{emoji}</button>)}</div>}<form className="chat-stitch-composer" onSubmit={submitMessage}><button type="button" aria-label="Emoji va stikerlar" onClick={()=>setEmojiOpen(!emojiOpen)}><Smile size={17}/></button><input ref={mediaInputRef} type="file" accept="image/jpeg,image/png,image/webp,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain" hidden onChange={e=>{const file=e.target.files?.[0];if(file)void sendMediaFile(file,file.type.startsWith('image/')?'image':'file');e.currentTarget.value='';}}/><button type="button" aria-label="Rasm yuborish" disabled={mediaBusy} onClick={()=>mediaInputRef.current?.click()}><Paperclip size={17}/></button><button type="button" aria-label={recording?'Ovoz yozishni to‘xtatish':'Ovoz yozish'} className={recording?'recording':''} disabled={mediaBusy} onClick={()=>void toggleVoiceRecording()}>{recording?<Square size={15}/>:<Mic size={17}/>}</button><input value={message} onChange={e=>setMessage(e.target.value)} maxLength={2000} placeholder="Jamoaga xabar yozing…" aria-label="Jamoa xabari"/><button type="submit" disabled={!message.trim()||busy==='send'||mediaBusy}><Send size={17}/></button></form>
     </div>:<div className="chat-stitch-list"><h3>Zakovat jamoalari</h3>{(teamOverview?.teams??[]).filter(team=>team.status==='approved'&&team.chatRoomId).map(team=><button className="chat-stitch-row team" key={team.id} type="button" onClick={()=>void openTeamChat(team)}><span className="chat-stitch-avatar team-avatar"><img src="https://raw.githubusercontent.com/botirov-15/Paxtaobod-IM/main/talaba_chatlar_markazi/images/image_1.png" alt="Zakovat jamoasi"/></span><span className="chat-stitch-row-copy"><span><b>{team.name}</b><small>{team.memberCount} a’zo · tasdiqlangan</small></span><ChevronRight size={17}/></span></button>)}{teamLoading&&<p className="profile-muted-empty">Jamoalar yuklanmoqda…</p>}{!(teamOverview?.teams??[]).some(t=>t.status==='approved'&&t.chatRoomId)&&!teamLoading&&<div className="chat-stitch-empty"><Users size={24}/><b>Jamoa chatlari yo‘q</b><p>Tasdiqlangan Zakovat jamoangiz bo‘lsa, suhbat shu yerda ko‘rinadi.</p></div>}</div>}</>}
    {chatViewMode==='team'&&!activeTeamId&&<div className="student-groups-panel">
     {activeRoom&&activeGroupId? <div className="chat-stitch-conversation">
      <header><button type="button" className="chat-back-button" onClick={()=>{setActiveRoom('');setActiveGroupId('');setMessages([]);setGroupAddOpen(false);}}><ArrowLeft size={20}/><span>Orqaga</span></button><span className="chat-stitch-avatar team-avatar"><Users size={18}/></span><div><b>{groupChats.find(group=>group.id===activeGroupId)?.name??'Guruh suhbati'}</b><small>{groupChats.find(group=>group.id===activeGroupId)?.memberCount??0} nafar a’zo</small></div>{groupChats.find(group=>group.id===activeGroupId)?.createdBy===user.id&&<button type="button" className="chat-group-add-button" onClick={()=>{setGroupAddOpen(open=>!open);setGroupAddIds([]);setChatError('');setChatNotice('');}} aria-label="O‘quvchi qo‘shish"><UserPlus size={18}/><span>Odam qo‘shish</span></button>}</header>
      {chatNotice&&<p className="chat-inline-success" role="status">{chatNotice}</p>}
      {chatError&&<p className="chat-inline-error" role="alert">{chatError}</p>}
      {groupAddOpen&&(()=>{const group=groupChats.find(item=>item.id===activeGroupId);const available=(social?.friends??[]).filter(person=>!group?.members.some(member=>member.id===person.id));const slots=Math.max(0,20-(group?.memberCount??0));return <section className="student-group-add-panel"><div><b>Guruhga o‘quvchi qo‘shish</b><small>Faqat tasdiqlangan do‘stlaringizni qo‘shishingiz mumkin. {slots} ta joy qoldi.</small></div>{available.slice(0,slots||available.length).map(person=><label key={person.id}><input type="checkbox" checked={groupAddIds.includes(person.id)} disabled={groupAddBusy||(!groupAddIds.includes(person.id)&&groupAddIds.length>=slots)} onChange={event=>setGroupAddIds(current=>event.target.checked?[...current,person.id]:current.filter(id=>id!==person.id))}/><span>{[person.firstName,person.lastName].filter(Boolean).join(' ')||'O‘quvchi'} <small>@{person.nickname??'o‘quvchi'}</small></span></label>)}{!available.length&&<small>Qo‘shish mumkin bo‘lgan tasdiqlangan do‘st topilmadi.</small>}{slots===0&&<small>Guruh a’zolari soni 20 taga yetgan.</small>}<button type="button" disabled={groupAddBusy||!groupAddIds.length||slots===0} onClick={()=>void addMembersToGroup()}>{groupAddBusy?'Qo‘shilmoqda…':'Tanlanganlarni guruhga qo‘shish ('+groupAddIds.length+')'}</button></section>;})()}
      <ChatMessageList messages={messages} userId={user.id} {...messageActions}/>{!messages.length&&<div className="chat-stitch-empty"><MessageCircle size={24}/><b>Guruh suhbati bo‘sh</b><p>Guruhdoshlaringizga birinchi xabarni yuboring.</p></div>}<div ref={bottomRef}/>
      {forwardMessageId&&<div className="chat-forward-picker"><div><b>Xabarni qaysi guruhga yo‘naltirasiz?</b><button type="button" onClick={()=>setForwardMessageId('')}><X size={15}/></button></div>{groupChats.filter(group=>group.id!==activeRoom).map(group=><button type="button" key={group.id} onClick={()=>void forwardMessage(group.id)}>{group.name}</button>)}{!groupChats.some(group=>group.id!==activeRoom)&&<small>Boshqa guruh mavjud emas.</small>}</div>}
      {replyTarget&&<div className="chat-reply-preview"><div><small>Javob berilmoqda</small><b>{replyTarget.body??(replyTarget.message_type==='image'?'Rasm':replyTarget.message_type==='voice'?'Ovozli xabar':'Fayl')}</b></div><button type="button" onClick={()=>setReplyTarget(null)} aria-label="Javobni bekor qilish"><X size={16}/></button></div>}
      <div className="chat-stitch-gallery"><b>Guruh media</b><div>{messages.filter(item=>item.message_type==='image'&&item.mediaUrl).slice(-4).map(item=><img key={item.id} src={item.mediaUrl!} alt="Guruh media"/>)}{messages.filter(item=>item.message_type==='image'&&item.mediaUrl).length===0&&<small>Hali rasm yuborilmagan</small>}</div></div>
      {emojiOpen&&<div className="chat-emoji-picker">{['😀','😃','😄','😁','😂','😊','😍','👍','👏','🔥','⭐','🎉','❤️','🤝','🙏','💡'].map(emoji=><button type="button" key={emoji} onClick={()=>{setMessage(value=>value+emoji);setEmojiOpen(false);}}>{emoji}</button>)}</div>}<form className="chat-stitch-composer" onSubmit={submitMessage}><button type="button" aria-label="Emoji va stikerlar" onClick={()=>setEmojiOpen(!emojiOpen)}><Smile size={17}/></button><input ref={mediaInputRef} type="file" accept="image/jpeg,image/png,image/webp,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain" hidden onChange={e=>{const file=e.target.files?.[0];if(file)void sendMediaFile(file,file.type.startsWith('image/')?'image':'file');e.currentTarget.value='';}}/><button type="button" aria-label="Fayl yoki rasm yuborish" disabled={mediaBusy} onClick={()=>mediaInputRef.current?.click()}><Paperclip size={17}/></button><button type="button" aria-label={recording?'Ovoz yozishni to‘xtatish':'Ovoz yozish'} className={recording?'recording':''} disabled={mediaBusy} onClick={()=>void toggleVoiceRecording()}>{recording?<Square size={15}/>:<Mic size={17}/>}</button><input value={message} onChange={e=>setMessage(e.target.value)} maxLength={2000} placeholder="Guruhga xabar yozing…" aria-label="Guruh xabari"/><button type="submit" disabled={!message.trim()||busy==='send'||mediaBusy}><Send size={17}/></button></form>
     </div>:<>
      <div className="student-group-create"><h3><Users size={18}/> Yangi guruh yaratish</h3><label>Guruh nomi<input value={groupName} maxLength={50} onChange={e=>setGroupName(e.target.value)} placeholder="Masalan: 9-A sinf do‘stlari"/></label><b>Do‘stlaringizni tanlang</b><div className="student-group-members">{social.friends.map(person=><label key={person.id}><input type="checkbox" checked={groupMemberIds.includes(person.id)} onChange={e=>setGroupMemberIds(current=>e.target.checked?[...current,person.id]:current.filter(id=>id!==person.id))}/><span>{[person.firstName,person.lastName].filter(Boolean).join(' ')||'O‘quvchi'} <small>@{person.nickname??'o‘quvchi'}</small></span></label>)}{!social.friends.length&&<small>Guruh ochish uchun avval do‘st qo‘shing.</small>}</div><small>Guruhga 1–19 nafar tasdiqlangan do‘st qo‘shish mumkin.</small><button type="button" className="primary" disabled={groupCreating||groupName.trim().length<2||groupMemberIds.length===0} onClick={()=>void createGroupChat()}>{groupCreating?'Yaratilmoqda…':'Guruhni yaratish'}</button></div>
      <div className="student-group-list"><h3>Mening guruhlarim ({groupChats.length})</h3>{groupChats.map(group=><button type="button" className="chat-stitch-row team" key={group.id} onClick={()=>void openStudentGroupChat(group)}><span className="chat-stitch-avatar team-avatar"><Users size={18}/></span><span className="chat-stitch-row-copy"><span><b>{group.name}</b><small>{group.memberCount} nafar a’zo</small></span><span><small>{group.lastMessage?.body??'Suhbatni boshlang'}</small>{group.unread>0&&<i>{group.unread}</i>}</span></span></button>)}{!groupChats.length&&<div className="chat-stitch-empty"><MessageCircle size={23}/><b>Guruhlar hali yo‘q</b><p>Do‘stlaringizni tanlab yangi guruh yarating.</p></div>}</div>
     </>}
    </div>}
    {chatViewMode==='states'&&<div className="chat-stitch-states">
     <article><MessageCircle size={20}/><div><b>Bo‘sh chat</b><small>Hali xabarlar yo‘q. Birinchi bo‘lib salom yozing!</small></div></article>
     <article className="online-state"><span className="chat-online-dot"/><div><b>Butun maktab online</b><small>{onlineStudents.length} nafar o‘quvchi hozir faol</small></div></article>
     <article className={networkOnline?"online-state":"offline-state"}>{networkOnline?<Check size={20}/>:<WifiOff size={20}/>}<div><b>{networkOnline?"Internet aloqasi faol":"Internet aloqasi yo‘q"}</b><small>{networkOnline?"Chatlar yangi xabarlarni tekshirib turibdi.":"Aloqa tiklanganda chatlar avtomatik yangilanadi."}</small></div></article>
     <div className="profile-social-group"><h3>Butun maktabdan online o‘quvchilar</h3><label className="profile-search"><Users size={16}/><select aria-label="Sinf bo‘yicha filtrlash" value={onlineClassId} onChange={e=>setOnlineClassId(e.target.value)}><option value="">Barcha sinflar</option>{onlineClasses.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>{onlineStudents.filter(person=>!onlineClassId||person.classId===onlineClassId).map(person=><article key={person.id}><span className="chat-stitch-avatar"><span>{(person.firstName??'O')[0]}</span><i/></span><div><b>{[person.firstName,person.lastName].filter(Boolean).join(' ')||'O‘quvchi'}</b><small>{person.className??'Sinf ko‘rsatilmagan'} · @{person.nickname??'o‘quvchi'}</small></div><button type="button" onClick={()=>void startChat(person)}>Xabar</button></article>)}{!onlineStudents.filter(person=>!onlineClassId||person.classId===onlineClassId).length&&<p className="profile-muted-empty">Hozircha online o‘quvchi yo‘q.</p>}</div>
    </div>}
   </section>
  </>}
  {!loading&&view!=='overview'&&!profile&&<p className="profile-muted-empty">Profil yuklanmadi.</p>}
 </section>;
}
