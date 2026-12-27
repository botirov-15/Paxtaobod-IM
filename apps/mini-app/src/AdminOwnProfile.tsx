import {useEffect,useState} from 'react';
import type {FormEvent} from 'react';
import {Award,LoaderCircle,LogOut,Save,ShieldCheck,UserRound} from 'lucide-react';
import {getAdminOwnProfile,updateAdminOwnProfile} from './lib/api';
import type {AdminOwnProfile,AppUser} from './lib/api';

export default function AdminOwnProfilePanel({role,currentUser,onLogout}:{role:string;currentUser:AppUser|null;onLogout:()=>void}){
 const [profile,setProfile]=useState<AdminOwnProfile|null>(null);
 const [firstName,setFirstName]=useState(currentUser?.firstName??'');
 const [lastName,setLastName]=useState(currentUser?.lastName??'');
 const [subject,setSubject]=useState('');
 const [loading,setLoading]=useState(true),[saving,setSaving]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 async function load(){setLoading(true);setError('');try{const data=await getAdminOwnProfile();setProfile(data);setFirstName(data.firstName??'');setLastName(data.lastName??'');setSubject(data.subject??'');}catch(e){setError(e instanceof Error?e.message:'Profil ma’lumotlari yuklanmadi.');}finally{setLoading(false);}}
 useEffect(()=>{void load();},[currentUser?.id]);
 async function save(e:FormEvent){e.preventDefault();setSaving(true);setError('');setNotice('');try{const result=await updateAdminOwnProfile({firstName,lastName,subject});setProfile(result.profile);setNotice('Profil ma’lumotlari saqlandi.');}catch(e){setError(e instanceof Error?e.message:'Profilni saqlash amalga oshmadi.');}finally{setSaving(false);}}
 return <section className="admin-panel-card admin-own-profile">
  <div className="admin-own-profile-hero"><span><UserRound size={30}/></span><div><small>SHAXSIY ADMINISTRATOR KABINETI</small><h2>{[profile?.firstName,profile?.lastName].filter(Boolean).join(' ')||'Administrator'}</h2><p>@{profile?.nickname||'telegram-admin'} · {role.replaceAll('_',' ')}</p></div><ShieldCheck size={24}/></div>
  {loading?<div className="admin-loading"><LoaderCircle className="admin-spin"/> Profil yuklanmoqda…</div>:<form className="admin-news-form" onSubmit={save}>
   {error&&<p className="admin-error" role="alert">{error}</p>}{notice&&<p className="admin-live-note" role="status">{notice}</p>}
   <label>Ism<input value={firstName} onChange={e=>setFirstName(e.target.value)} maxLength={60} required placeholder="Ismingiz"/></label>
   <label>Familiya<input value={lastName} onChange={e=>setLastName(e.target.value)} maxLength={60} required placeholder="Familiyangiz"/></label>
   <label>Fan<input value={subject} onChange={e=>setSubject(e.target.value)} maxLength={80} required placeholder="Masalan: Matematika"/></label>
   <div className="admin-own-profile-grid"><article><small>Hisob turi</small><b>Administrator</b></article><article><small>Ruxsat darajasi</small><b>{role.replaceAll('_',' ')}</b></article><article><small>Telegram</small><b>{profile?.telegramUsername?('@'+profile.telegramUsername):'Ulangan'}</b></article><article><small>Fan</small><b>{subject||'Kiritilmagan'}</b></article></div>
   <div className="admin-own-profile-note"><Award size={18}/><span>Bu yerda faqat o‘z ismingiz, familiyangiz va faningizni o‘zgartira olasiz. Rol va ruxsatlarni faqat Super Admin boshqaradi.</span></div>
   <button type="submit" className="admin-own-logout" disabled={saving||!firstName.trim()||!lastName.trim()||!subject.trim()}><Save size={16}/>{saving?'Saqlanmoqda…':'Profilni saqlash'}</button>
  </form>}
  <button type="button" className="admin-own-logout" onClick={onLogout}><LogOut size={16}/> Administrator hisobidan chiqish</button>
 </section>;
}
