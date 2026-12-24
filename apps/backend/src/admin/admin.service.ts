import {randomUUID} from 'node:crypto';
import {BadRequestException,ForbiddenException,Injectable,NotFoundException} from '@nestjs/common';import {SupabaseService} from '../supabase/supabase.service';import {TelegramAuthService} from '../telegram-auth/telegram-auth.service';@Injectable()export class AdminService{constructor(private readonly supabase:SupabaseService,private readonly auth:TelegramAuthService){}private async access(initData:string,allowed:string[]=['super_admin','student_manager','content_manager','test_manager','game_manager','moderator']){const user=initData.startsWith('adm.')?await this.auth.verifyAdminSession(initData):(await this.auth.authenticate(initData)).user;if(!allowed.includes(user.role))throw new ForbiddenException('Bu bo‘lim uchun administrator ruxsati kerak.');return user;}async overview(initData:string){await this.access(initData);const names=['app_users','classes','books','tests','assignments','zakovat_teams','news_posts'];const counts=await Promise.all(names.map(async name=>{let query=this.supabase.client.from(name).select('*',{count:'exact',head:true});if(name==='app_users'){const {data:adminAccounts,error:adminError}=await this.supabase.client.from('admin_accounts').select('user_id').eq('status','active');if(adminError)throw new Error('Administrator hisoblarini ajratish amalga oshmadi.');const adminIds=(adminAccounts??[]).map(account=>account.user_id).filter(Boolean);if(adminIds.length)query=query.not('id','in','('+adminIds.join(',')+')');}const {count,error}=await query;if(error)throw new Error('Statistikani yuklashda xatolik: '+name);return[name,count??0] as const;}));return Object.fromEntries(counts);}async students(initData:string,input:{search?:string;classId?:string}){
  await this.access(initData,['super_admin','student_manager']);
  const {data:adminAccounts,error:adminError}=await this.supabase.client.from('admin_accounts').select('user_id').eq('status','active');
  if(adminError) throw new Error('Administrator hisoblarini ajratish amalga oshmadi.');
  const adminIds=(adminAccounts??[]).map(account=>account.user_id).filter(Boolean);
  let query=this.supabase.client.from('app_users').select('id,first_name,last_name,nickname,class_id,registration_status,created_at,telegram_username').order('created_at',{ascending:false}).limit(100);
  if(adminIds.length) query=query.not('id','in','('+adminIds.join(',')+')');
  if(input.classId) query=query.eq('class_id',input.classId);
  const term=input.search?.trim().replace(/[%,()]/g,'').slice(0,60);
  if(term) query=query.or('first_name.ilike.%'+term+'%,last_name.ilike.%'+term+'%,nickname.ilike.%'+term+'%');
  const {data,error}=await query;
  if(error) throw new Error('O‘quvchilar ro‘yxatini yuklash amalga oshmadi.');
  const students=data??[],ids=students.map(s=>s.id);
  const [classesResult,allStudentsResult,starsResult,levelsResult,testsResult,gamesResult]=await Promise.all([
    this.supabase.client.from('classes').select('id,name'),
    this.supabase.client.from('app_users').select('id').eq('registration_status','profile_completed').limit(10000),
    this.supabase.client.from('star_transactions').select('user_id,amount').limit(50000),
    this.supabase.client.from('levels').select('name,required_stars,sort_order').eq('is_active',true).order('sort_order'),
    ids.length?this.supabase.client.from('test_attempts').select('user_id,id').in('user_id',ids).not('finished_at','is',null):Promise.resolve({data:[],error:null}),
    ids.length?this.supabase.client.from('game_sessions').select('created_by,id').in('created_by',ids).eq('status','completed'):Promise.resolve({data:[],error:null}),
  ]);
  if(classesResult.error||allStudentsResult.error||starsResult.error||levelsResult.error||testsResult.error||gamesResult.error)
    throw new Error('O‘quvchi statistikalarini yuklash amalga oshmadi.');
  const classMap=new Map((classesResult.data??[]).map(c=>[c.id,c.name]));
  const adminSet=new Set(adminIds);
  const rankedIds=(allStudentsResult.data??[]).map(x=>x.id).filter(id=>!adminSet.has(id));
  const totals=new Map<string,number>(rankedIds.map(id=>[id,0]));
  for(const row of starsResult.data??[]) if(totals.has(row.user_id)) totals.set(row.user_id,(totals.get(row.user_id)??0)+Number(row.amount||0));
  const ranked=[...totals.entries()].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]));
  const rankMap=new Map(ranked.map(([id],index)=>[id,index+1]));
  const levels=levelsResult.data??[];
  const testCounts=new Map<string,number>(),gameCounts=new Map<string,number>();
  for(const row of testsResult.data??[]) testCounts.set(row.user_id,(testCounts.get(row.user_id)??0)+1);
  for(const row of gamesResult.data??[]) gameCounts.set(row.created_by,(gameCounts.get(row.created_by)??0)+1);
  return students.map(s=>{
    const stars=totals.get(s.id)??0;
    const level=[...levels].reverse().find(x=>stars>=Number(x.required_stars))??levels[0];
    return {...s,class_name:s.class_id?classMap.get(s.class_id)??null:null,stars,level:level?.name??'Boshlovchi',rank:rankMap.get(s.id)??ranked.length+1,completed_tests:testCounts.get(s.id)??0,completed_games:gameCounts.get(s.id)??0};
  });
}async classes(initData:string){await this.access(initData,['super_admin','student_manager']);const {data,error}=await this.supabase.client.from('classes').select('id,name,grade,section,is_active,sort_order').order('sort_order');if(error)throw new Error('Sinflarni yuklash amalga oshmadi.');return data??[];}async createClass(initData:string,name:string){await this.access(initData,['super_admin','student_manager']);const normalized=name.trim().toUpperCase();const match=normalized.match(/^(5|6|7|8|9|10|11)-([A-Z])$/);if(!match)throw new BadRequestException('Sinf nomi 5-A dan 11-A gacha bo‘lgan formatda bo‘lishi kerak.');const grade=Number(match[1]);const section=match[2];const {data,error}=await this.supabase.client.from('classes').insert({name:normalized,grade,section,is_active:true,sort_order:grade*10}).select('id,name,grade,section,is_active').single();if(error?.code==='23505')throw new BadRequestException('Bu sinf allaqachon mavjud.');if(error||!data)throw new Error('Sinf yaratilmadi.');return data;}async toggleClass(initData:string,classId:string,isActive:boolean){await this.access(initData,['super_admin','student_manager']);if(!classId)throw new BadRequestException('Sinf ID kiritilmagan.');const {data,error}=await this.supabase.client.from('classes').update({is_active:isActive}).eq('id',classId).select('id,name,is_active').single();if(error?.code==='PGRST116')throw new NotFoundException('Sinf topilmadi.');if(error||!data)throw new Error('Sinf holatini yangilash amalga oshmadi.');return data;}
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



async books(initData:string){
  await this.access(initData,['super_admin','content_manager']);
  const {data,error}=await this.supabase.client.from('books')
    .select('id,title,author,description,cover_path,subject_id,status,created_at')
    .order('created_at',{ascending:false}).limit(100);
  if(error) throw new Error('Kitoblar ro‘yxatini yuklash amalga oshmadi.');
  return data??[];
}
async createBook(initData:string,input:{title?:string;author?:string;description?:string;pdfBase64?:string;fileName?:string}){
  const user=await this.access(initData,['super_admin','content_manager']);
  const title=input.title?.trim();
  const author=input.author?.trim()||null;
  const description=input.description?.trim()||null;
  const encoded=input.pdfBase64??'';
  if(!title||title.length>180) throw new BadRequestException('Kitob nomi 1–180 belgi bo‘lishi kerak.');
  if(encoded.length<100||encoded.length>4_200_000) throw new BadRequestException('PDF fayl 3 MB dan kichik bo‘lishi kerak.');
  if(!/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) throw new BadRequestException('PDF fayl formati noto‘g‘ri.');
  const file=Buffer.from(encoded,'base64');
  if(file.length>3*1024*1024||file.subarray(0,5).toString('ascii')!=='%PDF-') throw new BadRequestException('Faqat haqiqiy PDF fayl yuklash mumkin (3 MB gacha).');
  const safeName=(input.fileName??'book.pdf').replace(/[^a-zA-Z0-9._-]/g,'_').slice(-100)||'book.pdf';
  const storagePath=new Date().toISOString().slice(0,10)+'/'+randomUUID()+'-'+safeName;
  const {error:uploadError}=await this.supabase.client.storage.from('school-books')
    .upload(storagePath,file,{contentType:'application/pdf',upsert:false});
  if(uploadError) throw new Error('PDF faylni saqlash amalga oshmadi: '+uploadError.message);
  const {data,error}=await this.supabase.client.from('books').insert({
    title,author,description,pdf_path:storagePath,status:'published',published_at:new Date().toISOString(),created_by:user.id
  }).select('id,title,author,description,status,created_at').single();
  if(error||!data){
    await this.supabase.client.storage.from('school-books').remove([storagePath]);
    throw new Error('Kitob ma’lumotlarini saqlash amalga oshmadi.');
  }
  return {success:true,book:data};
}
async publishBook(initData:string,bookId:string,published:boolean){
  await this.access(initData,['super_admin','content_manager']);
  if(!bookId) throw new BadRequestException('Kitob tanlanmagan.');
  const {data,error}=await this.supabase.client.from('books')
    .update({status:published?'published':'archived',published_at:published?new Date().toISOString():null,updated_at:new Date().toISOString()})
    .eq('id',bookId).select('id,title,status').maybeSingle();
  if(error) throw new Error('Kitob holatini saqlash amalga oshmadi.');
  if(!data) throw new NotFoundException('Kitob topilmadi.');
  return {success:true,book:data};
}
async games(initData:string){
  await this.access(initData,['super_admin','game_manager']);
  const {data,error}=await this.supabase.client.from('games')
    .select('id,code,title,description,icon_path,config,reward_config,is_enabled,updated_at')
    .order('title',{ascending:true});
  if(error) throw new Error('O‘yinlar ro‘yxatini yuklash amalga oshmadi.');
  return data??[];
}
async toggleGame(initData:string,gameId:string,isEnabled:boolean){
  await this.access(initData,['super_admin','game_manager']);
  if(!gameId) throw new BadRequestException('O‘yin tanlanmagan.');
  const {data,error}=await this.supabase.client.from('games')
    .update({is_enabled:isEnabled,updated_at:new Date().toISOString()})
    .eq('id',gameId).select('id,code,title,is_enabled').maybeSingle();
  if(error) throw new Error('O‘yin holatini saqlash amalga oshmadi.');
  if(!data) throw new NotFoundException('O‘yin topilmadi.');
  return {success:true,game:data};
}
async updateGameRewards(initData:string,gameId:string,baseStars?:number,minimumScore?:number){
  await this.access(initData,['super_admin','game_manager']);
  if(!gameId) throw new BadRequestException('O‘yin tanlanmagan.');
  if(!Number.isInteger(baseStars)||baseStars!<0||baseStars!>20) throw new BadRequestException('Yulduzlar soni 0 dan 20 gacha butun son bo‘lishi kerak.');
  if(!Number.isInteger(minimumScore)||minimumScore!<0||minimumScore!>100) throw new BadRequestException('Minimal natija 0 dan 100 gacha bo‘lishi kerak.');
  const {data,error}=await this.supabase.client.from('games')
    .update({reward_config:{base_stars:baseStars,minimum_score:minimumScore},updated_at:new Date().toISOString()})
    .eq('id',gameId).select('id,code,title,reward_config').maybeSingle();
  if(error) throw new Error('O‘yin mukofot sozlamalarini saqlash amalga oshmadi.');
  if(!data) throw new NotFoundException('O‘yin topilmadi.');
  return {success:true,game:data};
}
async adminAccessRequests(initData:string){
  await this.access(initData,['super_admin']);
  const {data:requests,error}=await this.supabase.client.from('admin_access_requests')
    .select('id,user_id,message,status,created_at').eq('status','pending')
    .order('created_at',{ascending:true}).limit(100);
  if(error) throw new Error('Administrator ruxsat so‘rovlarini yuklash amalga oshmadi.');
  const userIds=(requests??[]).map(item=>item.user_id);
  const {data:users,error:userError}=userIds.length
    ? await this.supabase.client.from('app_users').select('id,first_name,last_name,nickname,telegram_username').in('id',userIds)
    : {data:[],error:null};
  if(userError) throw new Error('So‘rov yuborgan foydalanuvchilarni yuklash amalga oshmadi.');
  const userMap=new Map((users??[]).map(item=>[item.id,item]));
  const {data:roles,error:roleError}=await this.supabase.client.from('admin_roles')
    .select('code,title,description').eq('is_active',true).neq('code','super_admin');
  if(roleError) throw new Error('Administrator rollarini yuklash amalga oshmadi.');
  return {requests:(requests??[]).map(item=>({...item,user:userMap.get(item.user_id)??null})),roles:roles??[]};
}
async reviewAdminAccessRequest(initData:string,requestId:string,decision:string,roleCode?:string){
  const reviewer=await this.access(initData,['super_admin']);
  if(!requestId) throw new BadRequestException('Administrator so‘rovi ID kiritilmagan.');
  if(decision!=='approve'&&decision!=='reject') throw new BadRequestException('So‘rov bo‘yicha qaror noto‘g‘ri.');
  const {data:request,error:requestError}=await this.supabase.client.from('admin_access_requests')
    .select('id,user_id,status').eq('id',requestId).eq('status','pending').maybeSingle();
  if(requestError) throw new Error('Administrator so‘rovini tekshirish amalga oshmadi.');
  if(!request) throw new NotFoundException('Kutilayotgan administrator so‘rovi topilmadi.');
  if(decision==='approve'){
    const allowedRoles=['student_manager','content_manager','test_manager','game_manager','moderator'];
    if(!roleCode||!allowedRoles.includes(roleCode)) throw new BadRequestException('Beriladigan administrator roli noto‘g‘ri.');
    const {data:role,error:roleError}=await this.supabase.client.from('admin_roles')
      .select('id').eq('code',roleCode).eq('is_active',true).maybeSingle();
    if(roleError||!role?.id) throw new NotFoundException('Tanlangan administrator roli topilmadi.');
    const {error:grantError}=await this.supabase.client.from('admin_accounts').upsert({
      user_id:request.user_id,role_id:role.id,status:'active',
      approved_by:reviewer.id,approved_at:new Date().toISOString()
    },{onConflict:'user_id,role_id'});
    if(grantError) throw new Error('Administrator rolini berish amalga oshmadi.');
  }
  const nextStatus=decision==='approve'?'approved':'rejected';
  const {data:updated,error:updateError}=await this.supabase.client.from('admin_access_requests')
    .update({status:nextStatus,reviewed_by:reviewer.id,reviewed_at:new Date().toISOString()})
    .eq('id',requestId).eq('status','pending').select('id,user_id,status,reviewed_at').maybeSingle();
  if(updateError||!updated) {
    if(decision==='approve') {
      const {data:role}=await this.supabase.client.from('admin_roles').select('id').eq('code',roleCode).maybeSingle();
      if(role?.id) await this.supabase.client.from('admin_accounts').update({status:'pending',approved_by:null,approved_at:null}).eq('user_id',request.user_id).eq('role_id',role.id);
    }
    throw new Error('Administrator so‘rovi holatini saqlash amalga oshmadi.');
  }
  const {error:auditError}=await this.supabase.client.from('admin_audit_logs').insert({
    admin_user_id:reviewer.id,action:decision==='approve'?'admin_access_approved':'admin_access_rejected',
    entity_type:'admin_access_request',entity_id:requestId,
    new_values:{status:nextStatus,role:decision==='approve'?roleCode:null}
  });
  if(auditError) console.error('Admin access audit log failed:',auditError.code);
  return {success:true,request:updated};
}
}
