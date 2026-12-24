import {useEffect,useRef,useState} from 'react';
import type {FormEvent} from 'react';
import {ArrowLeft,MessageCircle,RefreshCw,Send,ShieldCheck,LoaderCircle} from 'lucide-react';
import {getStudentSupportMessages,openStudentSupport,sendStudentSupportMessage} from './lib/api';
import type {ChatMessage} from './lib/api';

export default function StudentSupport({onBack}:{onBack:()=>void}){
 const [conversation,setConversation]=useState<{id:string;student_id:string;room_id:string;status:'open'|'closed';subject:string}|null>(null),[messages,setMessages]=useState<ChatMessage[]>([]),[text,setText]=useState(''),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[error,setError]=useState('');
 const bottom=useRef<HTMLDivElement|null>(null);
 async function refresh(){try{const data=await getStudentSupportMessages();if(data.conversation){setConversation(data.conversation);setMessages(data.messages);}else{const created=await openStudentSupport();setConversation(created);const next=await getStudentSupportMessages();setMessages(next.messages);}}catch(e){setError(e instanceof Error?e.message:'Administrator bilan suhbat ochilmadi.');}finally{setLoading(false);}}
 useEffect(()=>{void refresh();const timer=window.setInterval(()=>void refresh(),5000);return()=>window.clearInterval(timer);},[]);
 useEffect(()=>{bottom.current?.scrollIntoView({behavior:'smooth',block:'end'});},[messages.length]);
 async function reopen(){setBusy(true);setError('');try{await openStudentSupport();await refresh();}catch(e){setError(e instanceof Error?e.message:'Murojaatni qayta ochib bo‘lmadi.');}finally{setBusy(false);}}
 async function send(e:FormEvent){e.preventDefault();if(!text.trim()||busy||conversation?.status!=='open')return;setBusy(true);setError('');try{await sendStudentSupportMessage(text);setText('');await refresh();}catch(e){setError(e instanceof Error?e.message:'Xabar yuborilmadi.');}finally{setBusy(false);}}
 return <section className="student-support-page"><header><button type="button" onClick={onBack}><ArrowLeft size={17}/> Profil</button><span><ShieldCheck size={19}/></span><div><b>Administratorga murojaat</b><small>Maxfiy shaxsiy suhbat</small></div><button type="button" onClick={()=>void refresh()} aria-label="Yangilash"><RefreshCw size={16}/></button></header>
  <div className="student-support-info"><b>Yordam kerakmi?</b><p>Taklif, savol yoki muammoingizni yozing. Administrator javobini shu suhbatda olasiz.</p></div>
  {error&&<p className="student-support-error">{error}</p>}
  <div className="student-support-messages">{loading?<div className="student-post-empty"><LoaderCircle className="admin-spin"/> Suhbat ochilmoqda…</div>:!messages.length?<div className="student-post-empty"><MessageCircle size={25}/><b>Hali xabarlar yo‘q</b><p>Administratorga birinchi xabaringizni yuboring.</p></div>:messages.map(message=><article key={message.id} className={message.sender_id===conversation?.student_id?'mine':''}><small>{message.sender_id===conversation?.student_id?'Siz':'Administrator'}</small><p>{message.body}</p><time>{new Date(message.created_at).toLocaleTimeString('uz-UZ',{hour:'2-digit',minute:'2-digit'})}</time></article>)}<div ref={bottom}/></div>
  {conversation?.status==='closed'?<div className="student-support-closed">Ushbu murojaat administrator tomonidan yopilgan.<button type="button" disabled={busy} onClick={()=>void reopen()}>Yangi murojaatni ochish</button></div>:<form className="student-support-composer" onSubmit={send}><input value={text} onChange={e=>setText(e.target.value)} maxLength={3000} placeholder="Xabaringizni yozing…"/><button type="submit" disabled={!text.trim()||busy}><Send size={17}/></button></form>}
 </section>;
}
