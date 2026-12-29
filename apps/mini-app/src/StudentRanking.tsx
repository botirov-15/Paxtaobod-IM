import {useEffect,useMemo,useState} from 'react';
import {ArrowLeft,Medal,RefreshCw,Star,Trophy} from 'lucide-react';
import {getStudentRanking} from './lib/api';
import type {RankingPeriod,StudentRankEntry,StudentRankingData} from './lib/api';

const nameOf=(entry:StudentRankEntry)=>[entry.firstName,entry.lastName].filter(Boolean).join(' ')||entry.nickname||'O‘quvchi';
const starsOf=(entry:StudentRankEntry,period:RankingPeriod)=>period==='weekly'?entry.weeklyStars:entry.totalStars;

export default function StudentRanking({onBack,onOpenChat}:{onBack:()=>void;onOpenChat:(entry:StudentRankEntry)=>void}){
 const [period,setPeriod]=useState<RankingPeriod>('weekly');
 const [data,setData]=useState<StudentRankingData|null>(null);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState('');
 async function load(){setLoading(true);setError('');try{setData(await getStudentRanking(period));}catch(e){setError(e instanceof Error?e.message:'Reyting yuklanmadi.');}finally{setLoading(false);}}
 useEffect(()=>{void load();},[period]);
 const podium=useMemo(()=>{const top=(data?.entries??[]).slice(0,3);return [top[1],top[0],top[2]].filter(Boolean) as StudentRankEntry[];},[data]);
 const topIds=new Set((data?.entries??[]).slice(0,3).map(entry=>entry.userId));
 const rest=(data?.entries??[]).slice(3).filter(entry=>entry.userId!==data?.me?.userId);
 const myRank=data?.me;
 return <section className="sub ranking-page">
  <header className="ranking-header"><button type="button" onClick={onBack} aria-label="Orqaga"><ArrowLeft size={18}/></button><div><small>PAXTAOBOD MAKTAB REYTINGI</small><h1>Reyting</h1></div><button type="button" onClick={()=>void load()} disabled={loading} aria-label="Yangilash"><RefreshCw size={17}/></button></header>
  <nav className="ranking-tabs" aria-label="Reyting turi">
   {([['weekly','Haftalik'],['overall','Umumiy'],['class','Sinflar']] as const).map(([value,label])=><button key={value} type="button" className={period===value?'active':''} onClick={()=>setPeriod(value)}>{label}</button>)}
  </nav>
  <p className="ranking-caption">{period==='weekly'?'Dushanbadan boshlab yig‘ilgan yulduzlar bo‘yicha.':period==='overall'?'Barcha vaqt davomida yig‘ilgan yulduzlar bo‘yicha.':data?.className?data.className+' sinfi ichidagi natijalar.':'Sinf reytingi uchun profilingizga sinf biriktirilishi kerak.'}</p>
  {error&&<p className="form-error" role="alert">{error}</p>}
  {loading?<div className="empty-state-card"><RefreshCw className="admin-spin"/> Reyting yuklanmoqda…</div>:!data?.entries.length?<div className="empty-state-card"><Trophy size={28}/><b>Reyting hali shakllanmagan</b><p>Yulduzlar yig‘ila boshlagach, o‘quvchilar natijalari shu yerda ko‘rinadi.</p></div>:<>
   <div className="ranking-podium">{podium.map(entry=><button type="button" key={entry.userId} className={'ranking-podium-item rank-'+entry.rank+(entry.userId===data.me?.userId?' mine':'')} onClick={()=>onOpenChat(entry)} aria-label={nameOf(entry)+' bilan suhbatni ochish'}><span className="ranking-podium-medal">{entry.rank===1?<Trophy size={22}/>:<Medal size={21}/>}</span><b>{nameOf(entry)}</b><small>{entry.className??'Sinf ko‘rsatilmagan'} · {entry.levelName}</small><strong>{starsOf(entry,period).toLocaleString('uz-UZ')} <Star size={14}/></strong><em>#{entry.rank}</em></button>)}</div>
   {myRank&&!topIds.has(myRank.userId)&&<button type="button" className="ranking-me-card" onClick={()=>onOpenChat(myRank)}><div><small>SIZNING O‘RNINGIZ</small><b>#{myRank.rank} · {nameOf(myRank)}</b><span>{myRank.className??'Sinf belgilanmagan'} · {myRank.levelName}</span></div><strong>{starsOf(myRank,period).toLocaleString('uz-UZ')} <Star size={15}/></strong></button>}
   <div className="ranking-list">{rest.map(entry=><button type="button" key={entry.userId} className={'ranking-profile-row '+(entry.userId===data.me?.userId?'mine':'')} onClick={()=>onOpenChat(entry)}><span className="ranking-position">#{entry.rank}</span><div><b>{nameOf(entry)}</b><small>{entry.className??'Sinf belgilanmagan'} · {entry.levelName}</small></div><strong>{starsOf(entry,period).toLocaleString('uz-UZ')} <Star size={14}/></strong></button>)}</div>
   <p className="ranking-footer-note">Reyting yulduzlar, testlar va o‘yinlardagi natijalarga asoslanadi. Daraja keyingi yutuqlar bilan yangilanadi.</p>
  </>}
 </section>;
}
