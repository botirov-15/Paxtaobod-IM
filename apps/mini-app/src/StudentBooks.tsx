import {useEffect,useMemo,useState} from 'react';
import {BookOpen,CheckCircle2,Clock,Download,ExternalLink,LoaderCircle,RefreshCw,Search,Star,X} from 'lucide-react';
import {completeStudentBookReading,getStudentBooks,startStudentBookReading} from './lib/api';
import type {StudentBook} from './lib/api';
type ReadingSession={bookId:string;pdfUrl:string;startedAt:string;alreadyCompleted:boolean};
export default function StudentBooks(){
 const [books,setBooks]=useState<StudentBook[]>([]);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState('');
 const [notice,setNotice]=useState('');
 const [active,setActive]=useState<ReadingSession|null>(null);
 const [busy,setBusy]=useState(false);
 const [now,setNow]=useState(Date.now());
 const [search,setSearch]=useState('');
 const [subjectFilter,setSubjectFilter]=useState('all');

 async function load(){setLoading(true);setError('');try{setBooks(await getStudentBooks());}catch(e){setError(e instanceof Error?e.message:'Kitoblarni yuklash amalga oshmadi.');}finally{setLoading(false);}}
 useEffect(()=>{void load();},[]);
 useEffect(()=>{if(!active)return;const timer=window.setInterval(()=>setNow(Date.now()),1000);return()=>window.clearInterval(timer);},[active]);
 const subjects=useMemo(()=>Array.from(new Set(books.map(book=>book.subject?.name).filter((name):name is string=>Boolean(name)))),[books]);
 const filteredBooks=useMemo(()=>books.filter(book=>{
  const matchesSubject=subjectFilter==='all'||book.subject?.name===subjectFilter;
  const term=search.trim().toLocaleLowerCase('uz-UZ');
  const matchesSearch=!term||[book.title,book.author,book.description,book.subject?.name].some(value=>value?.toLocaleLowerCase('uz-UZ').includes(term));
  return matchesSubject&&matchesSearch;
 }),[books,search,subjectFilter]);

 async function begin(book:StudentBook){setBusy(true);setError('');setNotice('');try{const session=await startStudentBookReading(book.id);setActive(session);if(session.alreadyCompleted)setNotice('Bu kitob uchun mutolaa yulduzlari avval berilgan.');}catch(e){setError(e instanceof Error?e.message:'Kitobni ochib bo‘lmadi.');}finally{setBusy(false);}}
 async function finish(){if(!active||active.alreadyCompleted||remaining>0||busy)return;setBusy(true);setError('');try{const result=await completeStudentBookReading(active.bookId);setNotice(result.stars>0?result.stars+' ta yulduz mutolaa uchun berildi.':'Kitob mutolaasi yakunlandi.');setActive(null);await load();}catch(e){setError(e instanceof Error?e.message:'Mutolaani yakunlash amalga oshmadi.');}finally{setBusy(false);}}
 const elapsed=active?Math.max(0,now-new Date(active.startedAt).getTime()):0;
 const remaining=active?Math.max(0,300000-elapsed):300000;
 const minutes=Math.floor(remaining/60000),seconds=Math.floor((remaining%60000)/1000);
 const currentBook=books.find(book=>book.id===active?.bookId);

 return <section className="sub library-page">
  <div className="library-screen-heading"><div><small className="eyebrow">BILIM MANBAI</small><h1>Kitoblar</h1></div><button className="test-reload" type="button" onClick={()=>void load()} disabled={loading} aria-label="Kitoblarni yangilash"><RefreshCw size={16}/></button></div>
  <label className="library-search"><Search size={18}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Kitob nomi yoki muallif..."/></label>
  <div className="library-filter-row" role="group" aria-label="Kitoblarni fan bo‘yicha saralash">
   <button type="button" className={subjectFilter==='all'?'active':''} onClick={()=>setSubjectFilter('all')}>Barchasi</button>
   {subjects.map(subject=><button type="button" key={subject} className={subjectFilter===subject?'active':''} onClick={()=>setSubjectFilter(subject)}>{subject}</button>)}
  </div>
  {error&&<p className="form-error" role="alert">{error}</p>}{notice&&<p className="form-success" role="status">{notice}</p>}
  {loading?<div className="empty-state-card"><LoaderCircle className="admin-spin"/> Kutubxona yuklanmoqda…</div>:books.length===0?<div className="empty-state-card"><div className="empty-illustration"><BookOpen size={30}/></div><b>Kitoblar hali joylanmagan</b><p>Administrator PDF kitoblarni joylagach, ular shu yerda ko‘rinadi.</p></div>:filteredBooks.length===0?<div className="empty-state-card"><div className="empty-illustration"><Search size={28}/></div><b>Kitob topilmadi</b><p>Qidiruv so‘zini yoki tanlangan fanni o‘zgartiring.</p><button className="test-empty-retry" onClick={()=>{setSearch('');setSubjectFilter('all');}}>Filtrlarni tozalash</button></div>:<div className="student-books-list">{filteredBooks.map(book=><article className="student-book-card library-stitch-card" key={book.id}>
   <div className="student-book-cover">{book.coverUrl?<img src={book.coverUrl} alt={book.title}/>:<img src="https://raw.githubusercontent.com/botirov-15/Paxtaobod-IM/main/talaba_kitoblar/images/image_2.png" alt="" aria-hidden="true"/>}</div>
   <div className="library-book-info"><div className="library-book-meta"><small>{book.subject?.name||'Maktab kutubxonasi'}</small><span className={'library-book-status '+(book.readingStatus==='completed'?'done':book.readingStatus==='reading'?'reading':'new')}>{book.readingStatus==='completed'?'O‘qilgan':book.readingStatus==='reading'?'O‘qilmoqda':'Yangi'}</span></div>
    <b>{book.title}</b><span>{book.author||'Muallif ko‘rsatilmagan'}</span>
    <p>{book.description||'Elektron kitob.'}</p>
    <div className="library-book-bottom"><span className="book-reward"><Star size={13}/> {book.readingRewardStars} yulduz</span><div className="library-book-actions">{book.pdfDownloadUrl||book.pdfUrl?<a className="book-download-button" href={book.pdfDownloadUrl??book.pdfUrl??undefined} target="_blank" rel="noreferrer" download><Download size={14}/> Yuklab olish</a>:null}{book.readingStatus==='completed'?<span className="book-completed"><CheckCircle2 size={14}/> Yulduzlar olingan</span>:<button type="button" className="book-read-button" disabled={busy||!book.pdfUrl} onClick={()=>void begin(book)}>{book.readingStatus==='reading'?'Davom ettirish':'Kitobni o‘qish'} <ExternalLink size={14}/></button>}</div></div>
    {!book.pdfUrl&&<small className="book-link-error">PDF havolasini olishda xatolik. Yangilang.</small>}
   </div>
  </article>)}</div>}
  {active&&<div className="book-reader-overlay"><section className="book-reader-panel"><header><div><small>MUTOLAA JARAYONI</small><b>{currentBook?.title??'Elektron kitob'}</b></div><button type="button" aria-label="O‘quvchini yopish" onClick={()=>setActive(null)}><X size={19}/></button></header><iframe title={currentBook?.title??'PDF kitob'} src={active.pdfUrl} className="book-reader-frame"/><footer><div><span><Clock size={15}/> {active.alreadyCompleted?'Mukofot avval olingan':remaining>0?'Yakunlash uchun '+minutes+':'+String(seconds).padStart(2,'0')+' kuting':'Mutolaa vaqt talabi bajarildi'}</span><small>Yulduzlar bir kitob uchun faqat bir marta beriladi.</small></div><button type="button" disabled={busy||active.alreadyCompleted||remaining>0} onClick={()=>void finish()}>{busy?<LoaderCircle className="admin-spin" size={16}/>:<Star size={16}/>} Mutolaani yakunlash</button></footer></section></div>}
 </section>;
}
