import {useCallback,useEffect,useState} from 'react';
import type {FormEvent} from 'react';
import {ArrowLeft,MessageCircle,RefreshCw,Send,ShieldCheck,Users} from 'lucide-react';
import {getAdminColleagues,getAdminColleagueMessages,openAdminColleagueChat,sendAdminColleagueMessage} from './lib/api';
import type {AdminColleague,AdminColleagueMessage} from './lib/api';

export default function AdminColleagueChat({currentUserId}:{currentUserId?:string}){
 const[people,setPeople]=useState<AdminColleague[]>([]);
 const[selected,setSelected]=useState<AdminColleague|null>(null);
 const[roomId,setRoomId]=useState('');
 const[messages,setMessages]=useState<AdminColleagueMessage[]>([]);
 const[text,setText]=useState('');
 const[loading,setLoading]=useState(true);
 const[busy,setBusy]=useState(false);
 const[error,setError]=useState('');
 const[notice,setNotice]=useState('');
 const loadPeople=useCallback(async()=>{try{setPeople(await getAdminColleagues());}catch(e){setError(e instanceof Error?e.message:'Administratorlar ro‘yxati yuklanmadi.');}finally{setLoading(false);}},[]);
 const loadMessages=useCallback(async(id:string,silent=false)=>{if(!silent)setLoading(true);try{setMessages(await getAdminColleagueMessages(id));}catch(e){setError(e instanceof Error?e.message:'Chat xabarlari yuklanmadi.');}finally{if(!silent)setLoading(false);}},[]);
 useEffect(()=>{void loadPeople();},[loadPeople]);
 useEffect(()=>{if(!roomId)return;void loadMessages(roomId,true);const timer=window.setInterval(()=>void loadMessages(roomId,true),10000);return()=>window.clearInterval(timer);},[roomId,loadMessages]);
 async function open(person:AdminColleague){setBusy(true);setError('');setNotice('');try{const result=await openAdminColleagueChat(person.id);setSelected(person);setRoomId(result.roomId);setMessages(await getAdminColleagueMessages(result.roomId));}catch(e){setError(e instanceof Error?e.message:'Administrator bilan chat ochilmadi.');}finally{setBusy(false);}}
 async function send(e:FormEvent){e.preventDefault();const body=text.trim();if(!body||!roomId||busy)return;setBusy(true);setError('');try{const message=await sendAdminColleagueMessage(roomId,body);setMessages(rows=>[...rows,message]);setText('');}catch(e){setError(e instanceof Error?e.message:'Xabar yuborilmadi.');}finally{setBusy(false);}}
 return <section className="admin-panel-card admin-colleague-chat">
  <div className="admin-panel-heading"><div><small>ICHKI ALOQA</small><h2>Yordamchi adminlar bilan chat</h2><p>Bu chat faqat faol administratorlar uchun. O‘quvchilar bu yozishmalarni ko‘ra olmaydi.</p></div><button type="button" className="admin-refresh" onClick={()=>void loadPeople()} aria-label="Administratorlar ro‘yxatini yangilash"><RefreshCw size={16}/></button></div>
  {error&&<div className="admin-alert error">{error}</div>}{notice&&<div className="admin-alert success">{notice}</div>}
  <div className="admin-colleague-layout">
   <aside className="admin-colleague-list"><div className="admin-colleague-list-title"><Users size={16}/> Faol administratorlar ({people.length})</div>
    {loading&&!people.length?<p className="admin-live-empty">Yuklanmoqda…</p>:people.map(person=><button type="button" key={person.id} className={selected?.id===person.id?'active':''} disabled={busy} onClick={()=>void open(person)}><span className="admin-colleague-avatar">{(person.firstName??person.nickname??'A').slice(0,1).toUpperCase()}</span><span><b>{[person.firstName,person.lastName].filter(Boolean).join(' ')||person.nickname||'Administrator'}</b><small>{person.roleTitle}</small></span><MessageCircle size={15}/></button>)}
    {!loading&&!people.length&&<p className="admin-live-empty">Hozircha boshqa faol yordamchi admin yo‘q.</p>}
   </aside>
   <div className="admin-colleague-conversation">
    {selected&&roomId?<><header><button type="button" onClick={()=>{setSelected(null);setRoomId('');setMessages([]);}} aria-label="Orqaga"><ArrowLeft size={16}/></button><div><b>{[selected.firstName,selected.lastName].filter(Boolean).join(' ')||selected.nickname||'Administrator'}</b><small><ShieldCheck size={12}/> {selected.roleTitle}</small></div></header>
     <div className="admin-colleague-messages">{messages.map(message=><article key={message.id} className={message.sender_id===currentUserId?'mine':''}><p>{message.body??'Xabar o‘chirilgan'}</p><time>{new Date(message.created_at).toLocaleString('uz-UZ',{hour:'2-digit',minute:'2-digit',day:'2-digit',month:'short'})}</time></article>)}{!messages.length&&<p className="admin-live-empty">Suhbat bo‘sh. Birinchi xabarni yuboring.</p>}</div>
     <form onSubmit={send}><input value={text} onChange={e=>setText(e.target.value)} maxLength={2000} placeholder="Yordamchi adminga xabar yozing…" disabled={busy}/><button type="submit" disabled={busy||!text.trim()} aria-label="Xabar yuborish"><Send size={17}/></button></form>
    </>:<div className="admin-colleague-placeholder"><MessageCircle size={28}/><b>Administratorlar chatini tanlang</b><p>Chap tomondan yordamchi adminni tanlab, ichki suhbatni boshlang.</p></div>}
   </div>
  </div>
 </section>;
}
