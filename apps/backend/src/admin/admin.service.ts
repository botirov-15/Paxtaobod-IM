import {BadRequestException,ForbiddenException,Injectable,NotFoundException} from '@nestjs/common';import {SupabaseService} from '../supabase/supabase.service';import {TelegramAuthService} from '../telegram-auth/telegram-auth.service';@Injectable()export class AdminService{constructor(private readonly supabase:SupabaseService,private readonly auth:TelegramAuthService){}private async access(initData:string,allowed:string[]=['super_admin','student_manager','content_manager','test_manager','game_manager','moderator']){const result=await this.auth.authenticate(initData);if(!allowed.includes(result.user.role))throw new ForbiddenException('Bu bo‘lim uchun administrator ruxsati kerak.');return result.user;}async overview(initData:string){await this.access(initData);const names=['app_users','classes','books','tests','assignments','zakovat_teams','news_posts'];const counts=await Promise.all(names.map(async name=>{let query=this.supabase.client.from(name).select('*',{count:'exact',head:true});if(name==='app_users'){const {data:adminAccounts,error:adminError}=await this.supabase.client.from('admin_accounts').select('user_id').eq('status','active');if(adminError)throw new Error('Administrator hisoblarini ajratish amalga oshmadi.');const adminIds=(adminAccounts??[]).map(account=>account.user_id).filter(Boolean);if(adminIds.length)query=query.not('id','in','('+adminIds.join(',')+')');}const {count,error}=await query;if(error)throw new Error('Statistikani yuklashda xatolik: '+name);return[name,count??0] as const;}));return Object.fromEntries(counts);}async students(initData:string,input:{search?:string;classId?:string}){await this.access(initData,['super_admin','student_manager']);const {data:adminAccounts,error:adminError}=await this.supabase.client.from('admin_accounts').select('user_id').eq('status','active');if(adminError)throw new Error('Administrator hisoblarini ajratish amalga oshmadi.');const adminIds=(adminAccounts??[]).map(account=>account.user_id).filter(Boolean);let query=this.supabase.client.from('app_users').select('id,first_name,last_name,nickname,class_id,registration_status,created_at,telegram_username').order('created_at',{ascending:false}).limit(100);if(adminIds.length)query=query.not('id','in','('+adminIds.join(',')+')');if(input.classId)query=query.eq('class_id',input.classId);const term=input.search?.trim().replace(/[%,()]/g,'').slice(0,60);if(term)query=query.or('first_name.ilike.%'+term+'%,last_name.ilike.%'+term+'%,nickname.ilike.%'+term+'%');const {data,error}=await query;if(error)throw new Error('O‘quvchilar ro‘yxatini yuklash amalga oshmadi.');const {data:classes}=await this.supabase.client.from('classes').select('id,name');const classMap=new Map((classes??[]).map(c=>[c.id,c.name]));return(data??[]).map(s=>({...s,class_name:s.class_id?classMap.get(s.class_id)??null:null}));}async classes(initData:string){await this.access(initData,['super_admin','student_manager']);const {data,error}=await this.supabase.client.from('classes').select('id,name,grade,section,is_active,sort_order').order('sort_order');if(error)throw new Error('Sinflarni yuklash amalga oshmadi.');return data??[];}async createClass(initData:string,name:string){await this.access(initData,['super_admin','student_manager']);const normalized=name.trim().toUpperCase();const match=normalized.match(/^(5|6|7|8|9|10|11)-([A-Z])$/);if(!match)throw new BadRequestException('Sinf nomi 5-A dan 11-A gacha bo‘lgan formatda bo‘lishi kerak.');const grade=Number(match[1]);const section=match[2];const {data,error}=await this.supabase.client.from('classes').insert({name:normalized,grade,section,is_active:true,sort_order:grade*10}).select('id,name,grade,section,is_active').single();if(error?.code==='23505')throw new BadRequestException('Bu sinf allaqachon mavjud.');if(error||!data)throw new Error('Sinf yaratilmadi.');return data;}async toggleClass(initData:string,classId:string,isActive:boolean){await this.access(initData,['super_admin','student_manager']);if(!classId)throw new BadRequestException('Sinf ID kiritilmagan.');const {data,error}=await this.supabase.client.from('classes').update({is_active:isActive}).eq('id',classId).select('id,name,is_active').single();if(error?.code==='PGRST116')throw new NotFoundException('Sinf topilmadi.');if(error||!data)throw new Error('Sinf holatini yangilash amalga oshmadi.');return data;}
async news(initData:string){await this.access(initData,['super_admin','content_manager']);const {data,error}=await this.supabase.client.from('news_posts').select('id,title,body,status,published_at,created_at').order('created_at',{ascending:false}).limit(50);if(error)throw new Error('Yangiliklarni yuklash amalga oshmadi.');return data??[];}
async createNews(initData:string,input:{title?:string;body?:string}){const user=await this.access(initData,['super_admin','content_manager']);const title=input.title?.trim();const body=input.body?.trim();if(!title||title.length>120||!body||body.length<10||body.length>5000)throw new BadRequestException('Sarlavha 1–120 belgi, matn esa 10–5000 belgi bo‘lishi kerak.');const {data,error}=await this.supabase.client.from('news_posts').insert({title,body,status:'draft',created_by:user.id}).select('id,title,body,status,published_at,created_at').single();if(error||!data)throw new Error('Yangilik qoralama sifatida saqlanmadi.');return data;}
async publishNews(initData:string,id:string,published:boolean){await this.access(initData,['super_admin','content_manager']);if(!id)throw new BadRequestException('Yangilik ID kiritilmagan.');const {data,error}=await this.supabase.client.from('news_posts').update({status:published?'published':'draft',published_at:published?new Date().toISOString():null}).eq('id',id).select('id,title,status,published_at').single();if(error?.code==='PGRST116')throw new NotFoundException('Yangilik topilmadi.');if(error||!data)throw new Error('Yangilik holatini o‘zgartirib bo‘lmadi.');return data;}

async registrationRequests(initData:string){
  await this.access(initData,['super_admin','student_manager']);
  const {data:adminAccounts,error:adminError}=await this.supabase.client.from('admin_accounts').select('user_id').eq('status','active');
  if(adminError) throw new Error('Administrator hisoblarini tekshirish amalga oshmadi.');
  const adminIds=(adminAccounts??[]).map(account=>account.user_id).filter(Boolean);
  let query=this.supabase.client.from('app_users')
    .select('id,first_name,last_name,nickname,class_id,registration_status,created_at,telegram_username')
    .eq('registration_status','registration_pending').order('created_at',{ascending:true}).limit(200);
  if(adminIds.length) query=query.not('id','in','('+adminIds.join(',')+')');
  const {data,error}=await query;
  if(error) throw new Error('Ro‘yxatdan o‘tish arizalarini yuklash amalga oshmadi.');
  const {data:classes,error:classError}=await this.supabase.client.from('classes').select('id,name');
  if(classError) throw new Error('Sinflar ro‘yxatini yuklash amalga oshmadi.');
  const classMap=new Map((classes??[]).map(item=>[item.id,item.name]));
  return (data??[]).map(item=>({...item,class_name:item.class_id?classMap.get(item.class_id)??null:null}));
}
async reviewRegistration(initData:string,userId:string,decision:string,reason?:string){
  const reviewer=await this.access(initData,['super_admin','student_manager']);
  if(!userId) throw new BadRequestException('Ariza foydalanuvchisi ko‘rsatilmagan.');
  if(decision!=='approve'&&decision!=='reject') throw new BadRequestException('Ariza bo‘yicha qaror noto‘g‘ri.');
  if(decision==='reject'&&(!reason?.trim()||reason.trim().length>500))
    throw new BadRequestException('Rad etish sababini 1–500 belgi oralig‘ida kiriting.');
  const patch=decision==='approve'
    ? {registration_status:'profile_completed',registration_rejection_reason:null,profile_completed_at:new Date().toISOString()}
    : {registration_status:'registration_rejected',registration_rejection_reason:reason!.trim(),profile_completed_at:null};
  const {data,error}=await this.supabase.client.from('app_users')
    .update(patch).eq('id',userId).eq('registration_status','registration_pending')
    .select('id,first_name,last_name,nickname,class_id,registration_status,registration_rejection_reason,profile_completed_at').maybeSingle();
  if(error) throw new Error('Ariza holatini yangilash amalga oshmadi.');
  if(!data) throw new NotFoundException('Kutilayotgan ariza topilmadi yoki avval ko‘rib chiqilgan.');
  const {error:auditError}=await this.supabase.client.from('admin_audit_logs').insert({
    admin_user_id:reviewer.id,
    action:decision==='approve'?'student_registration_approved':'student_registration_rejected',
    entity_type:'app_user',
    entity_id:userId,
    new_values:{registration_status:patch.registration_status,registration_rejection_reason:patch.registration_rejection_reason},
    reason:decision==='reject'?reason!.trim():null
  });
  if(auditError) console.error('Registration review audit log failed:',auditError.code);
  return {success:true,user:data};
}
}
