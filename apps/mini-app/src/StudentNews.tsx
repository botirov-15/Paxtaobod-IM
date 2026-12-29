import {useEffect,useState} from 'react';
import {ArrowLeft,Bell,BookOpen,CalendarDays,CheckCheck,ChevronRight,Gamepad2,Heart,MessageCircle,RefreshCw,Trophy} from 'lucide-react';
import type {SchoolNews,StudentNotification} from './lib/api';
import {getPublishedNews,getStudentNotifications,markAllStudentNotificationsRead,markStudentNotificationRead,toggleStudentNewsLike} from './lib/api';

const fallbackImage='https://raw.githubusercontent.com/botirov-15/Paxtaobod-IM/main/talaba_yangiliklar_va_bildirishnomalar/images/image_1.png';
const dateLabel=(value:string|null|undefined)=>value?new Date(value).toLocaleDateString('uz-UZ',{day:'numeric',month:'long',year:'numeric'}):'Maktab yangiligi';
function NoticeIcon({type}:{type:string}){if(type.includes('test')||type.includes('certificate'))return <Trophy size={17}/>;if(type.includes('book'))return <BookOpen size={17}/>;if(type.includes('chat')||type.includes('message'))return <MessageCircle size={17}/>;if(type.includes('game'))return <Gamepad2 size={17}/>;return <Bell size={17}/>;}
export default function StudentNews({onBack,onOpenNotification}:{onBack:()=>void;onOpenNotification?:(item:StudentNotification)=>void}){
 const [news,setNews]=useState<SchoolNews[]>([]);
 const [notifications,setNotifications]=useState<StudentNotification[]>([]);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState('');
 const [likeBusy,setLikeBusy]=useState('');
 const [readBusy,setReadBusy]=useState('');
 const [expanded,setExpanded]=useState<string[]>([]);
 async function load(){
  setLoading(true);setError('');
  const [newsResult,noticeResult]=await Promise.allSettled([getPublishedNews(),getStudentNotifications()]);
  if(newsResult.status==='fulfilled')setNews(newsResult.value);else setError('Yangiliklarni yuklash amalga oshmadi.');
  if(noticeResult.status==='fulfilled')setNotifications(noticeResult.value);else setError(current=>current?current+' Bildirishnomalar ham yuklanmadi.':'Bildirishnomalarni yuklash amalga oshmadi.');
  setLoading(false);
 }
 useEffect(()=>{void load();},[]);
 async function like(item:SchoolNews){
  setLikeBusy(item.id);
  try{const result=await toggleStudentNewsLike(item.id);setNews(items=>items.map(x=>x.id===item.id?{...x,likedByMe:result.liked,likesCount:result.likesCount}:x));}
  catch(e){setError(e instanceof Error?e.message:'Laykni saqlash amalga oshmadi.');}
  finally{setLikeBusy('');}
 }
 async function markOne(item:StudentNotification){
  setReadBusy(item.id);
  try{await markStudentNotificationRead(item.id);setNotifications(items=>items.filter(x=>x.id!==item.id));onOpenNotification?.(item);}
  catch(e){setError(e instanceof Error?e.message:'Bildirishnomani o‘qilgan deb belgilab bo‘lmadi.');}
  finally{setReadBusy('');}
 }
 async function markAll(){
  setReadBusy('all');
  try{await markAllStudentNotificationsRead();setNotifications([]);}
  catch(e){setError(e instanceof Error?e.message:'Barcha bildirishnomalarni belgilash amalga oshmadi.');}
  finally{setReadBusy('');}
 }
 return <section className="sub student-news-page">
  <header className="student-news-header"><button type="button" onClick={onBack} aria-label="Bosh sahifaga qaytish"><ArrowLeft size={17}/> Bosh sahifa</button><h1>Yangiliklar</h1><button type="button" onClick={()=>void load()} disabled={loading} aria-label="Yangilash"><RefreshCw size={16}/></button></header>
  {error&&<p className="form-error" role="alert">{error}</p>}
  {loading?<div className="news-loading"><RefreshCw className="admin-spin" size={18}/> Yangiliklar yuklanmoqda…</div>:news.length===0?<div className="student-news-empty"><CalendarDays size={28}/><b>Hozircha yangiliklar yo‘q</b><p>Maktab ma’muriyati yangi xabar e’lon qilganda shu yerda ko‘rinadi.</p></div>:<div className="student-news-list">{news.map(item=>{
   const mediaItems=item.media_items??[];
   const legacyImage=item.image_paths?.find(path=>typeof path==='string'&&/^https?:\/\//i.test(path));
   const isExpanded=expanded.includes(item.id);
   return <article className="student-news-card" key={item.id}>
    {mediaItems.length>0?<div className="student-news-media-gallery">{mediaItems.map((media,index)=>media.kind==='video'?<video key={media.path||index} className="student-news-image" src={media.url} controls playsInline preload="metadata"/>:media.kind==='audio'?<div className="student-news-audio" key={media.path||index}><Bell size={20}/><audio src={media.url} controls preload="metadata"/></div>:<img key={media.path||index} className="student-news-image" src={media.url} alt={item.title+' · '+(index+1)}/>)}</div>:<img className="student-news-image" src={legacyImage??fallbackImage} alt={item.title}/>}
    <div className="student-news-copy"><div className="student-news-meta"><span>Maktab yangiligi</span><time>{dateLabel(item.published_at)}</time></div><h2>{item.title}</h2><p className={isExpanded?'expanded':''}>{item.body}</p><div className="student-news-actions"><button type="button" className={'student-news-like '+(item.likedByMe?'liked':'')} disabled={likeBusy===item.id} onClick={()=>void like(item)}><Heart size={15} fill={item.likedByMe?'currentColor':'none'}/>{item.likesCount??0}</button><button type="button" className="student-news-more" onClick={()=>setExpanded(items=>isExpanded?items.filter(x=>x!==item.id):[...items,item.id])}>{isExpanded?'Yig‘ish':'Batafsil'} <ChevronRight size={14}/></button></div>{item.title.includes('Kichik xatolik')&&<div style={{marginTop:14,padding:14,borderRadius:16,background:'linear-gradient(135deg,#0b3328,#174b36)',color:'#f4f7ef'}}><b style={{display:'block',fontSize:14,marginBottom:5}}>💬 Taklif yoki savolingiz bormi?</b><p style={{fontSize:12,lineHeight:1.6,margin:'0 0 12px',color:'#d7e8dc'}}>Platformani yanada qulay qilish bo‘yicha fikringizni bevosita dasturchiga yuboring. Har bir taklif keyingi yangilanishlar uchun muhim.</p><a href="https://t.me/Batirovdev" target="_blank" rel="noreferrer" style={{display:'inline-flex',alignItems:'center',gap:8,padding:'10px 14px',borderRadius:999,background:'#e5bd62',color:'#15291f',fontWeight:700,fontSize:12,textDecoration:'none'}}>Abdurasul Botirovga yozish <MessageCircle size={15}/></a><small style={{display:'block',marginTop:9,color:'#c6d8ca'}}>Abdurasul Botirov · Senior Developer</small></div>}</div>
   </article>;
  })}</div>}
  <section className="student-notifications"><div className="student-notifications-heading"><div><h2>Bildirishnomalar</h2><small>{notifications.length} ta yangi</small></div><button type="button" disabled={!notifications.length||readBusy==='all'} onClick={()=>void markAll()}><CheckCheck size={14}/> Barchasini o‘qish</button></div>
   {notifications.length?notifications.map(item=><article className="student-notification-card" key={item.id} onClick={()=>void markOne(item)}><span className={'student-notification-icon '+item.type}><NoticeIcon type={item.type}/></span><div><b>{item.title}</b><p>{item.body??''}</p><time>{dateLabel(item.created_at)}</time></div><span className="student-notification-dot"/></article>):<div className="student-news-empty compact"><Bell size={22}/><p>Yangi bildirishnomalar yo‘q.</p></div>}
  </section>
 </section>;
}
