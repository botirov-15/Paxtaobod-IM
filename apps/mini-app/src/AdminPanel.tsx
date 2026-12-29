import { useCallback, useEffect, useState } from 'react';
import AdminSupport from './AdminSupport';
import AdminStudentChat from './AdminStudentChat';
import AdminOwnProfilePanel from './AdminOwnProfile';
import AdminStudentPosts from './AdminStudentPosts';
import AdminColleagueChat from './AdminColleagueChat';
import AdminZakovat from './AdminZakovat';
import AdminModeration from './AdminModeration';
import type { FormEvent } from 'react';
import type { AdminOverview, AdminStudent, AdminClass, AdminRegistrationRequest, AdminAccessRequest, AdminRoleOption, AdminGame, AdminBook, AdminTest, AdminSubject, AdminMediaFile, AdminSettings, AdminAccount, SchoolNews, NewsMediaItem, AppUser, ManagedSubject, StudentNotification, AdminClassInsight, AdminSubjectInsight, AdminStudentProfileInsights } from './lib/api';
import {
  Activity, BookOpen, Brain, ChartNoAxesCombined, CheckCircle2, ChevronRight,
  FileImage, ImagePlus, Gamepad2, GraduationCap, LayoutDashboard, LoaderCircle,
  Plus, RefreshCw, Search, Settings2, ShieldCheck, Users, UserRound, Star,
  XCircle, Headset, Trash2, Bell
} from 'lucide-react';
import {
  createAdminClass, getAdminClasses, getAdminSubjects, getAdminClassInsights, getAdminSubjectInsights, createAdminSubject, toggleAdminSubject, getAdminOverview, getAdminMedia, getAdminSettings, updateAdminSettings, getAdminAccounts, revokeAdminAccount, updateAdminPermissions, getAdminStudents, getAdminStudentProfileInsights, setAdminStudentAccess, forceLogoutAdminStudent,
  toggleAdminClass, getAdminNews, createAdminNews, uploadAdminNewsMedia, publishAdminNews, getAdminRegistrationRequests, reviewAdminRegistration, getAdminAccessRequests, reviewAdminAccessRequest, getAdminGames, toggleAdminGame, updateAdminGameRewards, getAdminBooks, createAdminBook, publishAdminBook, getAdminTests, getAdminTestClasses, getAdminTestSubjects, createAdminTest, publishAdminTest, deleteAdminTest, deleteAdminNews, getAdminNotifications, markAdminNotificationsRead, dismissAdminNotification
} from './lib/api';

type Section = 'overview' | 'students' | 'student-posts' | 'zakovat' | 'registration' | 'classes' | 'content' | 'games' | 'moderation' | 'support' | 'analytics' | 'admins' | 'media' | 'settings' | 'staff-chat' | 'profile';

const navigation: { id: Section; label: string; group: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Boshqaruv paneli', group: 'ASOSIY', icon: LayoutDashboard },
  { id: 'students', label: 'O‘quvchilar', group: 'ASOSIY', icon: Users },
  { id: 'registration', label: 'Ro‘yxatdan o‘tish arizalari', group: 'ASOSIY', icon: CheckCircle2 },
  { id: 'student-posts', label: 'O‘quvchilar postlari', group: 'ASOSIY', icon: ImagePlus },
  { id: 'classes', label: 'Sinflar va fanlar', group: 'ASOSIY', icon: GraduationCap },
  { id: 'content', label: 'Kitoblar, testlar va yangiliklar', group: 'TA’LIM', icon: BookOpen },
  { id: 'games', label: 'O‘yinlar boshqaruvi', group: 'TA’LIM', icon: Gamepad2 },
  { id: 'zakovat', label: 'Zakovat boshqaruvi', group: 'TA’LIM', icon: Brain },
  { id: 'moderation', label: 'Moderatsiya', group: 'NAZORAT', icon: ShieldCheck },
  { id: 'support', label: 'O‘quvchi murojaatlari', group: 'NAZORAT', icon: Headset },
  { id: 'analytics', label: 'Statistika va tahlil', group: 'NAZORAT', icon: ChartNoAxesCombined },
  { id: 'admins', label: 'Administratorlar', group: 'TIZIM', icon: ShieldCheck },
  { id: 'media', label: 'Fayllar va media', group: 'TIZIM', icon: FileImage },
  { id: 'settings', label: 'Tizim sozlamalari', group: 'TIZIM', icon: Settings2 },
  { id: 'staff-chat', label: 'Adminlar bilan chat', group: 'TIZIM', icon: Headset },
  { id: 'profile', label: 'Mening profilim', group: 'TIZIM', icon: UserRound },
];

const helperPermissionOptions = [
  {value:'students',label:'O‘quvchilar'},
  {value:'classes',label:'Sinflar'},
  {value:'registration',label:'Ro‘yxatdan o‘tish arizalari'},
  {value:'books',label:'Kitoblar'},
  {value:'tests',label:'Testlar'},
  {value:'news',label:'Yangiliklar'},
  {value:'games',label:'O‘yinlar'},
  {value:'zakovat',label:'Zakovat'},
  {value:'moderation',label:'Moderatsiya'},
  {value:'support',label:'Murojaatlar'},
  {value:'notifications',label:'Bildirishnomalar va adminlar bilan chat'},
  {value:'analytics',label:'Tahlil'}
] as const;

const labels: Record<Section, string> = {
  overview: 'Boshqaruv paneli', students: 'O‘quvchilar', 'student-posts': 'O‘quvchilar postlari', zakovat: 'Zakovat boshqaruvi', registration: 'Ro‘yxatdan o‘tish arizalari', classes: 'Sinflar va fanlar',
  content: 'Kontent boshqaruvi', games: 'O‘yinlar boshqaruvi',
  moderation: 'Moderatsiya', support: 'O‘quvchi murojaatlari', analytics: 'Statistika va tahlil', admins: 'Administratorlar',
  media: 'Fayllar va media', settings: 'Tizim sozlamalari', 'staff-chat': 'Adminlar bilan chat', profile: 'Administrator profili'
};

function EmptyState({ title, text }: { title: string; text: string }) {
  return <div className="admin-empty-state"><span><Activity size={22}/></span><b>{title}</b><p>{text}</p></div>;
}

type AdminChatTarget={id:string;firstName:string|null;lastName:string|null;nickname:string|null;className:string|null};

export default function AdminPanel({ role, permissions = [], currentUser, onLogout }: { role: string; permissions?: string[]; currentUser: AppUser|null; onLogout:()=>void }) {
  const [chatStudent,setChatStudent]=useState<AdminChatTarget|null>(null);
  const [section, setSection] = useState<Section>(() => role==='super_admin'?'overview':permissions.includes('analytics')?'overview':permissions.some(item=>['books','tests','news'].includes(item))?'content':permissions.includes('zakovat')?'zakovat':permissions.includes('games')?'games':permissions.includes('students')?'students':permissions.includes('classes')?'classes':permissions.includes('support')?'support':permissions.includes('moderation')?'moderation':permissions.includes('registration')?'registration':permissions.includes('notifications')?'staff-chat':'profile');
  const [contentSubSection, setContentSubSection] = useState<'books'|'tests'|'news'>('books');
  const [stats, setStats] = useState<AdminOverview | null>(null);
  const [mediaFiles, setMediaFiles] = useState<AdminMediaFile[]>([]);
  const [mediaLoading, setMediaLoading] = useState(false);
  const [platformSettings, setPlatformSettings] = useState<AdminSettings|null>(null);
  const [students, setStudents] = useState<AdminStudent[]>([]);
  const [studentTotal, setStudentTotal] = useState(0);
  const [studentOffset, setStudentOffset] = useState(0);
  const [studentAnalysis,setStudentAnalysis]=useState<AdminStudentProfileInsights|null>(null);
  const [studentAnalysisLoading,setStudentAnalysisLoading]=useState(false);
  const [studentClassFilter, setStudentClassFilter] = useState('');
  const [registrationRequests, setRegistrationRequests] = useState<AdminRegistrationRequest[]>([]);
  const [rejectReason, setRejectReason] = useState('');
  const [adminAccessRequests, setAdminAccessRequests] = useState<AdminAccessRequest[]>([]);
  const [adminAccounts, setAdminAccounts] = useState<AdminAccount[]>([]);
  const [adminPermissionsDraft, setAdminPermissionsDraft] = useState<Record<string,string[]>>({});
  const [adminRoles, setAdminRoles] = useState<AdminRoleOption[]>([]);
  const [adminRoleChoice, setAdminRoleChoice] = useState('helper_admin');
  const [classes, setClasses] = useState<AdminClass[]>([]);
  const [subjects, setSubjects] = useState<ManagedSubject[]>([]);
  const [classInsights,setClassInsights]=useState<AdminClassInsight[]>([]);
  const [subjectInsights,setSubjectInsights]=useState<AdminSubjectInsight[]>([]);
  const [classSubSection, setClassSubSection] = useState<'classes'|'subjects'>('classes');
  const [subjectName, setSubjectName] = useState('');
  const [news, setNews] = useState<SchoolNews[]>([]);
  const [tests, setTests] = useState<AdminTest[]>([]);
  const [testClasses, setTestClasses] = useState<AdminClass[]>([]);
  const [testSubjects, setTestSubjects] = useState<AdminSubject[]>([]);
  const [testSubjectId, setTestSubjectId] = useState('');
  const [testClassId, setTestClassId] = useState('');
  const [testTitle, setTestTitle] = useState('');
  const [testDescription, setTestDescription] = useState('');
  const [testDuration, setTestDuration] = useState(600);
  const [testReward, setTestReward] = useState(5);
  const [testQuestions, setTestQuestions] = useState<{questionText:string;options:string[];correctOptionIndex:number;explanation:string}[]>([{questionText:'',options:['','','',''],correctOptionIndex:0,explanation:''}]);
  const [games, setGames] = useState<AdminGame[]>([]);
  const [books, setBooks] = useState<AdminBook[]>([]);
  const [bookTitle, setBookTitle] = useState('');
  const [bookAuthor, setBookAuthor] = useState('');
  const [bookDescription, setBookDescription] = useState('');
  const [bookRewardStars, setBookRewardStars] = useState(5);
  const [bookFile, setBookFile] = useState<File|null>(null);
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [className, setClassName] = useState('');
  const [newsTitle, setNewsTitle] = useState('');
  const [newsBody, setNewsBody] = useState('');
  const [newsFiles, setNewsFiles] = useState<File[]>([]);
  const [newsDelayHours, setNewsDelayHours] = useState(0);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [adminNotifications,setAdminNotifications]=useState<StudentNotification[]>([]);
  const [notificationsOpen,setNotificationsOpen]=useState(false);

  const isSuperAdmin=role==='super_admin';
  const canManage = isSuperAdmin || permissions.includes('students');
  const canManageRegistration = isSuperAdmin || canManage || permissions.includes('registration');
  const canManageClasses = isSuperAdmin || permissions.includes('classes');
  const canManageNews = isSuperAdmin || permissions.includes('news');
  const canManageBooks = isSuperAdmin || permissions.includes('books');
  const canManageTests = isSuperAdmin || permissions.includes('tests');
  const canManageGames = isSuperAdmin || permissions.includes('games');
  const canManageZakovat = isSuperAdmin || permissions.includes('zakovat');
  const canManageModeration = isSuperAdmin || permissions.includes('moderation');
  const canManageSupport = isSuperAdmin || permissions.includes('support');
  const canManageAnalytics = isSuperAdmin || permissions.includes('analytics');
  const activeContentTab = contentSubSection==='books'&&canManageBooks?'books':contentSubSection==='tests'&&canManageTests?'tests':contentSubSection==='news'&&canManageNews?'news':canManageBooks?'books':canManageTests?'tests':'news';

  const load = useCallback(async () => {
    setError('');
    setLoading(true);
    try {
      if(section==='overview'||section==='analytics'){
        if(canManageAnalytics)setStats(await getAdminOverview());
      }else if(section==='students'&&canManage){
        const page=await getAdminStudents(query,studentClassFilter,studentOffset);
        setStudents(page.items);setStudentTotal(page.total);
        if(canManageClasses)setClasses(await getAdminClasses());
      }else if(section==='registration'&&canManageRegistration){
        setRegistrationRequests(await getAdminRegistrationRequests());
      }else if(section==='classes'&&canManageClasses){
        const [classRows,subjectRows,classStats,subjectStats]=await Promise.all([getAdminClasses(),getAdminSubjects(),getAdminClassInsights(),getAdminSubjectInsights()]);
        setClasses(classRows);setSubjects(subjectRows);setClassInsights(classStats);setSubjectInsights(subjectStats);
      }else if(section==='content'){
        if(activeContentTab==='books'&&canManageBooks)setBooks(await getAdminBooks());
        if(activeContentTab==='tests'&&canManageTests){
          const [testRows,classRows,subjectRows]=await Promise.all([getAdminTests(),getAdminTestClasses(),getAdminTestSubjects()]);
          setTests(testRows);setTestClasses(classRows);setTestSubjects(subjectRows);
          setTestClassId(current=>classRows.some(item=>item.id===current)?current:classRows[0]?.id??'');
          setTestSubjectId(current=>subjectRows.some(item=>item.id===current)?current:subjectRows[0]?.id??'');
        }
        if(activeContentTab==='news'&&canManageNews)setNews(await getAdminNews());
      }else if(section==='games'&&canManageGames){
        setGames(await getAdminGames());
      }else if(section==='admins'&&isSuperAdmin){
        const [result,accounts]=await Promise.all([getAdminAccessRequests(),getAdminAccounts()]);
        setAdminAccessRequests(result.requests);setAdminRoles(result.roles);setAdminAccounts(accounts);
        setAdminPermissionsDraft(Object.fromEntries(accounts.map(account=>[account.id,account.permissions??[]])));
        setAdminRoleChoice(current=>result.roles.some(item=>item.code===current)?current:result.roles[0]?.code??'helper_admin');
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Ma’lumotlarni yuklashda xatolik yuz berdi.');
    } finally {
      setLoading(false);
    }
  }, [section,activeContentTab,canManage,canManageClasses,canManageBooks,canManageNews,canManageTests,canManageGames,canManageAnalytics,canManageRegistration,isSuperAdmin,query,studentClassFilter,studentOffset]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => { if(section!=='media'||role!=='super_admin')return;let live=true;setMediaLoading(true);getAdminMedia().then(items=>{if(live)setMediaFiles(items);}).catch(e=>{if(live)setError(e instanceof Error?e.message:'Media ro‘yxatini yuklash amalga oshmadi.');}).finally(()=>{if(live)setMediaLoading(false);});return()=>{live=false;};},[section,role]);
  useEffect(() => { if(section!=='settings'||role!=='super_admin')return;let live=true;getAdminSettings().then(value=>{if(live){setPlatformSettings(value);setNewsDelayHours(value.newsDefaultVisibilityDelayHours);}}).catch(e=>{if(live)setError(e instanceof Error?e.message:'Tizim sozlamalarini yuklash amalga oshmadi.');});return()=>{live=false;};},[section,role]);
  useEffect(()=>{if(section!=='overview'&&section!=='analytics')return;const timer=window.setInterval(()=>{getAdminOverview().then(setStats).catch(()=>{});},30000);return()=>window.clearInterval(timer);},[section]);
  useEffect(()=>{
    if(role!=='super_admin'&&!permissions.includes('notifications'))return;
    let live=true;
    const pull=async()=>{try{const rows=await getAdminNotifications();if(live)setAdminNotifications(rows);}catch{}};
    void pull();
    const timer=window.setInterval(()=>void pull(),15000);
    return()=>{live=false;window.clearInterval(timer);};
  },[role,permissions.join('|')]);

  async function toggleAdminNotifications(){
    if(!notificationsOpen){setNotificationsOpen(true);return;}
    try{
      await markAdminNotificationsRead();
      await Promise.all(adminNotifications.map(item=>dismissAdminNotification(item.id)));
      setAdminNotifications([]);
      setNotificationsOpen(false);
    }catch(e){setError(e instanceof Error?e.message:'Bildirishnomalarni o‘qib, tozalash amalga oshmadi.');}
  }

  async function openAdminNotification(item:StudentNotification){
    setNotificationsOpen(false);
    try{
      await markAdminNotificationsRead();
      setAdminNotifications(rows=>rows.map(row=>({...row,read_at:row.read_at??new Date().toISOString()})));
    }catch(e){setError(e instanceof Error?e.message:'Bildirishnoma o‘qilgan deb belgilanmadi.');}
    const type=item.type.toLowerCase();
    if(type.includes('registration'))setSection('registration');
    else if(type.includes('support')||type.includes('chat')||type.includes('message')||type.includes('reply'))setSection('support');
    else if(type.includes('zakovat'))setSection('zakovat');
    else if(type.includes('post'))setSection('student-posts');
    else if(type.includes('news')){setSection('content');setContentSubSection('news');}
    else setSection('students');
  }

  async function dismissNotification(notificationId:string){
    try{
      await dismissAdminNotification(notificationId);
      setAdminNotifications(rows=>rows.filter(item=>item.id!==notificationId));
    }catch(e){setError(e instanceof Error?e.message:'Bildirishnomani o‘chirish amalga oshmadi.');}
  }

  async function revokeAdmin(account:AdminAccount){if(!window.confirm('Ushbu administratorning vakolatini bekor qilasizmi?'))return;setBusy(true);setError('');setNotice('');try{await revokeAdminAccount(account.id);await load();setNotice('Administrator vakolati bekor qilindi.');}catch(e){setError(e instanceof Error?e.message:'Administrator vakolatini bekor qilib bo‘lmadi.');}finally{setBusy(false);}}

  async function savePlatformSettings(){if(!platformSettings)return;setBusy(true);setError('');setNotice('');try{const saved=await updateAdminSettings(platformSettings);setPlatformSettings(saved);setNewsDelayHours(saved.newsDefaultVisibilityDelayHours);setNotice('Tizim sozlamalari saqlandi.');}catch(e){setError(e instanceof Error?e.message:'Tizim sozlamalarini saqlash amalga oshmadi.');}finally{setBusy(false);}}

  async function reviewAccessRequest(request: AdminAccessRequest, decision: 'approve' | 'reject') {
    setBusy(true); setError(''); setNotice('');
    try {
      await reviewAdminAccessRequest(request.id, decision, decision === 'approve' ? adminRoleChoice : undefined);
      await load();
      setNotice(decision === 'approve' ? 'Administrator ruxsati berildi.' : 'Administrator so‘rovi rad etildi.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Administrator ruxsati holatini o‘zgartirib bo‘lmadi.');
    } finally {
      setBusy(false);
    }
  }

  async function reviewRegistration(request: AdminRegistrationRequest, decision: 'approve' | 'reject') {
    if (decision === 'reject' && !rejectReason.trim()) {
      setError('Rad etish sababini kiriting.');
      return;
    }
    setBusy(true); setError(''); setNotice('');
    try {
      await reviewAdminRegistration(request.id, decision, decision === 'reject' ? rejectReason.trim() : undefined);
      setRejectReason('');
      await load();
      setNotice(decision === 'approve' ? 'O‘quvchi arizasi tasdiqlandi.' : 'Ariza rad etildi.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Ariza holatini o‘zgartirib bo‘lmadi.');
    } finally {
      setBusy(false);
    }
  }

  async function viewStudentAnalysis(student:AdminStudent){
    setStudentAnalysisLoading(true);setStudentAnalysis(null);setError('');
    try{setStudentAnalysis(await getAdminStudentProfileInsights(student.id));}
    catch(e){setError(e instanceof Error?e.message:'O‘quvchi profili tahlil qilinmadi.');}
    finally{setStudentAnalysisLoading(false);}
  }
  async function changeStudentAccess(student:AdminStudent){const next=student.registration_status==='blocked'?'profile_completed':'blocked';if(!window.confirm(next==='blocked'?'Ushbu o‘quvchini bloklaysizmi?':'Ushbu o‘quvchining kirishini qayta ochasizmi?'))return;setBusy(true);setError('');setNotice('');try{await setAdminStudentAccess(student.id,next);await load();setNotice(next==='blocked'?'O‘quvchi bloklandi.':'O‘quvchi kirishi qayta ochildi.');}catch(e){setError(e instanceof Error?e.message:'O‘quvchi holatini o‘zgartirib bo‘lmadi.');}finally{setBusy(false);}}
  async function forceLogoutStudent(student:AdminStudent){if(!window.confirm('Ushbu o‘quvchining joriy sessiyasini tugatasizmi? Profil va barcha ma’lumotlari saqlanadi.'))return;setBusy(true);setError('');setNotice('');try{await forceLogoutAdminStudent(student.id);setNotice('O‘quvchi sessiyasi tugatildi. Qayta kirishi uchun Mini App’ni yangidan ochishi kerak.');}catch(e){setError(e instanceof Error?e.message:'O‘quvchi sessiyasini tugatib bo‘lmadi.');}finally{setBusy(false);}}

  async function addClass(e: FormEvent) {
    e.preventDefault(); setBusy(true); setError(''); setNotice('');
    try { await createAdminClass(className); setClassName(''); await load(); setNotice('Sinf muvaffaqiyatli qo‘shildi.'); }
    catch (e) { setError(e instanceof Error ? e.message : 'Sinf yaratilmadi.'); }
    finally { setBusy(false); }
  }

  async function addSubject(e: FormEvent) {
    e.preventDefault();setBusy(true);setError('');setNotice('');
    try{await createAdminSubject(subjectName);setSubjectName('');await load();setNotice('Fan muvaffaqiyatli qo‘shildi.');}
    catch(e){setError(e instanceof Error?e.message:'Fan yaratilmadi.');}
    finally{setBusy(false);}
  }

  async function changeSubject(subject:ManagedSubject){
    setBusy(true);setError('');setNotice('');
    try{await toggleAdminSubject(subject.id,!subject.is_active);await load();setNotice(subject.is_active?'Fan faolligi o‘chirildi.':'Fan faollashtirildi.');}
    catch(e){setError(e instanceof Error?e.message:'Fan holati o‘zgarmadi.');}
    finally{setBusy(false);}
  }

  async function changeClass(c: AdminClass) {
    setBusy(true); setError(''); setNotice('');
    try { await toggleAdminClass(c.id, !c.is_active); await load(); setNotice(c.is_active ? 'Sinf faolligi o‘chirildi.' : 'Sinf faollashtirildi.'); }
    catch (e) { setError(e instanceof Error ? e.message : 'Sinf holati o‘zgarmadi.'); }
    finally { setBusy(false); }
  }

  async function addBook(e: FormEvent) {
    e.preventDefault();
    if (!bookTitle.trim()) { setError('Kitob nomini kiriting.'); return; }
    if (!bookFile) { setError('PDF faylni tanlang.'); return; }
    const hasPdfExtension = bookFile.name.toLowerCase().endsWith('.pdf');
    if ((bookFile.type && bookFile.type !== 'application/pdf') || (!bookFile.type && !hasPdfExtension) || bookFile.size === 0 || bookFile.size > 3*1024*1024) {
      setError('Haqiqiy PDF fayl tanlang. Fayl hajmi 3 MB dan oshmasligi kerak.');
      return;
    }
    setBusy(true); setError(''); setNotice('');
    try {
      const base64 = await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>{const value=String(reader.result||'');resolve(value.split(',')[1]||'');};reader.onerror=()=>reject(new Error('PDF faylni o‘qib bo‘lmadi.'));reader.readAsDataURL(bookFile);});
      await createAdminBook({title:bookTitle,author:bookAuthor,description:bookDescription,pdfBase64:base64,fileName:bookFile.name,readingRewardStars:bookRewardStars});
      setBookTitle('');setBookAuthor('');setBookDescription('');setBookRewardStars(5);setBookFile(null);
      const fileInput=document.getElementById('admin-book-pdf') as HTMLInputElement|null;if(fileInput)fileInput.value='';
      await load();setNotice('PDF kitob yuklandi va kutubxonada e’lon qilindi.');
    } catch(e) { setError(e instanceof Error?e.message:'Kitobni yuklash amalga oshmadi.'); }
    finally { setBusy(false); }
  }
  async function changeBook(book:AdminBook) {
    setBusy(true);setError('');setNotice('');
    try { await publishAdminBook(book.id,book.status!=='published');await load();setNotice(book.status==='published'?'Kitob arxivlandi.':'Kitob qayta e’lon qilindi.'); }
    catch(e) { setError(e instanceof Error?e.message:'Kitob holatini o‘zgartirib bo‘lmadi.'); }
    finally { setBusy(false); }
  }

  async function changeGame(game: AdminGame) {
    setBusy(true); setError(''); setNotice('');
    try { await toggleAdminGame(game.id,!game.is_enabled); await load(); setNotice(game.is_enabled?'O‘yin katalogdan vaqtincha o‘chirildi.':'O‘yin faollashtirildi.'); }
    catch (e) { setError(e instanceof Error ? e.message : 'O‘yin holatini o‘zgartirib bo‘lmadi.'); }
    finally { setBusy(false); }
  }

  async function saveGameRewards(game:AdminGame,e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    const data=new FormData(e.currentTarget);
    const baseStars=Number(data.get('baseStars'));
    const minimumScore=Number(data.get('minimumScore'));
    if(!Number.isInteger(baseStars)||baseStars<0||baseStars>20||!Number.isInteger(minimumScore)||minimumScore<0||minimumScore>100){
      setError('Yulduzlar 0–20, minimal natija 0–100 oralig‘ida butun son bo‘lishi kerak.');return;
    }
    setBusy(true);setError('');setNotice('');
    try{await updateAdminGameRewards(game.id,baseStars,minimumScore);await load();setNotice(game.title+' mukofot sozlamalari saqlandi.');}
    catch(e){setError(e instanceof Error?e.message:'Mukofot sozlamalarini saqlash amalga oshmadi.');}
    finally{setBusy(false);}
  }

  async function addNews(e: FormEvent) {
    e.preventDefault(); setBusy(true); setError(''); setNotice('');
    try {
      const mediaItems: NewsMediaItem[] = [];
      for (const file of newsFiles) {
        if (file.size === 0 || file.size > 3 * 1024 * 1024) throw new Error('Har bir rasm, video yoki audio fayl 3 MB dan oshmasligi kerak.');
        const allowed = ['image/jpeg','image/png','image/webp','video/mp4','video/webm','audio/mpeg','audio/mp3','audio/mp4','audio/ogg','audio/wav'];
        if (!allowed.includes(file.type)) throw new Error('Faqat JPG, PNG, WEBP, MP4, WEBM, MP3, M4A, OGG yoki WAV fayllari mumkin.');
        const base64 = await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result||'').split(',')[1]||'');reader.onerror=()=>reject(new Error('Media faylni o‘qib bo‘lmadi.'));reader.readAsDataURL(file);});
        mediaItems.push(await uploadAdminNewsMedia(base64,file.name,file.type));
      }
      await createAdminNews(newsTitle, newsBody, mediaItems, newsDelayHours); setNewsTitle(''); setNewsBody(''); setNewsFiles([]); setNewsDelayHours(0);
      const input=document.getElementById('admin-news-media') as HTMLInputElement|null;if(input)input.value='';
      await load(); setNotice('Yangilik va media fayllar qoralama sifatida saqlandi. E’lon qilinganda o‘quvchilarga xabar boradi.');
    }
    catch (e) { setError(e instanceof Error ? e.message : 'Yangilik saqlanmadi.'); }
    finally { setBusy(false); }
  }

  async function addTest(e: FormEvent) {
    e.preventDefault();setBusy(true);setError('');setNotice('');
    try {
      const questions=testQuestions.map(q=>({...q,questionText:q.questionText.trim(),options:q.options.map(x=>x.trim())}));
      if(!testClassId)throw new Error('Test uchun sinfni tanlang.');
      if(!testSubjectId)throw new Error('Test uchun fanni tanlang.');
      await createAdminTest({title:testTitle,description:testDescription,classId:testClassId,subjectId:testSubjectId,durationSeconds:testDuration,rewardStars:testReward,questions});
      setTestTitle('');setTestDescription('');setTestDuration(600);setTestReward(5);
      setTestQuestions([{questionText:'',options:['','','',''],correctOptionIndex:0,explanation:''}]);
      await load();setNotice('Test savlandi. Endi uni e’lon qilishingiz mumkin.');
    } catch(e){setError(e instanceof Error?e.message:'Test yaratilmadi.');}
    finally{setBusy(false);}
  }
  async function changeTest(test:AdminTest){
    setBusy(true);setError('');setNotice('');
    try{await publishAdminTest(test.id,test.status!=='published');await load();setNotice(test.status==='published'?'Test yashirildi.':'Test o‘quvchilarga e’lon qilindi.');}
    catch(e){setError(e instanceof Error?e.message:'Test holatini o‘zgartirib bo‘lmadi.');}
    finally{setBusy(false);}
  }

  async function changeNews(n: SchoolNews) {
    setBusy(true); setError(''); setNotice('');
    try { await publishAdminNews(n.id, n.status !== 'published'); await load(); setNotice(n.status === 'published' ? 'Yangilik yashirildi.' : 'Yangilik e’lon qilindi.'); }
    catch (e) { setError(e instanceof Error ? e.message : 'Yangilik holati o‘zgarmadi.'); }
    finally { setBusy(false); }
  }

  async function archiveTest(test:AdminTest){
    if(!window.confirm('Ushbu testni o‘quvchilar ro‘yxatidan olib tashlaysizmi? Natijalar tarixi saqlanadi.'))return;
    setBusy(true);setError('');setNotice('');
    try{await deleteAdminTest(test.id);await load();setNotice('Test arxivlandi. O‘quvchilarga ko‘rinmaydi, avvalgi natijalar saqlanadi.');}
    catch(e){setError(e instanceof Error?e.message:'Testni arxivlash amalga oshmadi.');}
    finally{setBusy(false);}
  }

  async function archiveNews(n:SchoolNews){
    if(!window.confirm('Ushbu yangilikni o‘quvchilardan yashirib, arxivga o‘tkazasizmi?'))return;
    setBusy(true);setError('');setNotice('');
    try{await deleteAdminNews(n.id);await load();setNotice('Yangilik arxivlandi.');}
    catch(e){setError(e instanceof Error?e.message:'Yangilikni arxivlash amalga oshmadi.');}
    finally{setBusy(false);}
  }

  function toggleAdminPermission(accountId:string,permission:string,checked:boolean){
    setAdminPermissionsDraft(current=>{
      const selected=current[accountId]??[];
      return {...current,[accountId]:checked?[...new Set([...selected,permission])]:selected.filter(item=>item!==permission)};
    });
  }

  async function saveAdminPermissions(account:AdminAccount){
    const selected=[...new Set(['notifications',...(adminPermissionsDraft[account.id]??account.permissions??[])])];
    setBusy(true);setError('');setNotice('');
    try{await updateAdminPermissions(account.id,selected);await load();setNotice('Yordamchi admin ruxsatlari saqlandi.');}
    catch(e){setError(e instanceof Error?e.message:'Ruxsatlarni saqlash amalga oshmadi.');}
    finally{setBusy(false);}
  }

  const dashboardCards = [
    { label: 'Jami o‘quvchilar', value: stats?.totalStudents??'—', detail: 'Tasdiqlangan profillar', icon: Users, featured: false },
    { label: 'Hozir online', value: stats?.onlineNow??'—', detail: 'So‘nggi 5 daqiqadagi faollik', icon: Activity, featured: true },
    { label: 'Bugun kirganlar', value: stats?.todayActive??'—', detail: 'Bugungi Telegram faolligi', icon: Activity, featured: false },
    { label: 'Jami sinflar', value: stats?.classes??'—', detail: 'Maktab sinflari', icon: GraduationCap, featured: false },
  ] as const;
  const weeklyMax=Math.max(1,...(stats?.weeklyActivity??[]).map(day=>day.count));
  const grouped = ['ASOSIY', 'TA’LIM', 'NAZORAT', 'TIZIM'];
  const visibleSections:Section[]=isSuperAdmin?navigation.map(item=>item.id):[
    ...(canManageAnalytics?['overview','analytics'] as Section[]:[]),
    ...(permissions.includes('students')?['students','student-posts'] as Section[]:[]),
    ...(canManageRegistration?['registration'] as Section[]:[]),
    ...(permissions.includes('classes')?['classes'] as Section[]:[]),
    ...(canManageBooks||canManageTests||canManageNews?['content'] as Section[]:[]),
    ...(canManageGames?['games'] as Section[]:[]),
    ...(canManageZakovat?['zakovat'] as Section[]:[]),
    ...(canManageModeration?['moderation'] as Section[]:[]),
    ...(canManageSupport?['support'] as Section[]:[]),
    ...(permissions.includes('notifications')?['staff-chat'] as Section[]:[]),
    'profile'
  ];
  const current = navigation.find(n => n.id === section)!;

  return <div className="admin-workspace">
    <aside className="admin-sidebar">
      <a className="admin-brand" href="/" aria-label="Paxtaobod bosh sahifa">
        <span className="admin-brand-mark"><img src="/images/school-emblem.svg" alt="Paxtaobod maktabi emblemasi"/></span>
        <span><b>PAXTAOBOD</b><small>Ixtisoslashgan maktab</small></span>
      </a>
      <div className="admin-sidebar-caption">BOSHQARUV TIZIMI</div>
      <nav className="admin-side-nav" aria-label="Administrator navigatsiyasi">
        {grouped.map(group => <div className="admin-nav-group" key={group}>
          <small>{group}</small>
          {navigation.filter(item => item.group === group && visibleSections.includes(item.id)).map(item => {
            const Icon = item.icon;
            return <button key={item.id} type="button" className={section === item.id ? 'active' : ''} onClick={() => { setSection(item.id); setNotice(''); setError(''); }}>
              <Icon size={17}/><span>{item.label}</span>{section === item.id && <ChevronRight size={15}/>}
            </button>;
          })}
        </div>)}
      </nav>
      <button type="button" className="admin-sidebar-footer admin-profile-shortcut" onClick={()=>setSection('profile')}><span className="admin-profile-mini"><UserRound size={17}/></span><span><b>{[currentUser?.firstName,currentUser?.lastName].filter(Boolean).join(' ')||'Administrator'}</b><small>Mening profilim</small></span><ChevronRight size={15}/></button>
    </aside>

    <main className="admin-main">
      <header className="admin-topbar">
        <div><small>PAXTAOBOD / ADMIN</small><b>{labels[section]}</b></div>
        <div className="admin-top-actions"><span className="admin-role-chip"><ShieldCheck size={14}/>{role.replaceAll('_', ' ')}</span>{(isSuperAdmin||permissions.includes('notifications'))&&<div className="admin-notification-wrap"><button className="admin-notification-trigger" type="button" onClick={()=>void toggleAdminNotifications()} aria-label="Bildirishnomalar"><Bell size={18}/>{adminNotifications.some(item=>!item.read_at)&&<span>{adminNotifications.filter(item=>!item.read_at).length}</span>}</button>{notificationsOpen&&<div className="admin-notification-panel"><div className="admin-notification-heading"><b>Bildirishnomalar</b><button type="button" onClick={()=>void toggleAdminNotifications()} aria-label="Yopish"><XCircle size={16}/></button></div>{adminNotifications.map(item=><article key={item.id} className={!item.read_at?'unread':''} role="button" tabIndex={0} onClick={()=>void openAdminNotification(item)} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();void openAdminNotification(item);}}}><div className="admin-notification-item-top"><b>{item.title}</b><button type="button" className="admin-notification-dismiss" onClick={e=>{e.stopPropagation();void dismissNotification(item.id);}} aria-label="Bildirishnomani o‘chirish" title="O‘chirish"><XCircle size={15}/></button></div><p>{item.body||'Yangi bildirishnoma'}</p><small>{new Date(item.created_at).toLocaleString('uz-UZ')}</small></article>)}{!adminNotifications.length&&<p className="admin-notification-empty">Hozircha bildirishnomalar yo‘q.</p>}</div>}</div>}<button className="admin-refresh" type="button" onClick={() => void load()} disabled={loading} aria-label="Ma’lumotlarni yangilash"><RefreshCw size={17} className={loading ? 'admin-spin' : ''}/></button></div>
      </header>

      <div className="admin-content">
        <div className="admin-page-title"><div><span className="admin-kicker">{current.group}</span><h1>{labels[section]}</h1><p>Maktab platformasining ma’lumotlari va faoliyatini boshqaring.</p></div><div className="admin-date">{new Date().toLocaleDateString('uz-UZ',{day:'2-digit',month:'long',year:'numeric'})}</div></div>
        {error && <div className="admin-alert error"><XCircle size={17}/>{error}</div>}
        {notice && <div className="admin-alert success"><CheckCircle2 size={17}/>{notice}</div>}

        {section === 'staff-chat' && <AdminColleagueChat currentUserId={currentUser?.id}/>}
                {section === 'profile' && <AdminOwnProfilePanel role={role} currentUser={currentUser} onLogout={onLogout}/>}
        {section === 'overview' && <>
          <div className="admin-welcome"><div><small>UMUMIY HOLAT</small><h2>Xush kelibsiz!</h2><p>O‘quvchilar, sinflar va maktabdagi kundalik faollik.</p></div><div className="admin-welcome-icon"><img className="admin-welcome-emblem" src="/images/school-emblem.svg" alt=""/></div></div>
          <div className="admin-kpi-grid admin-kpi-grid-stitch">{dashboardCards.map(({label,value,detail,icon:Icon,featured})=><article className={'admin-kpi '+(featured?'featured':'')} key={label}><span><Icon size={18}/></span><b>{value}</b><small>{label}</small><em>{detail}</em></article>)}</div>
          <div className="admin-overview-grid admin-overview-grid-stitch">
            <section className="admin-panel-card admin-weekly-card">
              <div className="admin-panel-heading"><div><small>SO‘NGGI 7 KUN</small><h2>Haftalik o‘quvchilar faolligi</h2><p>Testlar, mutolaa va o‘yinlar bo‘yicha yakunlangan amallar</p></div><span className="admin-count">7 kun</span></div>
              <div className="admin-weekly-chart">{(stats?.weeklyActivity??[]).map(day=><div className="admin-weekly-day" key={day.date}><b>{day.count}</b><div className="admin-weekly-bar-track"><i style={{height:Math.max(5,day.count/weeklyMax*100)+'%'}}/></div><small>{day.label}</small></div>)}</div>
              {!stats?.weeklyActivity?.length&&<p className="admin-live-empty">Hozircha haftalik faollik qayd etilmagan.</p>}
            </section>
            <section className="admin-panel-card admin-top-classes">
              <div className="admin-panel-heading"><div><small>O‘QUVCHILAR NATIJASI</small><h2>Eng faol sinflar</h2></div></div>
              {(stats?.topClasses??[]).map((item,index)=><article key={item.name}><span>{index+1}</span><b>{item.name}</b><strong>{item.stars.toLocaleString('uz-UZ')} ★</strong><small>{item.events} ta faol harakat</small></article>)}
              {!stats?.topClasses?.length&&<p className="admin-live-empty">Sinflar reytingi uchun hali yetarli faollik yo‘q.</p>}
            </section>
          </div>
          <section className="admin-panel-card admin-recent-card">
            <div className="admin-panel-heading"><div><small>O‘QUVCHILAR FAOLIYATI</small><h2>So‘nggi faolliklar</h2></div><button type="button" className="admin-refresh" onClick={()=>void load()} disabled={loading}><RefreshCw size={15}/> Yangilash</button></div>
            <div className="admin-table-scroll"><table className="admin-table"><thead><tr><th>O‘QUVCHI</th><th>SINF</th><th>HARAKAT</th><th>NATIJA</th><th>VAQT</th><th>HOLAT</th></tr></thead><tbody>{(stats?.recentActivities??[]).map(item=><tr key={item.id}><td><b>{item.studentName}</b></td><td>{item.className}</td><td>{item.action}</td><td>{item.detail}</td><td>{new Date(item.at).toLocaleTimeString('uz-UZ',{hour:'2-digit',minute:'2-digit'})}</td><td><span className={'admin-status '+(item.status==='Tugallangan'?'complete':'waiting')}>{item.status}</span></td></tr>)}</tbody></table>{!stats?.recentActivities?.length&&<EmptyState title="Hozircha faollik yo‘q" text="O‘quvchilar test, kitob yoki o‘yinlardan foydalanganda harakatlar shu yerda ko‘rinadi."/>}</div>
          </section>
          <div className="admin-overview-grid admin-overview-bottom">
            <section className="admin-panel-card admin-live-card">
              <div className="admin-panel-heading"><div><small>TELEGRAM FAOLLIGI</small><h2>Hozir online foydalanuvchilar</h2></div><span className="admin-online-count"><i/>{stats?.onlineNow??0} online</span></div>
              <div className="admin-live-note">Oxirgi 5 daqiqada bot yoki Mini App bilan aloqada bo‘lgan foydalanuvchilar.</div>
              <div className="admin-online-list">{(stats?.onlineStudents??[]).map(student=><button type="button" className="admin-online-person" key={student.id} onClick={()=>setChatStudent({id:student.id,firstName:student.firstName??null,lastName:student.lastName??null,nickname:student.nickname??null,className:student.className??null})}><span className="admin-online-dot"/><div><b>{[student.firstName,student.lastName].filter(Boolean).join(' ')||'Foydalanuvchi'}</b><small>@{student.nickname??'username yo‘q'} · {student.className??'Sinf yo‘q'}</small></div><time>{new Date(student.lastSeenAt).toLocaleTimeString('uz-UZ',{hour:'2-digit',minute:'2-digit'})}</time></button>)}{!stats?.onlineStudents?.length&&<p className="admin-live-empty">Hozir faol foydalanuvchi ko‘rinmayapti.</p>}</div>
            </section>
            <section className="admin-panel-card admin-milestone-card">
              <div className="admin-panel-heading"><div><small>500 YULDUZ MARRASI</small><h2>500 yulduz marrasiga yetganlar</h2></div><Star size={19}/></div>
              {(stats?.first500Achievers??[]).slice(0,5).map((student,index)=><button type="button" className={'admin-milestone-person '+(index===0?'first':'')} key={student.userId} onClick={()=>setChatStudent({id:student.userId,firstName:student.firstName??null,lastName:student.lastName??null,nickname:student.nickname??null,className:student.className??null})}><span className="admin-milestone-rank">{index+1}</span><div><b>{[student.firstName,student.lastName].filter(Boolean).join(' ')||'O‘quvchi'}</b><small>@{student.nickname??'nickname yo‘q'} · {student.className??'Sinf yo‘q'}</small><small>{new Date(student.achievedAt).toLocaleString('uz-UZ')}</small></div><strong>{student.starsAtMilestone} ★</strong></button>)}
              {!stats?.first500Achievers?.length&&<p className="admin-live-empty">Hali 500 yulduz marrasiga yetgan o‘quvchi yo‘q.</p>}
            </section>
          </div>
          <div className="admin-overview-grid"><section className="admin-panel-card"><div className="admin-panel-heading"><div><small>TEZKOR BOSHQARUV</small><h2>Asosiy bo‘limlar</h2></div></div><div className="admin-quick-grid">{navigation.filter(n=>['students','classes','content','games','analytics'].includes(n.id)).map(n=>{const Icon=n.icon;return <button type="button" key={n.id} onClick={()=>setSection(n.id)}><Icon size={19}/><span>{n.label}</span><ChevronRight size={15}/></button>;})}</div></section><section className="admin-panel-card"><div className="admin-panel-heading"><div><small>TIZIM HOLATI</small><h2>Faollik</h2></div></div><div className="admin-health"><span><CheckCircle2 size={18}/></span><div><b>Administrator paneli faol</b><small>Ma’lumotlar bazasi bilan ulanish tekshirildi.</small></div></div><div className="admin-health"><span><ShieldCheck size={18}/></span><div><b>Ruxsatlar serverda tekshiriladi</b><small>Har bir boshqaruv amali backend tomonidan tasdiqlanadi.</small></div></div></section></div>
        </>}

        {section === 'students' && canManage && <section className="admin-panel-card"><div className="admin-panel-heading"><div><small>O‘QUVCHI MA’LUMOTLARI</small><h2>O‘quvchilar ro‘yxati</h2></div><span className="admin-count">{studentTotal.toLocaleString('uz-UZ')} ta natija</span></div><form className="admin-search" onSubmit={e=>{e.preventDefault();setStudentOffset(0);setQuery(search.trim());}}><Search size={17}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Ism, familiya yoki nickname"/><select value={studentClassFilter} onChange={e=>{setStudentClassFilter(e.target.value);setStudentOffset(0);}}><option value="">Barcha sinflar</option>{classes.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select><button type="submit">Qidirish</button></form><div className="admin-table-scroll"><table className="admin-table"><thead><tr><th>O‘QUVCHI</th><th>NICKNAME</th><th>SINF</th><th>YULDUZ</th><th>DARAJA</th><th>UMUMIY O‘RIN</th><th>TEST / O‘YIN</th><th>RO‘YXATDAN O‘TISH</th><th>QO‘SHILGAN SANA</th><th>AMAL</th></tr></thead><tbody>{students.map(s=><tr key={s.id}><td><b>{[s.first_name,s.last_name].filter(Boolean).join(' ')||'Profil to‘ldirilmagan'}</b></td><td>@{s.nickname??'—'}</td><td>{s.class_name??'—'}</td><td><b className="admin-student-stars"><Star size={13}/>{s.stars.toLocaleString('uz-UZ')}</b></td><td>{s.level}</td><td><b>{s.rank?'#'+s.rank:'—'}</b></td><td>{s.completed_tests} / {s.completed_games}</td><td><span className={'admin-status '+(s.registration_status==='profile_completed'?'complete':s.registration_status==='blocked'||s.registration_status==='registration_rejected'?'rejected':'waiting')}>{s.registration_status==='profile_completed'?'Tasdiqlangan':s.registration_status==='blocked'?'Bloklangan':s.registration_status==='registration_rejected'?'Rad etilgan':s.registration_status==='registration_pending'?'Kutilmoqda':'Profil to‘ldirilmagan'}</span></td><td>{new Date(s.created_at).toLocaleDateString('uz-UZ')}</td><td><div className="admin-student-actions"><button type="button" className="admin-status-button" disabled={studentAnalysisLoading} onClick={()=>void viewStudentAnalysis(s)}><Activity size={13}/> Tahlil</button>{(s.registration_status==='profile_completed'||s.registration_status==='blocked')&&<button type="button" className={'admin-status-button '+(s.registration_status==='blocked'?'on':'off')} disabled={busy} onClick={()=>void changeStudentAccess(s)}>{s.registration_status==='blocked'?'Kirishni ochish':'Bloklash'}</button>}{s.registration_status==='profile_completed'&&<button type="button" className="admin-status-button off" disabled={busy} onClick={()=>void forceLogoutStudent(s)}>Sessiyani tugatish</button>}</div></td></tr>)}</tbody></table>{!students.length&&<EmptyState title="O‘quvchilar topilmadi" text="Qidiruv shartini o‘zgartiring yoki yangi o‘quvchilar ro‘yxatdan o‘tishini kuting."/>}</div><div className="admin-pagination"><span>{studentTotal?`${studentOffset+1}–${Math.min(studentOffset+students.length,studentTotal)} / ${studentTotal}`:'0 ta natija'} · Sahifa {Math.floor(studentOffset/100)+1} / {Math.max(1,Math.ceil(studentTotal/100))}</span><div><button type="button" disabled={studentOffset===0||loading} onClick={()=>setStudentOffset(value=>Math.max(0,value-100))}>Oldingi</button><button type="button" disabled={studentOffset+100>=studentTotal||loading} onClick={()=>setStudentOffset(value=>value+100)}>Keyingi</button></div></div></section>}

        {(studentAnalysisLoading||studentAnalysis)&&<div className="admin-analysis-overlay" role="dialog" aria-modal="true" aria-label="O‘quvchi profili tahlili"><section className="admin-analysis-modal"><header><div><small>O‘QUVCHI PROFILI</small><h2>{studentAnalysis?[studentAnalysis.profile.firstName,studentAnalysis.profile.lastName].filter(Boolean).join(' ')||'O‘quvchi':'Profil tahlili yuklanmoqda'}</h2><p>{studentAnalysis?('@'+(studentAnalysis.profile.nickname??'—')+' · '+(studentAnalysis.profile.className??'Sinf biriktirilmagan')):'Iltimos, kuting…'}</p></div><button type="button" onClick={()=>{setStudentAnalysis(null);setStudentAnalysisLoading(false);}} aria-label="Yopish"><XCircle size={18}/></button></header>{studentAnalysisLoading&&!studentAnalysis?<div className="admin-loading"><LoaderCircle className="admin-spin"/> Tahlil yuklanmoqda…</div>:studentAnalysis&&<><div className="admin-analysis-grid">{[{label:'Yulduzlar',value:studentAnalysis.stats.stars},{label:'Maktabdagi o‘rni',value:studentAnalysis.stats.rank?('#'+studentAnalysis.stats.rank):'—'},{label:'Testlar',value:studentAnalysis.stats.completedTests},{label:'O‘rtacha test',value:studentAnalysis.stats.averageTestScore+'%'},{label:'To‘g‘ri javoblar',value:studentAnalysis.stats.correctAnswers},{label:'O‘yinlar',value:studentAnalysis.stats.completedGames},{label:'Postlar',value:studentAnalysis.stats.posts},{label:'Izohlar',value:studentAnalysis.stats.comments},{label:'Do‘stlar',value:studentAnalysis.stats.friends},{label:'O‘qilgan kitoblar',value:studentAnalysis.stats.booksCompleted+'/'+studentAnalysis.stats.booksStarted},{label:'Yutuqlar',value:studentAnalysis.stats.achievements},{label:'Sertifikatlar',value:studentAnalysis.stats.certificates}].map(item=><article key={item.label}><small>{item.label}</small><b>{item.value}</b></article>)}</div><div className="admin-analysis-latest"><h3>So‘nggi test natijalari</h3>{studentAnalysis.recentTests.map((item,index)=><p key={index}>{item.correctCount}/{item.totalQuestions} to‘g‘ri · {item.score}% · {new Date(item.finishedAt).toLocaleDateString('uz-UZ')}</p>)}{!studentAnalysis.recentTests.length&&<small>Hozircha yakunlangan test yo‘q.</small>}</div><div className="admin-analysis-latest"><h3>So‘nggi o‘yin natijalari</h3>{studentAnalysis.recentGames.map((item,index)=><p key={index}>{item.score} ball · {new Date(item.finishedAt).toLocaleDateString('uz-UZ')}</p>)}{!studentAnalysis.recentGames.length&&<small>Hozircha yakunlangan o‘yin yo‘q.</small>}</div><div className="admin-analysis-latest"><h3>Profil ma’lumotlari</h3><p>Holat: {studentAnalysis.profile.status} · Ro‘yxatdan o‘tgan: {new Date(studentAnalysis.profile.createdAt).toLocaleDateString('uz-UZ')}</p><p>Oxirgi faollik: {studentAnalysis.profile.lastSeenAt?new Date(studentAnalysis.profile.lastSeenAt).toLocaleString('uz-UZ'):'Ma’lumot yo‘q'}</p><p>Telegram: {studentAnalysis.profile.telegramUsername?'@'+studentAnalysis.profile.telegramUsername:'Ko‘rsatilmagan'}</p><p>Bio: {studentAnalysis.profile.bio||'Kiritilmagan'}</p></div></>}</section></div>}
        {section === 'games' && canManageGames && <div className="admin-games-workspace">
          <div className="admin-subtabs"><button type="button" className="active">O‘yinlar</button></div>
          {canManageGames && <section className="admin-panel-card"><div className="admin-panel-heading"><div><small>{games.length} TA O‘YIN KATALOGI</small><h2>O‘yinlarni boshqarish</h2></div><span className="admin-count">{games.filter(game=>game.is_enabled).length} ta faol</span></div><div className="admin-games-list">{games.map(game=><article key={game.id}><div className="admin-game-symbol"><Gamepad2 size={19}/></div><div><b>{game.title}</b><small>{game.description||game.code}</small><code>{game.code}</code></div><button type="button" disabled={busy} className={'admin-status-button '+(game.is_enabled?'on':'off')} onClick={()=>void changeGame(game)}>{game.is_enabled?'Faol':'Nofaol'}</button><form className="admin-game-rewards" onSubmit={e=>void saveGameRewards(game,e)}><label>Eng ko‘p yulduz<input name="baseStars" type="number" min="0" max="20" step="1" defaultValue={Number(game.reward_config?.base_stars??10)} disabled={busy}/></label><label>Minimal natija (%)<input name="minimumScore" type="number" min="0" max="100" step="1" defaultValue={Number(game.reward_config?.minimum_score??0)} disabled={busy}/></label><button type="submit" disabled={busy}>Mukofotni saqlash</button></form></article>)}</div></section>}
          
        </div>}{section === 'games' && !canManageGames && <EmptyState title="Ruxsat yetarli emas" text="O‘yinlarni boshqarish uchun tegishli administrator ruxsati kerak."/>}
        {section === 'zakovat' && canManageZakovat && <AdminZakovat role={role} permissions={permissions}/>}
        {section === 'admins' && role === 'super_admin' && <section className="admin-panel-card"><div className="admin-panel-heading"><div><small>FAOL VAKOLATLAR</small><h2>Amaldagi administratorlar</h2></div><span className="admin-count">{adminAccounts.filter(account=>account.status==='active'&&account.role_code==='helper_admin').length}/12 yordamchi admin</span><p className="admin-live-note">Yordamchi admin maxsus kirish kodi bilan qo‘shiladi. Har biriga kerakli bo‘limlarni alohida belgilang.</p></div><div className="admin-registration-list">{adminAccounts.map(account=><article className="admin-registration-card" key={account.id}><div className="admin-registration-details"><b>{[account.first_name,account.last_name].filter(Boolean).join(' ')||'Administrator'}</b><span>@{account.nickname||account.telegram_username||'—'} · {account.role_title}</span><small>{account.status==='active'?'Faol vakolat':account.status==='revoked'?'Bekor qilingan':account.status} · {account.approved_at?new Date(account.approved_at).toLocaleString('uz-UZ'):'Tasdiqlangan sana yo‘q'}</small>{account.role_code==='helper_admin'&&account.status==='active'&&<div className="admin-helper-permissions"><b>Bo‘lim ruxsatlari</b><div>{helperPermissionOptions.map(option=><label key={option.value}><input type="checkbox" checked={(adminPermissionsDraft[account.id]??account.permissions??[]).includes(option.value)} onChange={e=>toggleAdminPermission(account.id,option.value,e.target.checked)}/><span>{option.label}</span></label>)}</div><button type="button" disabled={busy} onClick={()=>void saveAdminPermissions(account)}>Ruxsatlarni saqlash</button></div>}</div><div className="admin-registration-actions">{account.status==='active'&&account.user_id!==currentUser?.id&&<button type="button" className="reject" disabled={busy} onClick={()=>void revokeAdmin(account)}>Vakolatni bekor qilish</button>}{account.status==='active'&&account.user_id===currentUser?.id&&<span className="admin-status complete">Sizning hisobingiz · Super Admin</span>}</div></article>)}{!adminAccounts.length&&<EmptyState title="Administrator hisoblari yo‘q" text="Tasdiqlangan administratorlar ro‘yxati shu yerda ko‘rinadi."/>}</div></section>}{section === 'admins' && role === 'super_admin' && <section className="admin-panel-card"><div className="admin-panel-heading"><div><small>RUXSATLAR</small><h2>Administrator so‘rovlari</h2></div><span className="admin-count">{adminAccessRequests.length} ta kutilmoqda</span></div><div className="admin-registration-list">{adminAccessRequests.map(request=><article className="admin-registration-card" key={request.id}><div className="admin-registration-details"><b>{[request.user?.first_name,request.user?.last_name].filter(Boolean).join(' ')||'Foydalanuvchi'}</b><span>@{request.user?.nickname||request.user?.telegram_username||'—'}</span><small>{request.message||'Administrator ruxsati so‘ralgan'} · {new Date(request.created_at).toLocaleString('uz-UZ')}</small></div><div className="admin-registration-actions"><select aria-label="Beriladigan administrator roli" value={adminRoleChoice} onChange={e=>setAdminRoleChoice(e.target.value)}>{adminRoles.map(item=><option key={item.code} value={item.code}>{item.title}</option>)}</select><button type="button" disabled={busy||!adminRoleChoice} onClick={()=>void reviewAccessRequest(request,'approve')}>Tasdiqlash</button><button type="button" className="reject" disabled={busy} onClick={()=>void reviewAccessRequest(request,'reject')}>Rad etish</button></div></article>)}{!adminAccessRequests.length&&<EmptyState title="Yangi administrator so‘rovlari yo‘q" text="Foydalanuvchilar administrator ruxsatini so‘raganda arizalar shu yerda ko‘rinadi."/>}</div></section>}
        {section === 'admins' && role !== 'super_admin' && <EmptyState title="Ruxsat yetarli emas" text="Administratorlar va ruxsat so‘rovlarini faqat Super Admin boshqaradi."/>}
        {section === 'registration' && canManageRegistration && <section className="admin-panel-card"><div className="admin-panel-heading"><div><small>YANGI O‘QUVCHILAR</small><h2>Ro‘yxatdan o‘tish arizalari</h2></div><span className="admin-count">{registrationRequests.length} ta kutilmoqda</span></div><div className="admin-registration-list">{registrationRequests.map(request=><article className="admin-registration-card" key={request.id}><div className="admin-registration-details"><b>{[request.first_name,request.last_name].filter(Boolean).join(' ')||'Ismsiz ariza'}</b><span>@{request.nickname||'—'} · {request.class_name||'Sinf tanlanmagan'}</span><small>{new Date(request.created_at).toLocaleString('uz-UZ')}</small></div><div className="admin-registration-actions"><button type="button" disabled={busy} onClick={()=>void reviewRegistration(request,'approve')}>Tasdiqlash</button><div><input aria-label="Rad etish sababi" value={rejectReason} onChange={e=>setRejectReason(e.target.value)} placeholder="Rad etish sababi"/><button type="button" className="reject" disabled={busy||!rejectReason.trim()} onClick={()=>void reviewRegistration(request,'reject')}>Rad etish</button></div></div></article>)}{!registrationRequests.length&&<EmptyState title="Kutilayotgan arizalar yo‘q" text="Yangi o‘quvchilar ro‘yxatdan o‘tish arizasini yuborganda shu yerda ko‘rinadi."/>}</div></section>}
        {section === 'registration' && !canManageRegistration && <EmptyState title="Ruxsat yetarli emas" text="Arizalarni ko‘rib chiqish uchun Super Admin yoki Student Manager roli kerak."/>}

        {section === 'classes' && canManageClasses && <>
          <nav className="admin-subtabs admin-class-tabs" aria-label="Maktab tuzilmasi"><button type="button" className={classSubSection==='classes'?'active':''} onClick={()=>setClassSubSection('classes')}>Sinflar</button><button type="button" className={classSubSection==='subjects'?'active':''} onClick={()=>setClassSubSection('subjects')}>Fanlar</button></nav>
          {classSubSection==='classes'&&<section className="admin-panel-card"><div className="admin-panel-heading"><div><small>MAKTAB TUZILMASI</small><h2>Sinflarni boshqarish</h2></div><span className="admin-count">{classes.length} ta sinf</span></div><div className="admin-kpi-grid"><article className="admin-kpi"><b>{classes.filter(c=>c.is_active).length}</b><small>Faol sinflar</small></article><article className="admin-kpi"><b>{classInsights.reduce((n,x)=>n+x.students,0)}</b><small>Sinflarga biriktirilgan o‘quvchilar</small></article><article className="admin-kpi"><b>{classInsights.reduce((n,x)=>n+x.tests,0)}</b><small>Sinflar bo‘yicha faol testlar</small></article></div><form className="admin-create-class" onSubmit={addClass}><input value={className} onChange={e=>setClassName(e.target.value.toUpperCase())} placeholder="Masalan: 8-B" pattern="(5|6|7|8|9|10|11)-[A-Z]" required/><button disabled={busy}><Plus size={16}/> Sinf qo‘shish</button></form><div className="admin-class-grid">{classes.map(c=><article key={c.id}><div className="admin-class-icon"><GraduationCap size={20}/></div><div className="admin-class-info"><b>{c.name}</b><small>{c.grade}-sinf · {c.section} guruhi</small><small className="admin-insight-line">{classInsights.find(x=>x.classId===c.id)?.students??0} o‘quvchi · {classInsights.find(x=>x.classId===c.id)?.subjects??0} fan · {classInsights.find(x=>x.classId===c.id)?.tests??0} faol test</small></div><button disabled={busy} type="button" className={'admin-status-button '+(c.is_active?'on':'off')} onClick={()=>void changeClass(c)}>{c.is_active?'Faol':'Nofaol'}</button></article>)}</div></section>}
          {classSubSection==='subjects'&&<section className="admin-panel-card"><div className="admin-panel-heading"><div><small>O‘QUV FANLARI</small><h2>Fanlarni boshqarish</h2><p>Testlar va o‘quv materiallari uchun fanlarni qo‘shing yoki vaqtincha faolsizlantiring.</p></div><span className="admin-count">{subjects.length} ta fan</span></div><div className="admin-kpi-grid"><article className="admin-kpi"><b>{subjects.filter(x=>x.is_active).length}</b><small>Faol fanlar</small></article><article className="admin-kpi"><b>{subjectInsights.reduce((n,x)=>n+x.classes,0)}</b><small>Fan–sinf bog‘lanishlari</small></article><article className="admin-kpi"><b>{subjectInsights.reduce((n,x)=>n+x.tests,0)}</b><small>Fanlarga biriktirilgan faol testlar</small></article></div><form className="admin-create-class" onSubmit={addSubject}><input value={subjectName} onChange={e=>setSubjectName(e.target.value)} placeholder="Masalan: Fizika" minLength={2} maxLength={60} required/><button disabled={busy}><Plus size={16}/> Fan qo‘shish</button></form><div className="admin-class-grid">{subjects.map(subject=><article key={subject.id}><div className="admin-class-icon"><BookOpen size={20}/></div><div className="admin-class-info"><b>{subject.name}</b><small>{subject.description||'Maktab o‘quv fani'}</small><small className="admin-insight-line">{subjectInsights.find(x=>x.subjectId===subject.id)?.classes??0} sinf · {subjectInsights.find(x=>x.subjectId===subject.id)?.tests??0} faol test</small></div><button disabled={busy} type="button" className={'admin-status-button '+(subject.is_active?'on':'off')} onClick={()=>void changeSubject(subject)}>{subject.is_active?'Faol':'Nofaol'}</button></article>)}</div>{!subjects.length&&<EmptyState title="Fanlar topilmadi" text="Maktab fanlarini qo‘shish uchun yuqoridagi maydondan foydalaning."/>}</section>}
        </>}

        {section === 'content' && <nav className="admin-subtabs admin-content-tabs" aria-label="Kontent bo‘limlari">{canManageBooks&&<button type="button" className={activeContentTab==='books'?'active':''} onClick={()=>setContentSubSection('books')}>Kitoblar</button>}{canManageTests&&<button type="button" className={activeContentTab==='tests'?'active':''} onClick={()=>setContentSubSection('tests')}>Testlar</button>}{canManageNews&&<button type="button" className={activeContentTab==='news'?'active':''} onClick={()=>setContentSubSection('news')}>Yangiliklar</button>}</nav>}

        {section === 'content' && canManageTests && activeContentTab === 'tests' && <section className="admin-panel-card"><div className="admin-panel-heading"><div><small>TESTLAR BANKI</small><h2>Yangi test yaratish</h2></div><span className="admin-count">{tests.filter(test=>test.status!=='archived').length} ta faol test</span></div><form className="admin-news-form" onSubmit={addTest}><label>Test nomi<input value={testTitle} onChange={e=>setTestTitle(e.target.value)} minLength={3} maxLength={180} required placeholder="Masalan: Algebra — 8-sinf"/></label><label>Qaysi sinf uchun? <select value={testClassId} onChange={e=>setTestClassId(e.target.value)} required><option value="">Sinfni tanlang</option>{testClasses.map(c=><option key={c.id} value={c.id}>{c.name} ({c.grade}-sinf)</option>)}</select></label><label>Qaysi fan uchun? <select value={testSubjectId} onChange={e=>setTestSubjectId(e.target.value)} required><option value="">Fanni tanlang</option>{testSubjects.map(subject=><option key={subject.id} value={subject.id}>{subject.name}</option>)}</select></label><label>Qisqacha tavsif<textarea value={testDescription} onChange={e=>setTestDescription(e.target.value)} maxLength={1500} placeholder="Test haqida qisqacha ma’lumot"/></label><div className="admin-form-grid"><label>Vaqt (soniya)<input type="number" min="0" max="14400" value={testDuration} onChange={e=>setTestDuration(Number(e.target.value))}/></label><label>Mukofot (yulduz)<input type="number" min="0" max="100" value={testReward} onChange={e=>setTestReward(Number(e.target.value))}/></label></div>{testQuestions.map((q,index)=><div className="admin-test-question" key={index}><div className="admin-panel-heading"><b>{index+1}-savol</b><button type="button" className="admin-refresh" disabled={busy||testQuestions.length===1} onClick={()=>setTestQuestions(current=>current.filter((_,i)=>i!==index))}>O‘chirish</button></div><label>Savol matni<textarea value={q.questionText} onChange={e=>setTestQuestions(current=>current.map((item,i)=>i===index?{...item,questionText:e.target.value}:item))} minLength={5} maxLength={2000} required placeholder="Savolni kiriting"/></label>{q.options.map((option,oi)=><label key={oi}>{String.fromCharCode(65+oi)}-variant<input value={option} onChange={e=>setTestQuestions(current=>current.map((item,i)=>i===index?{...item,options:item.options.map((v,j)=>j===oi?e.target.value:v)}:item))} maxLength={300} required placeholder="Javob varianti"/></label>)}<label>To‘g‘ri javob<select value={q.correctOptionIndex} onChange={e=>setTestQuestions(current=>current.map((item,i)=>i===index?{...item,correctOptionIndex:Number(e.target.value)}:item))}>{q.options.map((_,oi)=><option value={oi}>{String.fromCharCode(65+oi)}-variant</option>)}</select></label><label>Izoh (ixtiyoriy)<input value={q.explanation} onChange={e=>setTestQuestions(current=>current.map((item,i)=>i===index?{...item,explanation:e.target.value}:item))} maxLength={1000}/></label></div>)}<button type="button" disabled={busy||testQuestions.length>=100} onClick={()=>setTestQuestions(current=>[...current,{questionText:'',options:['','','',''],correctOptionIndex:0,explanation:''}])}><Plus size={15}/> Yana savol qo‘shish</button><button type="submit" disabled={busy||!testTitle.trim()||!testQuestions.length}><Plus size={16}/> Testni qoralama saqlash</button></form><div className="admin-books-list">{tests.filter(test=>test.status!=='archived').map(test=><article key={test.id}><div><b>{test.title}</b><small>{test.class_id?testClasses.find(c=>c.id===test.class_id)?.name??'Sinf biriktirilgan':'Sinf tanlanmagan'} · {test.subject_id?testSubjects.find(s=>s.id===test.subject_id)?.name??'Fan biriktirilgan':'Fan biriktirilmagan'} · {test.question_count} ta savol · {test.duration_seconds?Math.round(test.duration_seconds/60)+' daqiqa':'Vaqt cheklanmagan'} · {test.reward_stars} ★</small><span className={'admin-status '+(test.status==='published'?'complete':'waiting')}>{test.status==='published'?'E’lon qilingan':'Qoralama'}</span></div><div className="admin-registration-actions"><button type="button" disabled={busy} className={'admin-status-button '+(test.status==='published'?'off':'on')} onClick={()=>void changeTest(test)}>{test.status==='published'?'Yashirish':'E’lon qilish'}</button><button type="button" disabled={busy} className="admin-status-button off" onClick={()=>void archiveTest(test)}><Trash2 size={14}/> O‘chirish</button></div></article>)}{!tests.some(test=>test.status!=='archived')&&<EmptyState title="Testlar hali yo‘q" text="Yuqoridagi forma orqali savollar va javob variantlari bilan yangi test yarating."/>}</div></section>}
        {section === 'content' && canManageBooks && activeContentTab === 'books' && <section className="admin-panel-card"><div className="admin-panel-heading"><div><small>ELEKTRON KUTUBXONA</small><h2>PDF kitob yuklash</h2></div><span className="admin-count">{books.filter(book=>book.status==='published').length} ta e’lon qilingan</span></div><form className="admin-book-form" onSubmit={addBook}><label>Kitob nomi<input value={bookTitle} onChange={e=>setBookTitle(e.target.value)} maxLength={180} required placeholder="Kitob nomi"/></label><label>Muallif<input value={bookAuthor} onChange={e=>setBookAuthor(e.target.value)} maxLength={120} placeholder="Muallif (ixtiyoriy)"/></label><label>Qisqacha tavsif<textarea value={bookDescription} onChange={e=>setBookDescription(e.target.value)} maxLength={1500} placeholder="Kitob haqida qisqacha"/></label><label>Kitobni tugatganlik uchun yulduz (0–100)<input type="number" min="0" max="100" value={bookRewardStars} onChange={e=>setBookRewardStars(Number(e.target.value))}/></label><label>PDF fayl (3 MB gacha)<input id="admin-book-pdf" type="file" accept="application/pdf,.pdf" required onChange={e=>setBookFile(e.target.files?.[0]??null)}/></label><button disabled={busy||!bookTitle.trim()||!bookFile}><Plus size={16}/> PDF kitobni yuklash</button><small>Fayllar private Supabase Storage’da saqlanadi; o‘quvchiga 1 soatlik himoyalangan havola beriladi.</small></form><div className="admin-books-list">{books.map(book=><article key={book.id}><div><b>{book.title}</b><small>{book.author||'Muallif ko‘rsatilmagan'} · {book.reading_reward_stars??5} ★ mutolaa mukofoti · {new Date(book.created_at).toLocaleDateString('uz-UZ')}</small></div><button type="button" disabled={busy} className={'admin-status-button '+(book.status==='published'?'on':'off')} onClick={()=>void changeBook(book)}>{book.status==='published'?'E’lon qilingan':'Arxivlangan'}</button></article>)}{!books.length&&<EmptyState title="Kutubxona hozircha bo‘sh" text="Maktab tasdiqlagan PDF fayllarni yuqoridan yuklang."/>}</div></section>}
        {section === 'content' && canManageNews && activeContentTab === 'news' && <section className="admin-panel-card"><div className="admin-panel-heading"><div><small>MAKTAB HAYOTI</small><h2>Yangiliklarni boshqarish</h2></div><span className="admin-count">{news.filter(n=>n.status!=='archived').length} ta faol</span></div><div className="admin-kpi-grid"><article className="admin-kpi"><b>{news.filter(n=>n.status==='published').length}</b><small>E’lon qilingan</small></article><article className="admin-kpi"><b>{news.filter(n=>n.status==='draft').length}</b><small>Qoralama</small></article><article className="admin-kpi"><b>{news.reduce((sum,n)=>sum+(n.likesCount??0),0)}</b><small>Jami yoqtirishlar</small></article></div><form className="admin-news-form" onSubmit={addNews}><label>Sarlavha<input value={newsTitle} onChange={e=>setNewsTitle(e.target.value)} maxLength={120} required placeholder="Yangilik sarlavhasi"/></label><label>Yangilik matni<textarea value={newsBody} onChange={e=>setNewsBody(e.target.value)} minLength={10} maxLength={5000} required placeholder="Maktab yangiligi haqida batafsil yozing…"/></label><label>O‘quvchilarga ochilish vaqti<select value={newsDelayHours} onChange={e=>setNewsDelayHours(Number(e.target.value))}><option value={0}>Darhol</option><option value={6}>6 soatdan keyin</option><option value={12}>12 soatdan keyin</option><option value={24}>24 soatdan keyin</option><option value={48}>48 soatdan keyin</option></select></label><small>Yangilik e’lon qilingach bildirishnoma yuboriladi. O‘quvchilar matn va media fayllarni tanlangan vaqt yetgach ko‘ra oladi.</small><label>Rasm, video yoki MP3 (8 tagacha, har biri 3 MB gacha)<input id="admin-news-media" type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,audio/mpeg,audio/mp3,audio/mp4,audio/ogg,audio/wav" multiple onChange={e=>setNewsFiles(Array.from(e.target.files??[]))}/></label>{newsFiles.length>0&&<small>{newsFiles.map(file=>file.name).join(' · ')}</small>}<button disabled={busy||!newsTitle.trim()||newsBody.trim().length<10||newsFiles.length>8}><Plus size={16}/> Qoralama saqlash</button><small>Media fayllar xavfsiz tekshiruvdan o‘tkazilib, maktab yangiliklari omboriga yuklanadi.</small></form><div className="admin-news-list">{news.filter(n=>n.status!=='archived').map(n=><article key={n.id}><div><span className={'admin-status '+(n.status==='published'?'complete':'waiting')}>{n.status==='published'?'E’lon qilingan':'Qoralama'}</span><b>{n.title}</b><p>{n.body}</p><small>{n.likesCount??0} ta yoqtirish · {n.status==='published'?'E’lon qilingan':'Qoralama'}</small>{(n.media_items?.length??0)>0&&<small>{n.media_items?.length} ta media fayl biriktirilgan</small>}{n.status==='published'&&n.visible_at&&new Date(n.visible_at).getTime()>Date.now()&&<small>O‘quvchilarga ochiladi: {new Date(n.visible_at).toLocaleString('uz-UZ')}</small>}{n.status!=='published'&&<small>Ochilish kechikishi: {n.visibility_delay_hours??48} soat</small>}</div><div className="admin-registration-actions"><button disabled={busy} type="button" className={'admin-status-button '+(n.status==='published'?'off':'on')} onClick={()=>void changeNews(n)}>{n.status==='published'?'Yashirish':'E’lon qilish'}</button><button disabled={busy} type="button" className="admin-status-button off" onClick={()=>void archiveNews(n)}><Trash2 size={14}/> O‘chirish</button></div></article>)}{!news.some(n=>n.status!=='archived')&&<EmptyState title="Yangiliklar hali yo‘q" text="Birinchi yangilik qoralamasini yuqoridagi forma orqali yarating."/>}</div></section>}

        {section==='student-posts'&&canManage&&<AdminStudentPosts/>}{section==='moderation'&&canManageModeration&&<AdminModeration/>} {section==='support'&&canManageSupport&&<AdminSupport/>}{section==='support'&&!canManageSupport&&<EmptyState title="Ruxsat yetarli emas" text="O‘quvchi murojaatlarini ko‘rish uchun Super Admin sizga ushbu bo‘limga ruxsat berishi kerak."/>} {section==='analytics'&&<><div className="admin-kpi-grid">{dashboardCards.map(({label,value,icon:Icon})=><article className="admin-kpi" key={label}><span><Icon size={18}/></span><b>{value}</b><small>{label}</small></article>)}</div><div className="admin-live-grid"><section className="admin-panel-card admin-live-card"><div className="admin-panel-heading"><div><small>FAOLLIK TAHLILI</small><h2>Bugungi va joriy faollik</h2></div></div><div className="admin-live-kpis"><article><b>{stats?.totalStudents??'—'}</b><small>Tasdiqlangan o‘quvchilar</small></article><article><b>{stats?.onlineNow??'—'}</b><small>Hozir online</small></article><article><b>{stats?.todayActive??'—'}</b><small>Bugun faol</small></article></div><small className="admin-live-note">Onlayn ko‘rsatkich oxirgi 5 daqiqada Mini App bilan aloqada bo‘lgan o‘quvchilarni bildiradi.</small><div className="admin-online-list">{(stats?.onlineStudents??[]).map(student=><button type="button" className="admin-online-person" key={student.id} onClick={()=>setChatStudent({id:student.id,firstName:student.firstName??null,lastName:student.lastName??null,nickname:student.nickname??null,className:student.className??null})}><span className="admin-online-dot"/><div><b>{[student.firstName,student.lastName].filter(Boolean).join(' ')||'O‘quvchi'}</b><small>@{student.nickname??'nickname yo‘q'} · {student.className??'Sinf yo‘q'}</small></div><time>{new Date(student.lastSeenAt).toLocaleTimeString('uz-UZ',{hour:'2-digit',minute:'2-digit'})}</time></button>)}{!stats?.onlineStudents?.length&&<p className="admin-live-empty">Hozir faol o‘quvchi ko‘rinmayapti.</p>}</div></section><section className="admin-panel-card admin-milestone-card"><div className="admin-panel-heading"><div><small>YULDUZLAR TAHLILI</small><h2>500 yulduz marrasi</h2></div><Star size={19}/></div>{(stats?.first500Achievers??[]).map((student,index)=><button type="button" className="admin-milestone-person" key={student.userId} onClick={()=>setChatStudent({id:student.userId,firstName:student.firstName??null,lastName:student.lastName??null,nickname:student.nickname??null,className:student.className??null})}><span className="admin-milestone-rank">{index+1}</span><div><b>{[student.firstName,student.lastName].filter(Boolean).join(' ')||'O‘quvchi'}</b><small>@{student.nickname??'nickname yo‘q'} · {student.className??'Sinf yo‘q'}</small></div><strong>{student.starsAtMilestone} ★</strong></button>)}{!stats?.first500Achievers?.length&&<p className="admin-live-empty">Hali 500 yulduz marrasiga yetgan o‘quvchi yo‘q.</p>}</section></div><div className="admin-module-note"><ShieldCheck size={17}/> Statistika serverdan olingan real ma’lumotlar asosida yangilanadi.</div></>}
        {section==='media'&&role==='super_admin'&&<section className="admin-panel-card"><div className="admin-panel-heading"><div><small>SAQLANGAN FAYLLAR</small><h2>Media kutubxonasi</h2></div><span className="admin-count">{mediaFiles.length} ta fayl</span></div><p className="admin-live-note">Bu ro‘yxatda maktab kontentiga tegishli omborlar ko‘rsatiladi. O‘quvchilarning shaxsiy chatlari va avatar fayllari maxfiylik sababli bu ro‘yxatga kiritilmagan.</p>{mediaLoading?<div className="admin-loading"><LoaderCircle size={17} className="admin-spin"/> Fayllar yuklanmoqda…</div>:<div className="admin-books-list">{mediaFiles.map((file,index)=><article key={file.bucket+'/'+file.name+'/'+index}><div><b>{file.name}</b><small>{file.bucket} · {file.mime_type||'Turi aniqlanmagan'} · {file.size?(file.size/1024).toFixed(1)+' KB':'Hajmi noma’lum'} · {file.created_at?new Date(file.created_at).toLocaleString('uz-UZ'):'Sana yo‘q'}</small></div><span className="admin-status complete">Saqlangan</span></article>)}{!mediaFiles.length&&<EmptyState title="Media fayllar topilmadi" text="Kontent uchun yuklangan fayllar paydo bo‘lganda shu yerda ko‘rinadi."/>}</div>}</section>}
        {section==='media'&&role!=='super_admin'&&<EmptyState title="Ruxsat yetarli emas" text="Media kutubxonasini faqat Super Admin ko‘ra oladi."/>}
        {section==='settings'&&role==='super_admin'&&<section className="admin-panel-card"><div className="admin-panel-heading"><div><small>PLATFORMA BOSHQARUVI</small><h2>Tizim sozlamalari</h2></div><span className="admin-count">Super Admin</span></div>{!platformSettings?<div className="admin-loading"><LoaderCircle size={17} className="admin-spin"/> Sozlamalar yuklanmoqda…</div>:<div className="admin-news-form"><label className="admin-setting-row"><span><b>Yangi o‘quvchilar ro‘yxatdan o‘tishi</b><small>O‘chirilsa, yangi profil arizalari yuborilmaydi; avval yuborilgan arizalar saqlanadi.</small></span><input type="checkbox" checked={platformSettings.registrationEnabled} onChange={e=>setPlatformSettings(value=>value?{...value,registrationEnabled:e.target.checked}:value)}/></label><label>Yangi yangilikning standart ochilish vaqti<select value={platformSettings.newsDefaultVisibilityDelayHours} onChange={e=>setPlatformSettings(value=>value?{...value,newsDefaultVisibilityDelayHours:Number(e.target.value)}:value)}><option value={0}>Darhol</option><option value={6}>6 soat</option><option value={12}>12 soat</option><option value={24}>24 soat</option><option value={48}>48 soat</option></select></label><button type="button" disabled={busy||!platformSettings} onClick={()=>void savePlatformSettings()}>Sozlamalarni saqlash</button><div className="admin-module-note"><ShieldCheck size={17}/> Sozlamalar server bazasida saqlanadi va backend amallarida tekshiriladi.</div></div>}</section>}{section==='settings'&&role!=='super_admin'&&<EmptyState title="Ruxsat yetarli emas" text="Tizim sozlamalarini faqat Super Admin o‘zgartira oladi."/>}

        {section === 'students' && !canManage && <EmptyState title="Ruxsat yetarli emas" text="O‘quvchilarni boshqarish uchun Super Admin yoki Student Manager roli kerak."/>}
        {section === 'classes' && !canManage && <EmptyState title="Ruxsat yetarli emas" text="Sinflarni boshqarish uchun Super Admin yoki Student Manager roli kerak."/>}
        {section === 'content' && !canManageNews && !canManageTests && <EmptyState title="Ruxsat yetarli emas" text="Kontentni boshqarish uchun Super Admin yoki Content Manager roli kerak."/>}
        {loading && <div className="admin-loading"><LoaderCircle size={17} className="admin-spin"/> Ma’lumotlar yangilanmoqda…</div>}
      </div>
    </main>
    {chatStudent&&<AdminStudentChat student={chatStudent} onClose={()=>setChatStudent(null)}/>}
  </div>;
}
