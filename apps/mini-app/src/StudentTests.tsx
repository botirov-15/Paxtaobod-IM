import {useEffect,useMemo,useRef,useState} from 'react';
import {ArrowLeft,Brain,Clock3,LoaderCircle,Medal,Play,RefreshCw,Send,Star,Trophy} from 'lucide-react';
import {getStudentTests,startStudentTest,submitStudentTest} from './lib/api';
import type {StudentTest,TestAttemptResult,TestAttemptStart} from './lib/api';

export default function StudentTests(){
 const [tests,setTests]=useState<StudentTest[]>([]);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState('');
 const [subjectFilter,setSubjectFilter]=useState('all');
 const [attempt,setAttempt]=useState<TestAttemptStart|null>(null);
 const [answers,setAnswers]=useState<Record<string,number>>({});
 const [result,setResult]=useState<TestAttemptResult|null>(null);
 const [busy,setBusy]=useState(false);
 const [startedAt,setStartedAt]=useState<number|null>(null);
 const [serverTimeOffset,setServerTimeOffset]=useState(0);
 const [now,setNow]=useState(Date.now());
 const autoSubmitStarted=useRef(false);

 async function load(){
  setLoading(true);setError('');
  try{setTests(await getStudentTests());}
  catch(e){setError(e instanceof Error?e.message:'Testlarni yuklash amalga oshmadi.');}
  finally{setLoading(false);}
 }
 useEffect(()=>{void load();},[]);
 useEffect(()=>{if(!attempt||result)return;const timer=window.setInterval(()=>setNow(Date.now()),1000);return()=>window.clearInterval(timer);},[attempt,result]);

 const subjects=useMemo(()=>Array.from(new Set(tests.map(test=>test.subjects?.name).filter((name):name is string=>Boolean(name)))),[tests]);
 const visibleTests=useMemo(()=>subjectFilter==='all'?tests:tests.filter(test=>test.subjects?.name===subjectFilter),[tests,subjectFilter]);
 const featuredTest=visibleTests[0]??null;
 const listedTests=featuredTest?visibleTests.slice(1):[];
 const elapsed=startedAt?Math.max(0,Math.floor((now+serverTimeOffset-startedAt)/1000)):0;
 const remainingSeconds=attempt?.durationSeconds&&attempt.durationSeconds>0?Math.max(0,attempt.durationSeconds-elapsed):null;
 const timerValue=remainingSeconds??elapsed;
 const timerLabel=remainingSeconds===null?'O‘tgan vaqt':'Qolgan vaqt';

 async function begin(test:StudentTest){
  setBusy(true);setError('');
  try{
   const data=await startStudentTest(test.id);
   if(!data.questions?.length)throw new Error('Bu testda savollar topilmadi. Administratorga xabar bering.');
   autoSubmitStarted.current=false;setAttempt(data);setAnswers({});setResult(null);
   setStartedAt(Date.parse(data.startedAt)||Date.now());
   setServerTimeOffset(Date.parse(data.serverNow)-Date.now());
  }catch(e){setError(e instanceof Error?e.message:'Testni boshlash amalga oshmadi.');}
  finally{setBusy(false);}
 }
 async function finish(){
  if(!attempt||busy)return;
  setBusy(true);setError('');
  try{
   const payload=Object.entries(answers).map(([questionId,selectedOptionIndex])=>({questionId,selectedOptionIndex}));
   const submitted=await submitStudentTest(attempt.attemptId,payload);
   if('expired' in submitted){setAttempt(null);setStartedAt(null);await load();setError(submitted.message||'Ajratilgan vaqt tugadi. Urinish yopildi.');}
   else setResult(submitted);
  }catch(e){setError(e instanceof Error?e.message:'Test javoblarini yuborib bo‘lmadi.');}
  finally{setBusy(false);}
 }
 useEffect(()=>{if(!attempt||result||busy||remainingSeconds!==0||autoSubmitStarted.current)return;autoSubmitStarted.current=true;void finish();},[attempt,result,busy,remainingSeconds]);
 function reset(){setAttempt(null);setResult(null);setAnswers({});setStartedAt(null);autoSubmitStarted.current=false;void load();}

 if(result)return <section className="sub tests-page"><div className="test-result-card"><div className="test-result-icon"><Trophy size={34}/></div><small className="eyebrow">TEST NATIJASI</small><h1>{result.score}%</h1><p>{result.correctCount} ta to‘g‘ri / {result.totalQuestions} ta savol</p><div className="test-result-stats"><span><b>{result.rewardStars}</b><small>Yulduz</small></span><span><b>{result.correctCount}/{result.totalQuestions}</b><small>To‘g‘ri javob</small></span></div>{result.showAnswers&&result.answers?.length?<div className="test-answer-review">{result.answers.map((a,i)=><article key={a.questionId} className={a.isCorrect?'correct':'wrong'}><b>{i+1}. {a.isCorrect?'To‘g‘ri':'Noto‘g‘ri yoki javobsiz'}</b>{a.explanation&&<p>{a.explanation}</p>}</article>)}</div>:null}<button className="primary" onClick={reset}>Testlar ro‘yxatiga qaytish</button></div></section>;

 if(attempt)return <section className="sub tests-page"><div className="test-run-header"><button type="button" onClick={()=>{setAttempt(null);setStartedAt(null);}}><ArrowLeft size={17}/> Testlardan chiqish</button><span title={timerLabel}><Clock3 size={15}/> {timerLabel}: {Math.floor(timerValue/60)}:{String(timerValue%60).padStart(2,'0')}</span></div><div className="page-section-title"><div><small className="eyebrow">TEST TOPSHIRISH</small><h2>Savollar</h2></div><span className="section-count">{Object.keys(answers).length}/{attempt.questions.length}</span></div>{attempt.questions.map((q,i)=><article className="test-question-card" key={q.id}><small>SAVOL {i+1} / {attempt.questions.length}</small><h3>{q.question_text}</h3>{q.image_path&&<img src={q.image_path} alt="Savolga biriktirilgan rasm"/>}<div className="test-options">{q.options.map((option,index)=><label key={index} className={answers[q.id]===index?'chosen':''}><input type="radio" name={q.id} checked={answers[q.id]===index} onChange={()=>setAnswers(old=>({...old,[q.id]:index}))}/><span>{String.fromCharCode(65+index)}</span>{option}</label>)}</div></article>)}{error&&<p className="form-error" role="alert">{error}</p>}<button className="primary test-submit" disabled={busy} onClick={()=>void finish()}>{busy?<LoaderCircle className="admin-spin"/>:<Send size={17}/>} {busy?'Natija hisoblanmoqda…':'Javoblarni yuborish'}</button></section>;

 return <section className="sub tests-page">
  <div className="tests-screen-heading"><div><small className="eyebrow">BILIMINGIZNI SINANG</small><h1>Testlar</h1><p>O‘z sinfingiz va fanlaringiz bo‘yicha bilimlaringizni sinab ko‘ring.</p></div><button className="test-reload" type="button" onClick={()=>void load()} disabled={loading} aria-label="Testlarni yangilash"><RefreshCw size={16}/></button></div>
  {error&&<p className="form-error" role="alert">{error}</p>}
  {loading?<div className="empty-state-card"><LoaderCircle className="admin-spin"/> Testlar yuklanmoqda…</div>:tests.length===0?<div className="empty-state-card"><div className="empty-illustration"><Brain size={30}/></div><b>Hozircha faol testlar yo‘q</b><p>Administrator testlarni e’lon qilgach, ular sinfingiz bo‘yicha shu yerda ko‘rinadi.</p><button className="test-empty-retry" onClick={()=>void load()}>Qayta tekshirish</button></div>:<>
   {featuredTest&&<article className="tests-featured-card">
    <div className="tests-featured-top"><span className="tests-featured-tag">SINFINGIZ UCHUN</span><span className="tests-featured-reward"><Star size={14}/> +{featuredTest.reward_stars} yulduz</span></div>
    <h2>{featuredTest.title}</h2>
    <p>{featuredTest.description||'Bilimingizni sinab ko‘ring va natijangizni profilingizda kuzating.'}</p>
    <div className="tests-featured-meta"><span>{featuredTest.question_count} ta savol</span><i/> <span>{featuredTest.duration_seconds?Math.ceil(featuredTest.duration_seconds/60)+' daqiqa':'Vaqt cheklanmagan'}</span><i/> <span>{featuredTest.difficulty||'O‘rta daraja'}</span></div>
    <button type="button" disabled={busy} onClick={()=>void begin(featuredTest)}><Play size={15}/> Testni boshlash</button>
   </article>}
   <div className="tests-filter-heading"><div><small className="eyebrow">O‘ZINGIZGA MOSINI TANLANG</small><h2>Fanlar bo‘yicha testlar</h2></div><span>{visibleTests.length} ta</span></div>
   <div className="tests-filter-row" role="group" aria-label="Fan bo‘yicha saralash">
    <button type="button" className={subjectFilter==='all'?'active':''} onClick={()=>setSubjectFilter('all')}>Barchasi</button>
    {subjects.map(subject=><button type="button" key={subject} className={subjectFilter===subject?'active':''} onClick={()=>setSubjectFilter(subject)}>{subject}</button>)}
   </div>
   {listedTests.length>0?<div className="student-test-list">{listedTests.map(test=><article className="student-test-card tests-list-card" key={test.id}>
    <div className="student-test-icon"><Brain size={22}/></div>
    <div className="student-test-info">
     <small>{test.subjects?.name||'Umumiy fan'} · {test.class_name||'Sinfingiz'}</small>
     <b>{test.title}</b>
     <p>{test.description||'Bilimingizni sinab ko‘ring.'}</p>
     <span><Clock3 size={13}/>{test.question_count} savol · {test.duration_seconds?Math.ceil(test.duration_seconds/60)+' daqiqa':'Vaqt cheklanmagan'} <Medal size={13}/>{test.reward_stars} yulduz</span>
    </div>
    <button type="button" disabled={busy} onClick={()=>void begin(test)}><Play size={15}/> Boshlash</button>
   </article>)}</div>:visibleTests.length===1?<div className="tests-only-feature-note">Hozircha ushbu fan bo‘yicha bitta faol test mavjud.</div>:null}
  </>}
 </section>;
}
