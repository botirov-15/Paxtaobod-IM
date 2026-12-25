import {useEffect,useMemo,useState} from 'react';
import {ArrowLeft,Save,Upload} from 'lucide-react';
import type {FormEvent} from 'react';
import type {StudentProfileSummary} from './lib/api';
import {updateStudentProfile} from './lib/api';

type Theme='emerald'|'gold'|'classic';
export default function StudentProfileSettings({profile,onBack,onSaved}:{profile:StudentProfileSummary;onBack:()=>void;onSaved:()=>Promise<void>}){
 const [nickname,setNickname]=useState(profile.profile.nickname??'');
 const [bio,setBio]=useState(profile.profile.bio??'');
 const [theme,setTheme]=useState<Theme>(profile.profile.profileTheme??'emerald');
 const [selectedBadges,setSelectedBadges]=useState<string[]>(profile.profile.selectedBadges??[]);
 const [file,setFile]=useState<File|null>(null);
 const [preview,setPreview]=useState(profile.profile.avatarUrl??'');
 const [removeAvatar,setRemoveAvatar]=useState(false);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const badges=useMemo(()=>profile.achievements.filter(item=>item.achievement).map(item=>({id:item.id,title:item.achievement!.title})),[profile.achievements]);
 useEffect(()=>{if(!file)return;const url=URL.createObjectURL(file);setPreview(url);return()=>URL.revokeObjectURL(url);},[file]);
 function toggleBadge(id:string){setSelectedBadges(current=>current.includes(id)?current.filter(x=>x!==id):current.length>=3?current:[...current,id]);}
 async function submit(event:FormEvent){
  event.preventDefault();setBusy(true);setError('');
  try{
   let avatarBase64:string|undefined;
   if(file)avatarBase64=await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>{const value=String(reader.result??'');resolve(value.includes(',')?value.split(',')[1]:value);};reader.onerror=()=>reject(new Error('Rasmni o‘qib bo‘lmadi.'));reader.readAsDataURL(file);});
   await updateStudentProfile({nickname,bio,profileTheme:theme,selectedBadges,...(avatarBase64?{avatarBase64,avatarMimeType:file?.type}:{}),removeAvatar});
   await onSaved();
  }catch(e){setError(e instanceof Error?e.message:'Profilni saqlash amalga oshmadi.');}
  finally{setBusy(false);}
 }
 return <section className="profile-settings-page">
  <header className="profile-settings-header"><button type="button" onClick={onBack}><ArrowLeft size={16}/> Profil</button><h2>Profilni sozlash</h2><span>Ko‘rish</span></header>
  <div className="profile-settings-cover"><img src="https://raw.githubusercontent.com/botirov-15/Paxtaobod-IM/main/talaba_profilni_sozlash/images/image_1.png" alt="Profil muqovasi"/></div>
  <form onSubmit={submit}>
   <section className="profile-settings-card profile-avatar-settings">
    <div className="profile-settings-avatar">{preview&&!removeAvatar?<img src={preview} alt="Profil rasmi"/>:<span>{(profile.profile.firstName??'O')[0]}{(profile.profile.lastName??'')[0]}</span>}</div>
    <div className="profile-avatar-copy"><b>Profil rasmi</b><small>JPG, PNG yoki WebP · 2 MB gacha</small></div>
    <label className="profile-upload-button"><Upload size={14}/> Yuklash<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>{const next=e.target.files?.[0]??null;if(next&&next.size>2*1024*1024){setError('Rasm hajmi 2 MB dan oshmasligi kerak.');return;}setFile(next);setRemoveAvatar(false);setError('');}}/></label>
    <button type="button" className="profile-remove-avatar" onClick={()=>{setFile(null);setPreview('');setRemoveAvatar(true);}}>O‘chirish</button>
   </section>
   <section className="profile-settings-card"><h3>Ko‘rinish va bezaklar</h3><label className="profile-settings-label">Profil mavzusi</label><div className="profile-theme-options">
    {([['emerald','Zumrad'],['gold','Oltin'],['classic','Klassik']] as [Theme,string][]).map(([value,label])=><button key={value} type="button" className={'profile-theme-choice '+value+(theme===value?' active':'')} onClick={()=>setTheme(value)}>{label}</button>)}
   </div><label className="profile-settings-label">Tanlangan yutuqlar (3 tagacha)</label><div className="profile-badge-options">{badges.length?badges.map(badge=><button key={badge.id} type="button" className={selectedBadges.includes(badge.id)?'active':''} onClick={()=>toggleBadge(badge.id)}>{badge.title}</button>):<small>Hozircha tanlash uchun yutuqlar yo‘q.</small>}</div></section>
   <section className="profile-settings-card"><h3>Shaxsiy ma’lumotlar</h3><label className="profile-settings-label" htmlFor="profile-nickname">Taxallus</label><input id="profile-nickname" value={nickname} onChange={e=>setNickname(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g,''))} minLength={3} maxLength={24} required/><label className="profile-settings-label" htmlFor="profile-bio">Profil tavsifi</label><textarea id="profile-bio" value={bio} onChange={e=>setBio(e.target.value.slice(0,160))} rows={3} maxLength={160} placeholder="O‘zingiz haqingizda qisqacha yozing…"/><small className="profile-bio-counter">{bio.length}/160</small><p className="profile-settings-note">Rasmiy ism, familiya va sinfni o‘zgartirish uchun administrator tasdig‘i talab qilinadi.</p></section>
   {error&&<p className="form-error" role="alert">{error}</p>}
   <button type="submit" className="profile-save-button" disabled={busy}><Save size={16}/>{busy?'Saqlanmoqda…':'O‘zgarishlarni saqlash'}</button>
  </form>
 </section>;
}
