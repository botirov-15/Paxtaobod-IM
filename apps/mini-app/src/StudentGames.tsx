import {lazy,Suspense,useEffect,useMemo,useState} from 'react';
import {ArrowLeft,Brain,Calculator,CheckCircle2,ChevronRight,Clock3,FlaskConical,Gamepad2,Globe2,Grid3X3,LoaderCircle,RefreshCw,Search,Star,Trophy,X,XCircle} from 'lucide-react';
import {finishStudentGame,getStudentGames,startStudentGame,getSocialOverview} from './lib/api';
import type {GameChallenge,GameResult,GameStart,StudentGame,GameDifficulty,SocialPerson} from './lib/api';
const StudentChess=lazy(()=>import('./StudentChess'));

const meta:Record<string,{description:string;icon:typeof Gamepad2;tag:string}>={
 chess:{description:'Paxtaobod AI bilan shaxmat partiyasi',icon:Gamepad2,tag:'SHAHMAT'},
 checkers:{description:'Shashka yurishlari va zarbalar',icon:Grid3X3,tag:'TAKTIKA'},
 sudoku:{description:'Raqamlar bilan mantiqiy mashq',icon:Grid3X3,tag:'MANTIQ'},
 math_challenge:{description:'Hisoblash tezligi va aniqligi',icon:Calculator,tag:'MATEMATIKA'},
 word_search:{description:'Harflar orasidan yashirin so‘zlar',icon:Search,tag:'DIQQAT'},
 logic_puzzle:{description:'Topqirlik va mantiqiy savollar',icon:Brain,tag:'MANTIQ'},
 geography_quiz:{description:'Dunyo geografiyasi bo‘yicha bilim',icon:Globe2,tag:'GEOGRAFIYA'},
 science_quiz:{description:'Tabiiy fanlar bo‘yicha bilim',icon:FlaskConical,tag:'FAN'}
};
const letter=(col:number)=>'abcdefgh'[col];
function Board({challenge,onChoose,selected,selectedFrom}:{challenge:GameChallenge;onChoose:(square:string)=>void;selected:string;selectedFrom:string}) {
 const rows=challenge.board??[];
 return <div className="tactic-board" role="group" aria-label="O‘yin doskasi">{rows.map((row,r)=><div className="tactic-row" key={r}>{row.map((piece,c)=>{const square=letter(c)+(8-r);return <button type="button" key={square} className={((r+c)%2?'dark':'light')+(selectedFrom===square?' from-picked':'')+(selected===square?' picked':'')} onClick={()=>onChoose(square)} aria-label={square+' '+(piece||'bo‘sh katak')}>{piece||' '}</button>;})}</div>)}</div>;
}
export default function StudentGames(){
 const [games,setGames]=useState<StudentGame[]>([]);const [onlineFriends,setOnlineFriends]=useState<SocialPerson[]>([]);const [loading,setLoading]=useState(true);const [error,setError]=useState('');
 const [active,setActive]=useState<GameStart|null>(null);const [selectedGame,setSelectedGame]=useState<StudentGame|null>(null);const [result,setResult]=useState<GameResult|null>(null);const [busy,setBusy]=useState(false);
 const [answers,setAnswers]=useState<Record<string,number>>({});const [sudoku,setSudoku]=useState<number[][]>([]);const [foundWords,setFoundWords]=useState<string[]>([]);const [foundPaths,setFoundPaths]=useState<{word:string;path:{r:number;c:number}[]}[]>([]);const [selectedPath,setSelectedPath]=useState<{r:number;c:number}[]>([]);const [selectedSquare,setSelectedSquare]=useState('');const [selectedFromSquare,setSelectedFromSquare]=useState('');
 async function load(){setLoading(true);setError('');try{setGames(await getStudentGames());}catch(e){setError(e instanceof Error?e.message:'O‘yinlar ro‘yxatini yuklash amalga oshmadi.');}finally{setLoading(false);}}
 useEffect(()=>{void load();},[]);
 useEffect(()=>{let live=true;const pull=async()=>{try{const social=await getSocialOverview();if(live)setOnlineFriends(social.friends.filter(person=>person.lastSeenAt&&Date.now()-new Date(person.lastSeenAt).getTime()<120000));}catch{}};void pull();const timer=window.setInterval(()=>void pull(),60000);return()=>{live=false;window.clearInterval(timer);};},[]);
 const challenge=active?.challenge;
 const blanks=useMemo(()=>challenge?.type==='sudoku'?(challenge.puzzle??[]).reduce((sum,row)=>sum+row.filter(v=>v===0).length,0):0,[challenge]);
 async function begin(game:StudentGame,difficulty:GameDifficulty='medium'){setBusy(true);setError('');setResult(null);setAnswers({});setFoundWords([]);setFoundPaths([]);setSelectedPath([]);setSelectedSquare('');setSelectedFromSquare('');try{const started=await startStudentGame(game.id,difficulty);setActive(started);setSelectedGame(null);if(started.challenge.type==='sudoku')setSudoku(started.challenge.puzzle!.map(row=>[...row]));}catch(e){setError(e instanceof Error?e.message:'O‘yinni boshlash amalga oshmadi.');}finally{setBusy(false);}}
 async function finish(submission:Record<string,unknown>){if(!active)return;setBusy(true);setError('');try{setResult(await finishStudentGame(active.sessionId,submission));}catch(e){setError(e instanceof Error?e.message:'Natijani saqlash amalga oshmadi.');}finally{setBusy(false);}}
 function selectWordLetter(r:number,c:number){
  if(!challenge?.words||foundWords.length===challenge.words.length)return;
  let nextPath:{r:number;c:number}[];
  if(selectedPath.length===0) nextPath=[{r,c}];
  else if(selectedPath.length===1){
   const dr=r-selectedPath[0].r,dc=c-selectedPath[0].c;
   nextPath=Math.max(Math.abs(dr),Math.abs(dc))===1?[...selectedPath,{r,c}]:[{r,c}];
  } else {
   const dr=selectedPath[1].r-selectedPath[0].r,dc=selectedPath[1].c-selectedPath[0].c;
   const last=selectedPath[selectedPath.length-1];
   nextPath=(r===last.r+dr&&c===last.c+dc)?[...selectedPath,{r,c}]:[{r,c}];
  }
  const word=nextPath.map(point=>challenge.grid?.[point.r]?.[point.c]??'').join('').toUpperCase();
  const reverse=word.split('').reverse().join('');
  const matched=challenge.words.find(target=>target.toUpperCase()===word||target.toUpperCase()===reverse);
  if(matched){setFoundWords(old=>old.includes(matched)?old:[...old,matched]);setFoundPaths(old=>old.some(item=>item.word===matched)?old:[...old,{word:matched,path:nextPath}]);setSelectedPath([]);return;}
  const possible=challenge.words.some(target=>target.toUpperCase().startsWith(word)||target.toUpperCase().endsWith(word)||target.toUpperCase().startsWith(reverse)||target.toUpperCase().endsWith(reverse));
  if(possible){setSelectedPath(nextPath);return;}
  setSelectedPath([{r,c}]);
 }
 function selectBoardSquare(square:string){
  if(!challenge?.board)return;
  const row=8-Number(square[1]),col=square.charCodeAt(0)-97;
  const piece=challenge.board[row]?.[col]??'';
  if(!selectedFromSquare){
   const expectedFrom=challenge.fromSquare?.toLowerCase();
   if(expectedFrom&&square.toLowerCase()!==expectedFrom){setError('Avval oq donani '+expectedFrom.toUpperCase()+' katagidan tanlang.');return;}
   if(piece==='○'){setSelectedFromSquare(square);setSelectedSquare('');setError('Endi yurish katagini tanlang.');}
   else setError('Avval oq donani tanlang.');
   return;
  }
  if(square===selectedFromSquare){setSelectedFromSquare('');setSelectedSquare('');setError('Donani tanlash bekor qilindi.');return;}
  if(piece==='○'&&!selectedSquare){setSelectedFromSquare(square);return;}
  setSelectedSquare(square);setError('');
 }
 function changeCell(r:number,c:number,value:string){const next=sudoku.map(row=>[...row]);next[r][c]=value===''?0:Math.max(1,Math.min(9,Number(value)||0));setSudoku(next);}
 const completed=result!==null;
 return <section className="sub games-page">
 {!active?<><div className="page-hero games-hero"><img className="page-hero-art" src="https://raw.githubusercontent.com/botirov-15/Paxtaobod-IM/main/talaba_o_yinlar/images/image_1.png" alt="" aria-hidden="true"/><span className="page-hero-icon"><Gamepad2 size={28}/></span><small className="eyebrow">MANTIQ VA TAFAKKUR</small><h1>Bilim va tafakkur o‘yinlari</h1><p>O‘ynang, bilimingizni sinang va natijangizga qarab yulduzlar to‘plang.</p><div className="page-hero-meta"><span><Gamepad2 size={14}/> {games.length} ta faol o‘yin</span><span><Star size={14}/> 15 gacha yulduz</span></div></div>
 <section className="game-friends-panel"><header><div><small className="eyebrow">BIRGA O‘YNANG</small><h2>Do‘stlar bilan o‘ynash</h2></div><span className="game-friends-online">{onlineFriends.length} onlayn</span></header><div className="game-friends-list">{onlineFriends.map(person=><article key={person.id}><span className="game-friend-avatar">{(person.firstName??'O')[0]}<i/></span><div><b>{[person.firstName,person.lastName].filter(Boolean).join(' ')||'O‘quvchi'}</b><small>@{person.nickname??'o‘quvchi'} · {person.className??'Sinf ko‘rsatilmagan'}</small></div><span className="game-friend-online">Onlayn</span></article>)}{!onlineFriends.length&&<p>Hozir onlayn do‘st yo‘q. Do‘stlaringiz Mini App’ni ochganda shu yerda ko‘rinadi.</p>}</div></section>
 <div className="games-heading"><div><small className="eyebrow">O‘YINLAR TO‘PLAMI</small><h2>O‘zingizga mosini tanlang</h2></div><button type="button" className="test-reload" onClick={()=>void load()} disabled={loading} aria-label="Ma’lumotlarni yangilash" title="Ma’lumotlarni yangilash"><RefreshCw size={15}/></button></div>
 {error&&<p className="form-error">{error}</p>}
 {loading ? (
  <div className="empty-state-card"><LoaderCircle className="admin-spin"/> O‘yinlar yuklanmoqda…</div>
 ) : games.length===0 ? (
  <div className="empty-state-card"><Gamepad2 size={30}/><b>Faol o‘yinlar topilmadi</b><p>Administrator o‘yinlarni faollashtirgach, ular shu yerda ko‘rinadi.</p></div>
 ) : (
  <div className="game-grid">
   {games.map(game=>{
    const m=meta[game.code]??{description:game.description??'Bilim va mantiq mashqi',icon:Gamepad2,tag:'O‘YIN'};
    const Icon=m.icon;
    return <button type="button" className="game-tile game-tile-active" key={game.id} disabled={busy} onClick={()=>setSelectedGame(game)}>
     <span className="game-tile-icon">{game.code==='chess'?<img className="game-tile-stitch-image" src="https://raw.githubusercontent.com/botirov-15/Paxtaobod-IM/main/talaba_o_yinlar/images/image_2.png" alt="Shaxmat doskasi"/>:<Icon size={23}/>}</span>
     <span className="game-tile-copy"><small>{m.tag}</small><b>{game.title}</b><em>{m.description}</em><span className="game-tile-reward"><Star size={13}/> {game.rewardStars} gacha yulduz</span></span>
     <ChevronRight className="game-tile-arrow" size={17}/>
    </button>;
   })}
  </div>
 )}
 {selectedGame ? (
  <div className="game-difficulty-overlay">
   <section className="game-difficulty-panel">
    <button type="button" className="game-difficulty-close" aria-label="Yopish" title="Yopish" onClick={()=>setSelectedGame(null)}><X size={18}/></button>
    <small className="eyebrow">O‘YIN DARAJASI</small>
    <h2>{selectedGame.title}</h2>
    <p>Darajani tanlang. Qiyinlik oshgani sari yulduz mukofoti ham oshadi.</p>
    <div className="game-difficulty-options">
     <button type="button" disabled={busy} onClick={()=>void begin(selectedGame,'easy')}><span>Oson</span><b><Star size={14}/> {selectedGame.difficultyRewards.easy}</b><small>5 ta savol yoki yengil topshiriq</small></button>
     <button type="button" disabled={busy} onClick={()=>void begin(selectedGame,'medium')}><span>O‘rtacha</span><b><Star size={14}/> {selectedGame.difficultyRewards.medium}</b><small>Muvozanatli topshiriq</small></button>
     <button type="button" disabled={busy} onClick={()=>void begin(selectedGame,'hard')}><span>Qiyin</span><b><Star size={14}/> {selectedGame.difficultyRewards.hard}</b><small>Ko‘proq savol, yuqoriroq mukofot</small></button>
    </div>
    <small className="game-daily-note">Savol tanlovi har kuni yangilanadi. O‘yin urinishlari cheklanmagan.</small>
   </section>
  </div>
 ) : null}</>
 :<><div className="game-play-top"><button type="button" className="game-back" onClick={()=>{setActive(null);setResult(null);setError('');}}><ArrowLeft size={17}/> O‘yinlar</button><span><Clock3 size={14}/> {active.difficulty==='hard'?'Qiyin':active.difficulty==='easy'?'Oson':'O‘rtacha'} daraja · {active.rewardStars} ★ gacha</span></div>
 <div className="game-play-title"><small className="eyebrow">{meta[active.game.code]?.tag??'O‘YIN'}</small><h1>{active.game.title}</h1><p>{challenge?.instructions}</p></div>
 {error&&<p className="form-error">{error}</p>}
 {!completed&&challenge?.type==='chess'&&<Suspense fallback={<div className="empty-state-card">Shaxmat doskasi yuklanmoqda…</div>}><StudentChess difficulty={active.difficulty} startFen={challenge.startFen} onFinish={(pgn)=>finish({pgn})}/></Suspense>}
 {!completed&&challenge?.type==='quiz'||!completed&&challenge?.type==='math'?<div className="game-quiz">{challenge.questions?.map((q,i)=><article className="game-question" key={q.id}><div className="game-question-meta"><small>SAVOL {i+1} / {challenge.questions?.length}</small><span>{answers[q.id]!==undefined?'Javob belgilandi':'Javob kutilmoqda'}</span></div><h3>{q.question}</h3><div className="game-options">{q.options.map((option,index)=><label className={answers[q.id]===index?'chosen':''} key={index}><input type="radio" name={q.id} checked={answers[q.id]===index} onChange={()=>setAnswers(old=>({...old,[q.id]:index}))}/><span>{String.fromCharCode(65+index)}</span>{option}</label>)}</div></article>)}<button type="button" className="primary game-submit" disabled={busy||Object.keys(answers).length===0} onClick={()=>void finish({answers:Object.entries(answers).map(([questionId,selectedOptionIndex])=>({questionId,selectedOptionIndex}))})}>{busy?<LoaderCircle className="admin-spin"/>:<CheckCircle2 size={17}/>} Javoblarni tekshirish</button></div>:null}
 { !completed&&challenge?.type==='sudoku'&&<div className="sudoku-wrap"><div className="sudoku-meta"><span>{blanks} ta bo‘sh katak</span><span>1 dan 9 gacha</span></div><div className="sudoku-grid">{sudoku.map((row,r)=>row.map((value,c)=><input key={r+'-'+c} aria-label={(r+1)+'-qator '+(c+1)+'-ustun'} className={(r%3===2&&r!==8?'block-bottom ':'')+(c%3===2&&c!==8?'block-right ':'')+(challenge.puzzle?.[r][c]?'given':'editable')} type="text" inputMode="numeric" pattern="[1-9]?" maxLength={1} value={value===0?'':String(value)} disabled={challenge.puzzle?.[r][c]!==0} onChange={e=>changeCell(r,c,e.target.value.replace(/[^1-9]/g,''))}/>))}</div><button type="button" className="primary game-submit" disabled={busy||sudoku.length!==9} onClick={()=>void finish({grid:sudoku})}>{busy?<LoaderCircle className="admin-spin"/>:<CheckCircle2 size={17}/>} Sudoku javobini tekshirish</button></div>}
 { !completed&&challenge?.type==='word_search'&&<div className="word-game"><p className="word-current">Tanlangan harflar: <b>{selectedPath.map(point=>challenge.grid?.[point.r]?.[point.c]??'').join('')||'—'}</b><button type="button" aria-label="Tanlangan harflarni tozalash" title="Tanlangan harflarni tozalash" onClick={()=>setSelectedPath([])}><X size={14}/></button></p><div className="word-grid">{challenge.grid?.flatMap((row,r)=>row.map((cell,c)=><button type="button" key={r+'-'+c} className={selectedPath.some(point=>point.r===r&&point.c===c)?'selected':''} onClick={()=>selectWordLetter(r,c)} disabled={foundWords.length===challenge.words?.length}>{cell}</button>))}</div><h3>Topilishi kerak bo‘lgan so‘zlar</h3><div className="word-list">{challenge.words?.map(word=><span key={word} className={foundWords.includes(word)?'found':''}>{word}{foundWords.includes(word)&&<CheckCircle2 size={14}/>}</span>)}</div><p className="word-progress">{foundWords.length} / {challenge.words?.length??0} ta so‘z topildi</p><button type="button" className="primary game-submit" disabled={busy||foundWords.length===0} onClick={()=>void finish({foundPaths})}>{busy?<LoaderCircle className="admin-spin"/>:<CheckCircle2 size={17}/>} Natijani tekshirish</button></div>}
 { !completed&&challenge?.type==='board_puzzle'&&<div className="tactic-game"><p className="tactic-prompt">{challenge.prompt}</p><Board challenge={challenge} selected={selectedSquare} selectedFrom={selectedFromSquare} onChoose={selectBoardSquare}/><div className="tactic-coordinates"><span>a</span><span>b</span><span>c</span><span>d</span><span>e</span><span>f</span><span>g</span><span>h</span></div><p className="tactic-hint">Avval oq donani, keyin yurish katagini tanlang. Tanlangan donangiz sariq bilan belgilanadi.</p><button type="button" className="primary game-submit" disabled={busy||!selectedFromSquare||!selectedSquare} onClick={()=>void finish({fromSquare:selectedFromSquare,selectedSquare})}>{busy?<LoaderCircle className="admin-spin"/>:<CheckCircle2 size={17}/>} Yurishni tekshirish</button></div>}
 {completed&&<div className="game-result"><div className="game-result-medal"><Trophy size={32}/></div><small className="eyebrow">O‘YIN YAKUNLANDI</small><h2>{result.score>=80?'Ajoyib natija!':result.score>=50?'Yaxshi harakat!':'Yana bir bor urinib ko‘ring'}</h2><strong>{result.score}%</strong><div className="game-result-stats"><span><b>{result.correctCount}/{result.totalCount}</b><small>To‘g‘ri javob</small></span><span><b><Star size={16}/> {result.rewardStars}</b><small>Yulduz</small></span></div>
 {result.review?.answers&&<div className="game-review">{result.review.answers.map((a,i)=><article key={a.questionId} className={a.isCorrect?'right':'wrong'}>{a.isCorrect?<CheckCircle2 size={16}/>:<XCircle size={16}/>}<div><b>{i+1}. {a.isCorrect?'To‘g‘ri':'Noto‘g‘ri'}</b><p>{a.explanation}</p></div></article>)}</div>}
 {result.review?.correctCells!==undefined&&<p className="game-feedback">{result.review.correctCells} ta bo‘sh katak to‘g‘ri to‘ldirildi.</p>}
 {result.review?.words&&<p className="game-feedback">{result.review.foundWords?.length??0} / {result.review.words.length} ta so‘z topildi.</p>}
 {result.review?.correctSquare&&<p className="game-feedback">To‘g‘ri katak: <b>{result.review.correctSquare}</b></p>}
 {result.review?.outcome&&<p className="game-feedback">{result.review.outcome==='win'?'Shaxmatda g‘alaba!':result.review.outcome==='draw'?'Partiya durang bilan tugadi.':'Bu safar AI g‘alaba qildi. Keyingi partiyada yana urinib ko‘ring.'}</p>}
 <button type="button" className="primary" onClick={()=>{setActive(null);setResult(null);void load();}}>Boshqa o‘yinni tanlash</button><button type="button" className="game-again" onClick={()=>void begin(games.find(g=>g.id===active.game.id)??{id:active.game.id,code:active.game.code,title:active.game.title,description:'',iconPath:null,rewardStars:15,difficultyRewards:{easy:5,medium:10,hard:15}},active.difficulty)}>Qayta o‘ynash</button></div>}
 </>}
 </section>;
}
