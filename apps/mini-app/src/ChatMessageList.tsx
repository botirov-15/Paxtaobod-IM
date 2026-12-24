import type {ChatMessage} from './lib/api';
import {Flag,Forward,Pencil,Reply,Trash2} from 'lucide-react';

export default function ChatMessageList({messages,userId,onReply,onForward,onReport,onEdit,onDelete}:{messages:ChatMessage[];userId:string;onReply:(message:ChatMessage)=>void;onForward:(message:ChatMessage)=>void;onReport:(message:ChatMessage)=>void;onEdit:(message:ChatMessage)=>void;onDelete:(message:ChatMessage)=>void}){
 return <div className="chat-stitch-messages">{messages.map(item=><article key={item.id} className={item.sender_id===userId?'mine':''}>
  {item.sender&&<small className="chat-stitch-sender">{item.sender.name||item.sender.nickname||'O‘quvchi'}</small>}
  {item.forwarded_from_id&&<small className="chat-message-forwarded">↗ Yo‘naltirilgan xabar</small>}
  {item.reply&&<div className="chat-message-reply-context"><b>{item.reply.sender}</b><span>{item.reply.body??(item.reply.messageType==='image'?'Rasm':item.reply.messageType==='voice'?'Ovozli xabar':'Fayl')}</span></div>}
  {item.message_type==='image'&&item.mediaUrl?<img className="chat-stitch-message-image" src={item.mediaUrl} alt="Yuborilgan rasm"/>:item.message_type==='voice'&&item.mediaUrl?<audio className="chat-stitch-voice" controls preload="metadata" src={item.mediaUrl}/>:item.message_type==='file'&&item.mediaUrl?<a className="chat-message-file" href={item.mediaUrl} target="_blank" rel="noreferrer">📎 {item.file_path?.split('/')?.pop()??'Faylni ochish'}</a>:<p>{item.body}</p>}
  <small>{new Date(item.created_at).toLocaleTimeString('uz-UZ',{hour:'2-digit',minute:'2-digit'})} {item.edited_at?'· tahrirlangan':''} {item.sender_id===userId?(item.isRead?'✓✓':'✓'):''}</small>
  <nav className="chat-message-actions"><button type="button" title="Javob berish" aria-label="Javob berish" onClick={()=>onReply(item)}><Reply size={14}/></button><button type="button" title="Yo‘naltirish" aria-label="Yo‘naltirish" onClick={()=>onForward(item)}><Forward size={14}/></button>{item.sender_id===userId&&item.message_type==='text'&&!item.deleted_at&&<button type="button" title="Tahrirlash" aria-label="Tahrirlash" onClick={()=>onEdit(item)}><Pencil size={13}/></button>}{item.sender_id===userId&&!item.deleted_at?<button type="button" title="O‘chirish" aria-label="O‘chirish" onClick={()=>onDelete(item)}><Trash2 size={13}/></button>:<button type="button" title="Shikoyat qilish" aria-label="Shikoyat qilish" onClick={()=>onReport(item)}><Flag size={13}/></button>}</nav>
 </article>)}</div>;
}
