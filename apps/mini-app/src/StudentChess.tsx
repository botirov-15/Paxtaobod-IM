import {useEffect,useMemo,useRef,useState} from 'react';
import {Chess,type Square} from 'chess.js';
import {Bot,CheckCircle2,Clock3,LoaderCircle,Trophy} from 'lucide-react';
import type {GameDifficulty} from './lib/api';

type MoveInput={from:Square;to:Square;promotion?:'q'|'r'|'b'|'n'};
type MoveData=MoveInput&{captured?:string;color:'w'|'b';san:string};
const glyph:Record<string,string>={wp:'♙',wn:'♘',wb:'♗',wr:'♖',wq:'♕',wk:'♔',bp:'♟',bn:'♞',bb:'♝',br:'♜',bq:'♛',bk:'♚'};
const values:Record<string,number>={p:100,n:320,b:330,r:500,q:900,k:20000};
const formatTime=(seconds:number)=>String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');

function applyMove(game:Chess,move:MoveInput){game.move({from:move.from,to:move.to,...(move.promotion?{promotion:move.promotion}:{})});}
function evaluate(game:Chess){
 if(game.isCheckmate())return game.turn()==='w'?100000:-100000;
 if(game.isDraw())return 0;
 let score=0;
 for(const row of game.board())for(const piece of row)if(piece)score+=(piece.color==='b'?1:-1)*(values[piece.type]??0);
 return score;
}
function chooseAiMove(game:Chess,difficulty:GameDifficulty):MoveData|null{
 const moves=game.moves({verbose:true}) as unknown as MoveData[];
 if(!moves.length)return null;
 if(difficulty==='easy')return moves[Math.floor(Math.random()*moves.length)]??null;
 const ranked=moves.map(move=>{
  const next=new Chess(game.fen());
  applyMove(next,move);
  let score=evaluate(next)+(move.captured?65:0)+(move.promotion?500:0);
  if(difficulty==='hard'&&!next.isGameOver()){
   const replies=next.moves({verbose:true}) as unknown as MoveData[];
   if(replies.length){
    let worst=Infinity;
    for(const reply of replies){
     const after=new Chess(next.fen());
     applyMove(after,reply);
     worst=Math.min(worst,evaluate(after));
    }
    score=worst+(move.captured?65:0)+(move.promotion?500:0);
   }
  }
  return {move,score};
 });
 const best=Math.max(...ranked.map(item=>item.score));
 const pool=difficulty==='medium'?ranked.filter(item=>item.score>=best-90):ranked.filter(item=>item.score===best);
 return pool[Math.floor(Math.random()*pool.length)]?.move??moves[0];
}

export default function StudentChess({difficulty,startFen,onFinish}:{difficulty:GameDifficulty;startFen?:string;onFinish:(pgn:string)=>Promise<void>}){
 const gameRef=useRef<Chess>(new Chess(startFen));
 const aiTimer=useRef<number|undefined>(undefined);
 const [fen,setFen]=useState(gameRef.current.fen());
 const [selected,setSelected]=useState<Square|null>(null);
 const [targets,setTargets]=useState<Square[]>([]);
 const [status,setStatus]=useState('Sizning navbatingiz');
 const [thinking,setThinking]=useState(false);
 const [finished,setFinished]=useState(false);
 const [saving,setSaving]=useState(false);
 const [pgn,setPgn]=useState('');
 const [history,setHistory]=useState<string[]>([]);
 const [startedAt]=useState(Date.now());
 const [now,setNow]=useState(Date.now());
 useEffect(()=>{const timer=window.setInterval(()=>setNow(Date.now()),1000);return()=>window.clearInterval(timer);},[]);
 useEffect(()=>()=>{if(aiTimer.current!==undefined)window.clearTimeout(aiTimer.current);},[]);
 const game=gameRef.current;
 const board=useMemo(()=>{void fen;return game.board();},[fen]);
 const verboseHistory=useMemo(()=>game.history({verbose:true}) as unknown as MoveData[],[fen]);
 const capturedByWhite=verboseHistory.filter(move=>move.color==='w'&&move.captured).map(move=>glyph['b'+move.captured]).join(' ')||'—';
 const capturedByBlack=verboseHistory.filter(move=>move.color==='b'&&move.captured).map(move=>glyph['w'+move.captured]).join(' ')||'—';
 const elapsed=Math.max(0,Math.floor((now-startedAt)/1000));
 function sync(next:Chess){
  setFen(next.fen());setPgn(next.pgn());setHistory(next.history());
  if(next.isCheckmate()){setFinished(true);setStatus(next.turn()==='b'?'Mat! Siz g‘alaba qozondingiz.':'Mat. Paxtaobod AI g‘alaba qildi.');}
  else if(next.isDraw()){setFinished(true);setStatus('Partiya durang bilan yakunlandi.');}
  else setStatus(next.isCheck()?(next.turn()==='w'?'Shoh! Qirolingiz hujum ostida.':'AI shoh ostida.'):(next.turn()==='w'?'Sizning navbatingiz':'AI navbati'));
 }
 function selectSquare(square:Square){
  if(finished||thinking||saving||game.turn()!=='w')return;
  const piece=game.get(square);
  if(!selected){
   if(piece?.color==='w'){setSelected(square);setTargets((game.moves({square,verbose:true}) as unknown as MoveData[]).map(move=>move.to));}
   else setStatus('Avval oq donalardan birini tanlang.');
   return;
  }
  if(square===selected){setSelected(null);setTargets([]);return;}
  const legal=targets.includes(square);
  if(!legal&&piece?.color==='w'){setSelected(square);setTargets((game.moves({square,verbose:true}) as unknown as MoveData[]).map(move=>move.to));return;}
  if(!legal){setStatus('Bu yurish shaxmat qoidalariga mos emas.');return;}
  try{
   const movingPiece=game.get(selected);
   applyMove(game,{from:selected,to:square,promotion:movingPiece?.type==='p'&&(square.endsWith('8')||square.endsWith('1'))?'q':undefined});
   setSelected(null);setTargets([]);sync(game);
   if(game.isGameOver())return;
   setThinking(true);setStatus('Paxtaobod AI o‘ylamoqda…');
   aiTimer.current=window.setTimeout(()=>{
    if(gameRef.current!==game)return;
    const aiMove=chooseAiMove(game,difficulty);
    if(aiMove)applyMove(game,aiMove);
    setThinking(false);sync(game);
   },420);
  }catch{setStatus('Yurish amalga oshmadi. Donani qayta tanlang.');setSelected(null);setTargets([]);}
 }
 async function saveResult(){
  if(!finished||!pgn||saving)return;
  setSaving(true);
  try{await onFinish(pgn);}finally{setSaving(false);}
 }
 const recentMoves=history.slice(-8).join(' · ')||'Birinchi yurishni boshlang';
 return <section className="chess-match" aria-label="Paxtaobod AI bilan shaxmat">
  <header className="chess-opponent-card"><span className="chess-ai-avatar"><Bot size={21}/></span><div className="chess-opponent-copy"><b>Paxtaobod AI</b><small>Olingan donalar: {capturedByWhite}</small></div><span className="chess-clock"><Clock3 size={13}/> {formatTime(elapsed)}</span></header>
  <div className="chess-board-shell"><div className="chess-board" role="group" aria-label="Shaxmat doskasi">
   {board.map((row,r)=><div className="chess-row" key={r}>{row.map((piece,c)=>{
    const square=(String.fromCharCode(97+c)+(8-r)) as Square;
    const isTarget=targets.includes(square);
    const isCapture=isTarget&&Boolean(piece);
    return <button type="button" key={square} aria-label={square+' '+(piece?glyph[piece.color+piece.type]:'bo‘sh katak')} className={'chess-square '+((r+c)%2===0?'light':'dark')+(selected===square?' selected':'')+(isTarget?(isCapture?' capture-target':' target'):'')} onClick={()=>selectSquare(square)}>{piece?glyph[piece.color+piece.type]:null}</button>;
   })}</div>)}
  </div></div>
  <footer className="chess-player-card"><span className="chess-ai-avatar"><Trophy size={19}/></span><div className="chess-player-copy"><b>Siz (oq donalar)</b><small>{thinking?'Navbat AI’da':status} · Olingan donalar: {capturedByBlack}</small></div><span className="chess-clock">{formatTime(elapsed)}</span></footer>
  <p className="chess-status" role="status">{thinking?'Robot javob yurishini tanlamoqda…':status}</p>
  <div className="chess-move-history"><b>Yurishlar:</b> {recentMoves}</div>
  {finished&&<button type="button" className="chess-save-result" disabled={saving} onClick={()=>void saveResult()}>{saving?<LoaderCircle className="admin-spin" size={16}/>:<CheckCircle2 size={16}/>} Natijani saqlash</button>}
 </section>;
}
