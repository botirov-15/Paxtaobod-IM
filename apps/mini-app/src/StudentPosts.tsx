import {useEffect,useRef,useState} from 'react';
import type {FormEvent} from 'react';
import {Heart,MessageCircle,ImagePlus,Send,Trash2,RefreshCw,LoaderCircle,ArrowLeft,Flag} from 'lucide-react';
import {addStudentPostComment,createStudentPost,deleteStudentPost,getStudentPostComments,getStudentPosts,toggleStudentPostLike,reportStudentPost} from './lib/api';
import type {StudentPost,StudentPostComment} from './lib/api';

export default function StudentPosts({userId,onBack}:{userId:string;onBack:()=>void}){
 const [posts,setPosts]=useState<StudentPost[]>([]),[showMine,setShowMine]=useState(false),[loading,setLoading]=useState(true),[busy,setBusy]=useState(''),[error,setError]=useState(''),[caption,setCaption]=useState(''),[file,setFile]=useState<File|null>(null),[commentsPost,setCommentsPost]=useState(''),[comments,setComments]=useState<StudentPostComment[]>([]),[comment,setComment]=useState('');
 const inputRef=useRef<HTMLInputElement|null>(null);
 const likeLocks=useRef<Set<string>>(new Set());
 async function refresh(){setLoading(true);setError('');try{setPosts(await getStudentPosts());}catch(e){setError(e instanceof Error?e.message:'Postlar yuklanmadi.');}finally{setLoading(false);}}
 useEffect(()=>{void refresh();},[userId]);
 async function publish(e:FormEvent){e.preventDefault();if(!file){setError('Post uchun rasm tanlang.');return;}if(file.size>3*1024*1024||!['image/jpeg','image/png','image/webp'].includes(file.type)){setError('JPEG, PNG yoki WebP rasm tanlang (3 MB gacha).');return;}setBusy('publish');setError('');try{const base64=await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result||'').split(',')[1]||'');reader.onerror=()=>reject(new Error('Rasmni o‘qib bo‘lmadi.'));reader.readAsDataURL(file);});await createStudentPost(caption,base64,file.name,file.type);setCaption('');setFile(null);if(inputRef.current)inputRef.current.value='';await refresh();}catch(e){setError(e instanceof Error?e.message:'Post joylanmadi.');}finally{setBusy('');}}
 async function like(post:StudentPost){
  if(likeLocks.current.has(post.id))return;
  likeLocks.current.add(post.id);
  const nextLiked=!post.likedByMe;
  const nextCount=Math.max(0,post.likesCount+(nextLiked?1:-1));
  setPosts(items=>items.map(x=>x.id===post.id?{...x,likedByMe:nextLiked,likesCount:nextCount}:x));
  try{
   const result=await toggleStudentPostLike(post.id);
   setPosts(items=>items.map(x=>x.id===post.id?{...x,likedByMe:result.liked,likesCount:result.likesCount}:x));
  }catch(e){
   setPosts(items=>items.map(x=>x.id===post.id?{...x,likedByMe:post.likedByMe,likesCount:post.likesCount}:x));
   setError(e instanceof Error?e.message:'Layk saqlanmadi.');
  }finally{likeLocks.current.delete(post.id);}
 }
 async function openComments(postId:string){setCommentsPost(postId);setComment('');try{setComments(await getStudentPostComments(postId));}catch(e){setError(e instanceof Error?e.message:'Izohlar yuklanmadi.');}}
 async function submitComment(e:FormEvent){e.preventDefault();if(!commentsPost||!comment.trim())return;setBusy('comment');try{await addStudentPostComment(commentsPost,comment);setComment('');setComments(await getStudentPostComments(commentsPost));setPosts(items=>items.map(x=>x.id===commentsPost?{...x,commentsCount:x.commentsCount+1}:x));}catch(e){setError(e instanceof Error?e.message:'Izoh yuborilmadi.');}finally{setBusy('');}}
 async function report(postId:string){const reason=window.prompt('Shikoyat sababini kiriting','Nojo‘ya yoki maktab qoidalariga zid post');if(!reason?.trim())return;try{await reportStudentPost(postId,reason.trim());setError('Shikoyat administratorga yuborildi.');}catch(e){setError(e instanceof Error?e.message:'Shikoyat yuborilmadi.');}}
 async function remove(postId:string){if(!window.confirm('Postni o‘chirishni tasdiqlaysizmi?'))return;setBusy(postId);try{await deleteStudentPost(postId);setPosts(items=>items.filter(x=>x.id!==postId));}catch(e){setError(e instanceof Error?e.message:'Post o‘chirilmadi.');}finally{setBusy('');}}
 return <section className="student-posts-page">
  <header className="student-posts-header"><button type="button" onClick={onBack}><ArrowLeft size={17}/> Profil</button><div><small>MAKTAB IJTIMOIY TARMOĞI</small><h2>O‘quvchilar postlari</h2></div><button type="button" aria-label="Yangilash" onClick={()=>void refresh()}><RefreshCw size={16}/></button></header>
  <form className="student-post-create" onSubmit={publish}><div><small>O‘Z IJODINGIZNI ULASHING</small><b>Yangi post joylash</b></div><textarea value={caption} onChange={e=>setCaption(e.target.value)} maxLength={500} placeholder="Nimalar bilan bandsiz? Maktabdagi yutuq yoki ijodiy ishingizni yozing…"/><input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>setFile(e.target.files?.[0]??null)}/>{file&&<small className="student-post-file">{file.name} · {(file.size/1024/1024).toFixed(1)} MB</small>}<button type="submit" disabled={busy==='publish'||!file}><ImagePlus size={16}/>{busy==='publish'?'Joylanmoqda…':'Rasm bilan ulashish'}</button></form>
  <nav className="student-post-tabs"><button type="button" className={!showMine?'active':''} onClick={()=>setShowMine(false)}>Lenta</button><button type="button" className={showMine?'active':''} onClick={()=>setShowMine(true)}>Mening postlarim</button></nav>
  {error&&<p className="student-post-error" role="alert">{error}</p>}
  {loading?<div className="student-post-empty"><LoaderCircle className="admin-spin"/> Postlar yuklanmoqda…</div>:!posts.filter(post=>!showMine||post.author_id===userId).length?<div className="student-post-empty"><ImagePlus size={26}/><b>Hali postlar yo‘q</b><p>Birinchi bo‘lib ijodiy ishingiz yoki maktabdagi suratni ulashing.</p></div>:<div className="student-post-feed">{posts.filter(post=>!showMine||post.author_id===userId).map(post=><article className="student-post-card" key={post.id}>
   <header><span className="student-post-avatar">{(post.author?.firstName??'O')[0]}</span><div><b>{[post.author?.firstName,post.author?.lastName].filter(Boolean).join(' ')||'O‘quvchi'}</b><small>@{post.author?.nickname??'o‘quvchi'} · {post.author?.className??'Maktab o‘quvchisi'}</small></div><time>{new Date(post.created_at).toLocaleDateString('uz-UZ',{day:'numeric',month:'short'})}</time>{post.author_id===userId&&<button type="button" className="student-post-delete" disabled={busy===post.id} aria-label="Postni o‘chirish" onClick={()=>void remove(post.id)}><Trash2 size={15}/></button>}</header>
   {post.imageUrl?<img className="student-post-image" src={post.imageUrl} alt="O‘quvchi joylagan post rasmi"/>:<div className="student-post-image-missing">Rasm vaqtincha ochilmadi</div>}
   {post.caption&&<p className="student-post-caption">{post.caption}</p>}
   <footer><button type="button" className={post.likedByMe?'liked':''} disabled={busy===post.id} onClick={()=>void like(post)}><Heart size={18} fill={post.likedByMe?'currentColor':'none'}/>{post.likesCount}</button><button type="button" onClick={()=>void openComments(post.id)}><MessageCircle size={18}/>{post.commentsCount} izoh</button>{post.author_id!==userId&&<button type="button" onClick={()=>void report(post.id)}><Flag size={16}/> Shikoyat</button>}</footer>
   {commentsPost===post.id&&<div className="student-post-comments"><div className="student-post-comments-title"><b>Izohlar</b><button type="button" onClick={()=>setCommentsPost('')}>Yopish</button></div>{comments.map(item=><p key={item.id}><b>{item.author.name}:</b> {item.body}</p>)}{!comments.length&&<small>Hali izoh yo‘q. Birinchi bo‘lib yozing.</small>}<form onSubmit={submitComment}><input value={comment} onChange={e=>setComment(e.target.value)} maxLength={1000} placeholder="Izoh yozing…"/><button type="submit" disabled={!comment.trim()||busy==='comment'}><Send size={15}/></button></form></div>}
  </article>)}</div>}
 </section>;
}
