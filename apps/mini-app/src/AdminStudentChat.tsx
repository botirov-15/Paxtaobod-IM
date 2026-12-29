import {useEffect,useRef,useState} from 'react';
import type {FormEvent} from 'react';
import {ArrowLeft,LoaderCircle,MessageCircle,RefreshCw,Send} from 'lucide-react';
import {getAdminStudentChatMessages,openAdminStudentChat,sendAdminStudentChatMessage} from './lib/api';
import type {AdminStudentChatThread} from './lib/api';

type StudentTarget={id:string;firstName?:string|null;lastName?:string|null;nickname?:string|null;className?:string|null};

export default function AdminStudentChat({student,onClose}:{student:StudentTarget;onClose:()=>void}){
 const [roomId,setRoomId]=useState('');
 const [thread,setThread]=useState<AdminStudentChatThread|null>(null);
 const [text,setText]=useState('');
 const [loading,setLoading]=useState(true);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const bottom=useRef<HTMLDivElement|null>(null);

 async function loadMessages(id:string){
  const result=await getAdminStudentChatMessages(id);
  setThread(result);
 }
 useEffect(()=>{
  let live=true;
  setLoading(true);setError('');
  openAdminStudentChat(student.id).then(async result=>{
   if(!live)return;
   setRoomId(result.roomId);
   const data=await getAdminStudentChatMessages(result.roomId);
   if(live)setThread(data);
  }).catch(e=>{if(live)setError(e instanceof Error?e.message:'Chat ochilmadi.');}).finally(()=>{if(live)setLoading(false);});
  return()=>{live=false;};
 },[student.id]);
 useEffect(()=>{
  if(!roomId)return;
  let live=true;
  const pull=()=>getAdminStudentChatMessages(roomId).then(data=>{if(live)setThread(data);}).catch(e=>{if(live)setError(e instanceof Error?e.message:'Xabarlar yangilanmadi.');});
  const timer=window.setInterval(pull,4000);
  return()=>{live=false;window.clearInterval(timer);};
 },[roomId]);
 useEffect(()=>{bottom.current?.scrollIntoView({behavior:'smooth',block:'end'});},[thread?.messages.length]);
 async function send(e:FormEvent){
  e.preventDefault();
  if(!roomId||!text.trim()||busy)return;
  setBusy(true);setError('');
  try{await sendAdminStudentChatMessage(roomId,text.trim());setText('');await loadMessages(roomId);}
  catch(e){setError(e instanceof Error?e.message:'Xabar yuborilmadi.');}
  finally{setBusy(false);}
 }
 const name=[student.firstName,student.lastName].filter(Boolean).join(' ')||student.nickname||'O‘quvchi';
 return <div className="admin-student-chat-overlay" role="dialog" aria-modal="true" aria-label={name+' bilan suhbat'}>
  <section className="admin-student-chat">
   <header><button type="button" onClick={onClose} aria-label="Yopish"><ArrowLeft size={18}/></button><span><MessageCircle size={18}/></span><div><b>{name}</b><small>{student.className??'Maktab o‘quvchisi'} · @{student.nickname??'nickname yo‘q'}</small></div><button type="button" onClick={()=>roomId&&void loadMessages(roomId)} disabled={loading} aria-label="Yangilash"><RefreshCw size={16}/></button></header>
   {error&&<p className="admin-student-chat-error" role="alert">{error}</p>}
   <div className="admin-student-chat-messages">
    {loading?<div className="admin-student-chat-empty"><LoaderCircle className="admin-spin"/> Chat ochilmoqda…</div>:!thread?.messages.length?<div className="admin-student-chat-empty"><MessageCircle size={24}/><b>Yangi suhbat</b><small>O‘quvchiga birinchi xabaringizni yuboring.</small></div>:thread.messages.map(message=><article key={message.id} className={message.isMine?'mine':''}><p>{message.body??(message.messageType==='image'?'Rasm':message.messageType==='voice'?'Ovozli xabar':message.messageType==='file'?'Fayl':'Xabar')}</p><time>{new Date(message.createdAt).toLocaleString('uz-UZ',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'})}{message.isMine&&message.isRead?' · O‘qildi':''}</time></article>)}
    <div ref={bottom}/>
   </div>
   <form onSubmit={send}><input value={text} onChange={e=>setText(e.target.value)} maxLength={2000} placeholder="O‘quvchiga xabar yozing…" aria-label="Xabar matni"/><button type="submit" disabled={busy||!text.trim()||!roomId} aria-label="Yuborish">{busy?<LoaderCircle size={16} className="admin-spin"/>:<Send size={16}/>}</button></form>
  </section>
 </div>;
}
