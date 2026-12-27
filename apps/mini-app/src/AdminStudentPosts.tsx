import {useEffect,useState} from 'react';
import {Heart,MessageCircle,RefreshCw,Image as ImageIcon,LoaderCircle} from 'lucide-react';
import {getAdminStudentPosts} from './lib/api';
import type {AdminStudentPost} from './lib/api';

export default function AdminStudentPosts(){
 const [posts,setPosts]=useState<AdminStudentPost[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState('');
 async function load(){setError('');try{setPosts(await getAdminStudentPosts());}catch(e){setError(e instanceof Error?e.message:'O‘quvchi postlari yuklanmadi.');}finally{setLoading(false);}}
 useEffect(()=>{void load();const timer=window.setInterval(()=>void load(),20000);return()=>window.clearInterval(timer);},[]);
 return <section className="admin-panel-card"><div className="admin-panel-heading"><div><small>O‘QUVCHILAR IJODI VA FAOLLIGI</small><h2>O‘quvchilar postlari</h2><p>O‘quvchilar joylagan postlar admin panelida shu yerda ko‘rinadi.</p></div><span className="admin-count">{posts.length} ta post</span><button type="button" className="admin-refresh" onClick={()=>void load()} aria-label="Yangilash"><RefreshCw size={16}/></button></div>
 {error&&<p className="admin-error" role="alert">{error}</p>}
 {loading?<div className="admin-loading"><LoaderCircle className="admin-spin"/> Postlar yuklanmoqda…</div>:!posts.length?<div className="admin-support-empty"><ImageIcon size={26}/><b>Hozircha postlar yo‘q</b><p>O‘quvchi post joylaganda shu lentada paydo bo‘ladi.</p></div>:<div className="admin-moderation-list">{posts.map(post=><article key={post.id}><header><span><ImageIcon size={15}/>{[post.author?.firstName,post.author?.lastName].filter(Boolean).join(' ')||'O‘quvchi'}</span><time>{new Date(post.created_at).toLocaleString('uz-UZ',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'})}</time></header><div className="admin-moderation-meta"><span>@{post.author?.nickname??'o‘quvchi'}</span><span>{post.author?.className??'Sinf ko‘rsatilmagan'}</span></div>{post.imageUrl?<img className="admin-student-post-image" src={post.imageUrl} alt="O‘quvchi joylagan post"/>:<p>Rasmni yuklab bo‘lmadi.</p>}{post.caption&&<p>{post.caption}</p>}<footer><span><Heart size={15}/> {post.likesCount} layk</span><span><MessageCircle size={15}/> {post.commentsCount} izoh</span></footer></article>)}</div>}
 </section>;
}
