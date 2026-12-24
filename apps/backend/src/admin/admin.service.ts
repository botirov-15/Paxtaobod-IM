import {randomUUID} from 'node:crypto';
import {BadRequestException,ForbiddenException,Injectable,NotFoundException} from '@nestjs/common';import {SupabaseService} from '../supabase/supabase.service';import {TelegramAuthService} from '../telegram-auth/telegram-auth.service';@Injectable()export class AdminService{constructor(private readonly supabase:SupabaseService,private readonly auth:TelegramAuthService){}private async access(initData:string,allowed:string[]=['super_admin','student_manager','content_manager','test_manager','game_manager','moderator']){const user=initData.startsWith('adm.')?await this.auth.verifyAdminSession(initData):(await this.auth.authenticate(initData)).user;if(!allowed.includes(user.role))throw new ForbiddenException('Bu bo‘lim uchun administrator ruxsati kerak.');return user;}async media(initData:string){await this.access(initData,['super_admin']);const buckets=['book-pdfs','book-covers','school-books','news-images','news-media','zakovat-question-images','question-images','assignment-pdfs','certificates'];const collectBucket=async(bucket:string)=>{const files:any[]=[];const walk=async(prefix:string,depth:number):Promise<void>=>{const {data,error}=await this.supabase.client.storage.from(bucket).list(prefix,{limit:100,sortBy:{column:'created_at',order:'desc'}});if(error)throw new Error('Media fayllar ro‘yxatini yuklash amalga oshmadi: '+bucket);for(const file of data??[]){const path=prefix?prefix+'/'+file.name:file.name;if(file.id){files.push({bucket,name:path,created_at:file.created_at??null,updated_at:file.updated_at??null,size:Number(file.metadata?.size??0),mime_type:String(file.metadata?.mimetype??'')});}else if(depth<2&&file.name){await walk(path,depth+1);}}};await walk('',0);return files;};const results=await Promise.all(buckets.map(collectBucket));return results.flat().sort((a,b)=>String(b.created_at??'').localeCompare(String(a.created_at??'')));}async admins(initData:string){await this.access(initData,['super_admin']);const {data:accounts,error}=await this.supabase.client.from('admin_accounts').select('id,user_id,role_id,status,approved_at,created_at').order('created_at',{ascending:false});if(error)throw new Error('Administratorlar ro‘yxatini yuklash amalga oshmadi.');const userIds=[...new Set((accounts??[]).map((x:any)=>x.user_id))],roleIds=[...new Set((accounts??[]).map((x:any)=>x.role_id))];const [users,roles]=await Promise.all([userIds.length?this.supabase.client.from('app_users').select('id,first_name,last_name,nickname,telegram_username').in('id',userIds):Promise.resolve({data:[],error:null}),roleIds.length?this.supabase.client.from('admin_roles').select('id,code,title').in('id',roleIds):Promise.resolve({data:[],error:null})]);if(users.error||roles.error)throw new Error('Administrator ma’lumotlarini yuklash amalga oshmadi.');const userMap=new Map((users.data??[]).map((x:any)=>[x.id,x])),roleMap=new Map((roles.data??[]).map((x:any)=>[x.id,x]));return(accounts??[]).map((account:any)=>{const user:any=userMap.get(account.user_id),role:any=roleMap.get(account.role_id);return{...account,first_name:user?.first_name??null,last_name:user?.last_name??null,nickname:user?.nickname??null,telegram_username:user?.telegram_username??null,role_code:role?.code??'unknown',role_title:role?.title??'Noma’lum rol'};});}async revokeAdminAccount(initData:string,accountId:string){const admin=await this.access(initData,['super_admin']);if(!accountId)throw new BadRequestException('Administrator hisobini tanlang.');const {data:account,error}=await this.supabase.client.from('admin_accounts').select('id,user_id,role_id,status').eq('id',accountId).maybeSingle();if(error||!account)throw new NotFoundException('Administrator hisobi topilmadi.');if(account.user_id===admin.id)throw new BadRequestException('O‘zingizning administrator vakolatingizni bu yerdan bekor qila olmaysiz.');if(account.status!=='active')throw new BadRequestException('Bu administrator hisobi faol emas.');const {data:role,error:roleError}=await this.supabase.client.from('admin_roles').select('code').eq('id',account.role_id).maybeSingle();if(roleError)throw new Error('Administrator rolini tekshirish amalga oshmadi.');if(role?.code==='super_admin'){const {count,error:countError}=await this.supabase.client.from('admin_accounts').select('id',{count:'exact',head:true}).eq('role_id',account.role_id).eq('status','active');if(countError)throw new Error('Super Adminlar sonini tekshirish amalga oshmadi.');if((count??0)<=1)throw new BadRequestException('Oxirgi Super Admin vakolatini bekor qilib bo‘lmaydi.');}const {data,error:updateError}=await this.supabase.client.from('admin_accounts').update({status:'revoked',approved_by:admin.id,updated_at:new Date().toISOString()}).eq('id',accountId).select('id,status').single();if(updateError||!data)throw new Error('Administrator vakolatini bekor qilish amalga oshmadi.');await this.supabase.client.from('admin_audit_logs').insert({admin_user_id:admin.id,action:'revoke_admin_access',entity_type:'admin_account',entity_id:accountId,old_values:{status:'active'},new_values:{status:'revoked'}});return{success:true,account:data};}async settings(initData:string){await this.access(initData,['super_admin']);const {data,error}=await this.supabase.client.from('platform_settings').select('key,value');if(error)throw new Error('Tizim sozlamalarini yuklash amalga oshmadi.');const values=new Map((data??[]).map((row:any)=>[row.key,row.value]));const delay=Number(values.get('news_default_visibility_delay_hours')??48);return{registrationEnabled:values.get('registration_enabled')!==false,zakovatEnabled:values.get('zakovat_enabled')!==false,newsDefaultVisibilityDelayHours:Number.isInteger(delay)?Math.max(0,Math.min(48,delay)):48};}async updateSettings(initData:string,input:{registrationEnabled?:boolean;zakovatEnabled?:boolean;newsDefaultVisibilityDelayHours?:number}){const admin=await this.access(initData,['super_admin']);if(typeof input.registrationEnabled!=='boolean'||typeof input.zakovatEnabled!=='boolean')throw new BadRequestException('Tizim holati sozlamalari noto‘g‘ri.');const delay=Number(input.newsDefaultVisibilityDelayHours);if(!Number.isInteger(delay)||delay<0||delay>48)throw new BadRequestException('Yangilik ochilish vaqti 0–48 soat oralig‘ida bo‘lishi kerak.');const rows=[{key:'registration_enabled',value:input.registrationEnabled,updated_by:admin.id,updated_at:new Date().toISOString()},{key:'zakovat_enabled',value:input.zakovatEnabled,updated_by:admin.id,updated_at:new Date().toISOString()},{key:'news_default_visibility_delay_hours',value:delay,updated_by:admin.id,updated_at:new Date().toISOString()}];const {error}=await this.supabase.client.from('platform_settings').upsert(rows,{onConflict:'key'});if(error)throw new Error('Tizim sozlamalarini saqlash amalga oshmadi.');return this.settings(initData);}async overview(initData:string){
  await this.access(initData);
  const names=['app_users','classes','books','tests','assignments','zakovat_teams','news_posts'];
  const {data:adminAccounts,error:adminError}=await this.supabase.client.from('admin_accounts').select('user_id').eq('status','active');
  if(adminError)throw new Error('Administrator hisoblarini ajratish amalga oshmadi.');
  const adminIds=(adminAccounts??[]).map(account=>account.user_id).filter(Boolean);
  const excludeAdmins=(query:any)=>adminIds.length?query.not('id','in','('+adminIds.join(',')+')'):query;
  const counts=await Promise.all(names.map(async name=>{
    let query=this.supabase.client.from(name).select('*',{count:'exact',head:true});
    if(name==='app_users')query=excludeAdmins(query);
    const {count,error}=await query;
    if(error)throw new Error('Statistikani yuklashda xatolik: '+name);
    return[name,count??0] as const;
  }));
  const now=Date.now(),onlineSince=new Date(now-5*60*1000).toISOString();
  const tashkentNow=new Date(now+5*60*60*1000);tashkentNow.setUTCHours(0,0,0,0);
  const todayStart=new Date(tashkentNow.getTime()-5*60*60*1000).toISOString();
  let base=this.supabase.client.from('app_users').select('id,first_name,last_name,nickname,class_id,last_seen_at',{count:'exact'}).eq('registration_status','profile_completed');
  base=excludeAdmins(base);
  const [totalResult,onlineResult,todayResult,onlineListResult,milestonesResult]=await Promise.all([
    base,
    excludeAdmins(this.supabase.client.from('app_users').select('id',{count:'exact',head:true}).eq('registration_status','profile_completed').gte('last_seen_at',onlineSince)),
    excludeAdmins(this.supabase.client.from('app_users').select('id',{count:'exact',head:true}).eq('registration_status','profile_completed').gte('last_seen_at',todayStart)),
    excludeAdmins(this.supabase.client.from('app_users').select('id,first_name,last_name,nickname,class_id,last_seen_at').eq('registration_status','profile_completed').gte('last_seen_at',onlineSince).order('last_seen_at',{ascending:false}).limit(30)),
    this.supabase.client.rpc('get_first_500_star_achievers')
  ]);
  if(totalResult.error||onlineResult.error||todayResult.error||onlineListResult.error||milestonesResult.error)throw new Error('Faollik va yulduzlar marrasi ma’lumotlarini yuklash amalga oshmadi.');
  const classIds=[...new Set((onlineListResult.data??[]).map((x:any)=>x.class_id).filter(Boolean))];
  const classes=classIds.length?await this.supabase.client.from('classes').select('id,name').in('id',classIds):{data:[],error:null};
  if(classes.error)throw new Error('Onlayn o‘quvchilar sinflarini yuklash amalga oshmadi.');
  const classMap=new Map((classes.data??[]).map((x:any)=>[x.id,x.name]));
  const onlineStudents=(onlineListResult.data??[]).map((x:any)=>({id:x.id,firstName:x.first_name,lastName:x.last_name,nickname:x.nickname,className:classMap.get(x.class_id)??null,lastSeenAt:x.last_seen_at}));
  const first500Achievers=(milestonesResult.data??[]).map((x:any)=>({userId:x.user_id,firstName:x.first_name,lastName:x.last_name,nickname:x.nickname,className:x.class_name,starsAtMilestone:Number(x.stars_at_milestone),achievedAt:x.achieved_at}));
  return {...Object.fromEntries(counts),totalStudents:totalResult.count??0,onlineNow:onlineResult.count??0,todayActive:todayResult.count??0,onlineStudents,first500Achievers};
}async setStudentAccess(initData:string,userId:string,status:'blocked'|'profile_completed'){const admin=await this.access(initData,['super_admin','student_manager']);if(!userId||!['blocked','profile_completed'].includes(status))throw new BadRequestException('O‘quvchi holati noto‘g‘ri.');const {data:target,error:targetError}=await this.supabase.client.from('app_users').select('id,registration_status,profile_completed_at,first_name,last_name,nickname,class_id').eq('id',userId).maybeSingle();if(targetError||!target)throw new NotFoundException('O‘quvchi topilmadi.');if(!['profile_completed','blocked'].includes(target.registration_status))throw new BadRequestException('Faqat tasdiqlangan o‘quvchini bloklash yoki qayta ochish mumkin.');const {data:adminAccount,error:adminError}=await this.supabase.client.from('admin_accounts').select('id').eq('user_id',userId).eq('status','active').maybeSingle();if(adminError)throw new Error('Hisob turini tekshirish amalga oshmadi.');if(adminAccount)throw new ForbiddenException('Administrator hisobini o‘quvchilar bo‘limidan o‘zgartirib bo‘lmaydi.');if(status==='profile_completed'&&target.registration_status==='blocked'&&(!target.profile_completed_at||!target.first_name||!target.last_name||!target.nickname||!target.class_id))throw new BadRequestException('Profil ma’lumotlari to‘liq tasdiqlanmagan; bu hisobni o‘quvchi sifatida ochib bo‘lmaydi.');if(target.registration_status===status)return{success:true,user:{id:userId,registration_status:status}};const {data,error}=await this.supabase.client.from('app_users').update({registration_status:status,updated_at:new Date().toISOString()}).eq('id',userId).select('id,registration_status').single();if(error||!data)throw new Error('O‘quvchi kirish holatini yangilash amalga oshmadi.');await this.supabase.client.from('admin_audit_logs').insert({admin_user_id:admin.id,action:status==='blocked'?'block_student':'unblock_student',entity_type:'app_user',entity_id:userId,old_values:{registration_status:target.registration_status},new_values:{registration_status:status}});return{success:true,user:data};}async students(initData:string,input:{search?:string;classId?:string}){
  await this.access(initData,['super_admin','student_manager']);
  const {data:adminAccounts,error:adminError}=await this.supabase.client.from('admin_accounts').select('user_id').eq('status','active');
  if(adminError) throw new Error('Administrator hisoblarini ajratish amalga oshmadi.');
  const adminIds=(adminAccounts??[]).map(account=>account.user_id).filter(Boolean);
  let query=this.supabase.client.from('app_users').select('id,first_name,last_name,nickname,class_id,registration_status,created_at,telegram_username').order('created_at',{ascending:false}).limit(100);
  if(adminIds.length) query=query.not('id','in','('+adminIds.join(',')+')');
  if(input.classId) query=query.eq('class_id',input.classId);
  const term=input.search?.trim().replace(/[^\p{L}\p{N}_ -]/gu,'').slice(0,60);
  if(term) query=query.or('first_name.ilike.%'+term+'%,last_name.ilike.%'+term+'%,nickname.ilike.%'+term+'%');
  const {data,error}=await query;
  if(error) throw new Error('O‘quvchilar ro‘yxatini yuklash amalga oshmadi.');
  const [classesResult,rankingsResult]=await Promise.all([
    this.supabase.client.from('classes').select('id,name'),
    this.supabase.client.rpc('get_student_rankings'),
  ]);
  if(classesResult.error||rankingsResult.error) throw new Error('O‘quvchi statistikalarini yuklash amalga oshmadi.');
  const classMap=new Map((classesResult.data??[]).map(c=>[c.id,c.name]));
  const statsMap=new Map((rankingsResult.data??[]).map((row:any)=>[row.user_id,row]));
  return (data??[]).map(s=>{
    const stat:any=statsMap.get(s.id);
    return {...s,class_name:s.class_id?classMap.get(s.class_id)??null:null,
      stars:Number(stat?.total_stars??0),level:stat?.level_name??(s.registration_status==='profile_completed'?'Boshlovchi':'—'),
      rank:Number(stat?.school_rank??0),completed_tests:Number(stat?.completed_tests??0),completed_games:Number(stat?.completed_games??0)};
  });
}async classes(initData:string){await this.access(initData,['super_admin','student_manager']);const {data,error}=await this.supabase.client.from('classes').select('id,name,grade,section,is_active,sort_order').order('sort_order');if(error)throw new Error('Sinflarni yuklash amalga oshmadi.');return data??[];}async createClass(initData:string,name:string){await this.access(initData,['super_admin','student_manager']);const normalized=name.trim().toUpperCase();const match=normalized.match(/^(5|6|7|8|9|10|11)-([A-Z])$/);if(!match)throw new BadRequestException('Sinf nomi 5-A dan 11-A gacha bo‘lgan formatda bo‘lishi kerak.');const grade=Number(match[1]);const section=match[2];const {data,error}=await this.supabase.client.from('classes').insert({name:normalized,grade,section,is_active:true,sort_order:grade*10}).select('id,name,grade,section,is_active').single();if(error?.code==='23505')throw new BadRequestException('Bu sinf allaqachon mavjud.');if(error||!data)throw new Error('Sinf yaratilmadi.');return data;}async toggleClass(initData:string,classId:string,isActive:boolean){await this.access(initData,['super_admin','student_manager']);if(!classId)throw new BadRequestException('Sinf ID kiritilmagan.');const {data,error}=await this.supabase.client.from('classes').update({is_active:isActive}).eq('id',classId).select('id,name,is_active').single();if(error?.code==='PGRST116')throw new NotFoundException('Sinf topilmadi.');if(error||!data)throw new Error('Sinf holatini yangilash amalga oshmadi.');return data;}
async testClasses(initData:string){await this.access(initData,['super_admin','test_manager']);const {data,error}=await this.supabase.client.from('classes').select('id,name,grade,section,is_active,sort_order').eq('is_active',true).order('sort_order');if(error)throw new Error('Test sinflarini yuklash amalga oshmadi.');return data??[];}async testSubjects(initData:string){await this.access(initData,['super_admin','test_manager']);const {data,error}=await this.supabase.client.from('subjects').select('id,name').eq('is_active',true).order('name');if(error)throw new Error('Test fanlarini yuklash amalga oshmadi.');return data??[];}async tests(initData:string){await this.access(initData,['super_admin','test_manager']);const {data,error}=await this.supabase.client.from('tests').select('id,title,description,class_id,subject_id,status,duration_seconds,reward_stars,available_from,available_until,created_at').order('created_at',{ascending:false}).limit(100);if(error)throw new Error('Testlar ro‘yxatini yuklash amalga oshmadi.');const ids=(data??[]).map(x=>x.id);const counts=ids.length?await this.supabase.client.from('test_questions').select('test_id').in('test_id',ids):{data:[],error:null};if(counts.error)throw new Error('Test savollari sonini yuklash amalga oshmadi.');const map=new Map<string,number>();for(const q of counts.data??[])map.set(q.test_id,(map.get(q.test_id)??0)+1);return(data??[]).map(x=>({...x,question_count:map.get(x.id)??0}));}
async createTest(initData:string,input:{title?:string;description?:string;classId?:string;subjectId?:string;durationSeconds?:number;rewardStars?:number;questions?:{questionText:string;options:string[];correctOptionIndex:number;explanation?:string}[]}){const admin=await this.access(initData,['super_admin','test_manager']);const title=String(input.title??'').trim();const classId=String(input.classId??'');const subjectId=String(input.subjectId??'');if(!classId)throw new BadRequestException('Test uchun sinfni tanlash majburiy.');if(!subjectId)throw new BadRequestException('Test uchun fanni tanlash majburiy.');const [classResult,subjectResult]=await Promise.all([this.supabase.client.from('classes').select('id').eq('id',classId).eq('is_active',true).maybeSingle(),this.supabase.client.from('subjects').select('id').eq('id',subjectId).eq('is_active',true).maybeSingle()]);if(classResult.error||!classResult.data)throw new BadRequestException('Tanlangan sinf faol emas yoki topilmadi.');if(subjectResult.error||!subjectResult.data)throw new BadRequestException('Tanlangan fan faol emas yoki topilmadi.');const questions=Array.isArray(input.questions)?input.questions:[];const duration=Number(input.durationSeconds??0);const stars=Number(input.rewardStars??0);if(title.length<3||title.length>180)throw new BadRequestException('Test nomi 3–180 belgi bo‘lishi kerak.');if(!questions.length||questions.length>100)throw new BadRequestException('Testda 1–100 ta savol bo‘lishi kerak.');if(!Number.isInteger(duration)||duration<0||duration>14400||!Number.isInteger(stars)||stars<0||stars>100)throw new BadRequestException('Vaqt yoki yulduz miqdori noto‘g‘ri.');for(const q of questions){const text=String(q.questionText??'').trim();const options=Array.isArray(q.options)?q.options.map(x=>String(x).trim()):[];if(text.length<5||text.length>2000||options.length<2||options.length>6||options.some(x=>!x||x.length>300)||!Number.isInteger(q.correctOptionIndex)||q.correctOptionIndex<0||q.correctOptionIndex>=options.length)throw new BadRequestException('Savol matni, variantlari yoki to‘g‘ri javobi noto‘g‘ri.');}const {data:test,error}=await this.supabase.client.from('tests').insert({title,description:String(input.description??'').trim()||null,duration_seconds:duration||null,reward_stars:stars,status:'draft',class_id:classId,subject_id:subjectId,created_by:admin.id}).select('id,title,status').single();if(error||!test)throw new Error('Test qoralamasi yaratilmadi.');const rows=questions.map((q,index)=>({test_id:test.id,question_text:q.questionText.trim(),options:q.options.map(x=>String(x).trim()),correct_option_index:q.correctOptionIndex,explanation:String(q.explanation??'').trim()||null,sort_order:index+1}));const {error:questionError}=await this.supabase.client.from('test_questions').insert(rows);if(questionError){await this.supabase.client.from('tests').delete().eq('id',test.id);throw new Error('Test savollarini saqlash amalga oshmadi: '+questionError.message);}return{...test,question_count:rows.length};}
async publishTest(initData:string,testId:string,published:boolean){await this.access(initData,['super_admin','test_manager']);if(!testId)throw new BadRequestException('Test tanlanmagan.');const {data:target,error:targetError}=await this.supabase.client.from('tests').select('id,class_id').eq('id',testId).maybeSingle();if(targetError||!target)throw new NotFoundException('Test topilmadi.');if(published){if(!target.class_id)throw new BadRequestException('Testni e’lon qilishdan oldin unga aniq sinf biriktiring.');const {data:targetClass,error:classError}=await this.supabase.client.from('classes').select('id').eq('id',target.class_id).eq('is_active',true).maybeSingle();if(classError||!targetClass)throw new BadRequestException('Test biriktirilgan sinf faol emas.');const {count,error:countError}=await this.supabase.client.from('test_questions').select('id',{count:'exact',head:true}).eq('test_id',testId);if(countError||!count)throw new BadRequestException('E’lon qilishdan oldin testga kamida bitta savol qo‘shing.');}const {data,error}=await this.supabase.client.from('tests').update({status:published?'published':'draft',updated_at:new Date().toISOString()}).eq('id',testId).select('id,title,status').maybeSingle();if(error||!data)throw new NotFoundException('Test topilmadi yoki holatini o‘zgartirib bo‘lmadi.');return data;}
async news(initData:string){await this.access(initData,['super_admin','content_manager']);const {data,error}=await this.supabase.client.from('news_posts').select('id,title,body,media_items,image_paths,status,published_at,visible_at,visibility_delay_hours,created_at').order('created_at',{ascending:false}).limit(50);if(error)throw new Error('Yangiliklarni yuklash amalga oshmadi.');return data??[];}
async uploadNewsMedia(initData:string,input:{fileBase64?:string;fileName?:string;mimeType?:string}){
  const user=await this.access(initData,['super_admin','content_manager']);
  const mime=String(input.mimeType??'').toLowerCase();
  const allowed:Record<string,{kind:'image'|'video'|'audio';ext:string}>={'image/jpeg':{kind:'image',ext:'jpg'},'image/png':{kind:'image',ext:'png'},'image/webp':{kind:'image',ext:'webp'},'video/mp4':{kind:'video',ext:'mp4'},'video/webm':{kind:'video',ext:'webm'},'audio/mpeg':{kind:'audio',ext:'mp3'},'audio/mp3':{kind:'audio',ext:'mp3'},'audio/mp4':{kind:'audio',ext:'m4a'},'audio/ogg':{kind:'audio',ext:'ogg'},'audio/wav':{kind:'audio',ext:'wav'}};
  const format=allowed[mime];
  if(!format) throw new BadRequestException('Faqat JPG, PNG, WEBP, MP4, WEBM, MP3, M4A, OGG yoki WAV fayllari mumkin.');
  if(typeof input.fileBase64!=='string'||!input.fileBase64) throw new BadRequestException('Media fayl topilmadi.');
  const buffer=Buffer.from(input.fileBase64,'base64');
  if(!buffer.length||buffer.length>3*1024*1024) throw new BadRequestException('Media fayl 3 MB dan oshmasligi kerak.');
  const safeName=String(input.fileName??'media').replace(/[^a-zA-Z0-9._-]/g,'_').slice(0,100);
  const path=user.id+'/'+randomUUID()+'.'+format.ext;
  const {error}=await this.supabase.client.storage.from('news-media').upload(path,buffer,{contentType:mime,upsert:false});
  if(error) throw new Error('Media faylni yuklash amalga oshmadi: '+error.message);
  const url=this.supabase.client.storage.from('news-media').getPublicUrl(path).data.publicUrl;
  return {path,url,kind:format.kind,mime_type:mime,file_name:safeName};
}
async createNews(initData:string,input:{title?:string;body?:string;mediaItems?:{path:string;url:string;kind:string;mime_type:string;file_name:string}[];visibilityDelayHours?:number}){
  const user=await this.access(initData,['super_admin','content_manager']);
  const title=input.title?.trim();const body=input.body?.trim();
  if(!title||title.length>120||!body||body.length<10||body.length>5000)throw new BadRequestException('Sarlavha 1–120 belgi, matn esa 10–5000 belgi bo‘lishi kerak.');
  const mediaItems=Array.isArray(input.mediaItems)?input.mediaItems:[];const delay=Number(input.visibilityDelayHours??48);if(!Number.isInteger(delay)||delay<0||delay>48)throw new BadRequestException('Yangilikni ochish muddati 0–48 soat oralig‘ida bo‘lishi kerak.');
  if(mediaItems.length>8||mediaItems.some(item=>!item||typeof item.path!=='string'||!item.path.startsWith(user.id+'/')||typeof item.url!=='string'||!['image','video','audio'].includes(item.kind)||typeof item.mime_type!=='string'))throw new BadRequestException('Yangilik media fayllari noto‘g‘ri yoki ruxsatsiz.');
  const {data,error}=await this.supabase.client.from('news_posts').insert({title,body,media_items:mediaItems,visibility_delay_hours:delay,status:'draft',created_by:user.id}).select('id,title,body,media_items,status,published_at,visible_at,visibility_delay_hours,created_at').single();
  if(error||!data)throw new Error('Yangilik qoralama sifatida saqlanmadi.');
  return data;
}
async publishNews(initData:string,id:string,published:boolean){await this.access(initData,['super_admin','content_manager']);if(!id)throw new BadRequestException('Yangilik ID kiritilmagan.');const {data:existing,error:readError}=await this.supabase.client.from('news_posts').select('id,visibility_delay_hours').eq('id',id).maybeSingle();if(readError||!existing)throw new NotFoundException('Yangilik topilmadi.');const publishedAt=published?new Date():null;const visibleAt=publishedAt?new Date(publishedAt.getTime()+Math.max(0,Math.min(48,Number(existing.visibility_delay_hours??48)))*3600000):null;const {data,error}=await this.supabase.client.from('news_posts').update({status:published?'published':'draft',published_at:publishedAt?.toISOString()??null,visible_at:visibleAt?.toISOString()??null}).eq('id',id).select('id,title,status,published_at,visible_at,visibility_delay_hours').single();if(error?.code==='PGRST116')throw new NotFoundException('Yangilik topilmadi.');if(error||!data)throw new Error('Yangilik holatini o‘zgartirib bo‘lmadi.');return data;}

async moderationReports(initData:string){
  await this.access(initData,['super_admin','student_manager','moderator']);
  const {data,error}=await this.supabase.client.from('reports').select('id,reporter_id,reported_user_id,message_id,post_id,reason,details,status,resolution,created_at').order('created_at',{ascending:false}).limit(150);
  if(error)throw new Error('Shikoyatlar ro‘yxatini yuklash amalga oshmadi.');
  if(!data?.length)return [];
  const userIds=[...new Set(data.flatMap((x:any)=>[x.reporter_id,x.reported_user_id]).filter(Boolean))],messageIds=data.map((x:any)=>x.message_id).filter(Boolean),postIds=data.map((x:any)=>x.post_id).filter(Boolean);
  const [users,messages,posts]=await Promise.all([
    userIds.length?this.supabase.client.from('app_users').select('id,first_name,last_name,nickname').in('id',userIds):Promise.resolve({data:[],error:null}),
    messageIds.length?this.supabase.client.from('chat_messages').select('id,body,message_type,deleted_at').in('id',messageIds):Promise.resolve({data:[],error:null}),
    postIds.length?this.supabase.client.from('student_posts').select('id,caption,image_path,status').in('id',postIds):Promise.resolve({data:[],error:null}),
  ]);
  if(users.error||messages.error||posts.error)throw new Error('Shikoyat tafsilotlarini yuklash amalga oshmadi.');
  const userMap=new Map((users.data??[]).map((x:any)=>[x.id,x])),messageMap=new Map((messages.data??[]).map((x:any)=>[x.id,x])),postMap=new Map((posts.data??[]).map((x:any)=>[x.id,x]));
  return await Promise.all(data.map(async(report:any)=>{
    const reporter:any=userMap.get(report.reporter_id),reported:any=userMap.get(report.reported_user_id),post:any=postMap.get(report.post_id),message:any=messageMap.get(report.message_id);
    let imageUrl:string|null=null;if(post?.image_path){const signed=await this.supabase.client.storage.from('student-posts').createSignedUrl(post.image_path,3600);if(!signed.error)imageUrl=signed.data.signedUrl;}
    return {...report,reporter:reporter?{id:reporter.id,name:[reporter.first_name,reporter.last_name].filter(Boolean).join(' ')||reporter.nickname}:null,reportedUser:reported?{id:reported.id,name:[reported.first_name,reported.last_name].filter(Boolean).join(' ')||reported.nickname}:null,post:post?{id:post.id,caption:post.caption,status:post.status,imageUrl}:null,message:message?{id:message.id,body:message.body,messageType:message.message_type,deleted:Boolean(message.deleted_at)}:null};
  }));
}
async reviewModerationReport(initData:string,reportId:string,decision:'resolved'|'rejected',resolution=''){
  const admin=await this.access(initData,['super_admin','student_manager','moderator']);
  if(!reportId||!['resolved','rejected'].includes(decision))throw new BadRequestException('Shikoyat qarori noto‘g‘ri.');
  const {data:report,error:reportError}=await this.supabase.client.from('reports').select('id,post_id,message_id').eq('id',reportId).eq('status','pending').maybeSingle();
  if(reportError||!report)throw new NotFoundException('Ko‘rib chiqilayotgan shikoyat topilmadi.');
  const {data,error}=await this.supabase.client.from('reports').update({status:decision,reviewed_by:admin.id,reviewed_at:new Date().toISOString(),resolution:String(resolution).trim().slice(0,1000)||null}).eq('id',reportId).select('id,status').single();
  if(error||!data)throw new Error('Shikoyat qarorini saqlash amalga oshmadi.');
  if(decision==='resolved'&&report.post_id)await this.supabase.client.from('student_posts').update({status:'hidden',updated_at:new Date().toISOString()}).eq('id',report.post_id);
  if(decision==='resolved'&&report.message_id)await this.supabase.client.from('chat_messages').update({deleted_at:new Date().toISOString(),body:null,file_path:null}).eq('id',report.message_id);
  return data;
}
async supportConversations(initData:string){
  const admin=await this.access(initData,['super_admin','student_manager','moderator']);
  const {data:conversations,error}=await this.supabase.client.from('admin_support_conversations').select('id,student_id,room_id,status,subject,created_at,updated_at,closed_at').order('updated_at',{ascending:false}).limit(100);
  if(error)throw new Error('Murojaatlar ro‘yxatini yuklash amalga oshmadi.');
  if(!conversations?.length)return [];
  const adminAccounts=await this.supabase.client.from('admin_accounts').select('user_id').eq('status','active');
  if(adminAccounts.error)throw new Error('Administratorlar ro‘yxatini yuklash amalga oshmadi.');
  const adminIds=[...new Set([admin.id,...(adminAccounts.data??[]).map((x:any)=>x.user_id).filter(Boolean)])];
  await this.supabase.client.from('chat_members').upsert(conversations.flatMap((x:any)=>adminIds.map(userId=>({room_id:x.room_id,user_id:userId}))),{onConflict:'room_id,user_id',ignoreDuplicates:true});
  const studentIds=[...new Set(conversations.map((x:any)=>x.student_id))],roomIds=conversations.map((x:any)=>x.room_id);
  const [students,messages,members]=await Promise.all([
    this.supabase.client.from('app_users').select('id,first_name,last_name,nickname,telegram_username,class_id').in('id',studentIds),
    this.supabase.client.from('chat_messages').select('id,room_id,sender_id,body,message_type,created_at').in('room_id',roomIds).is('deleted_at',null).order('created_at',{ascending:false}).limit(500),
    this.supabase.client.from('chat_members').select('room_id,last_read_at').in('room_id',roomIds).eq('user_id',admin.id),
  ]);
  if(students.error||messages.error||members.error)throw new Error('Murojaat tafsilotlarini yuklash amalga oshmadi.');
  const classIds=[...new Set((students.data??[]).map((x:any)=>x.class_id).filter(Boolean))];
  const classes=classIds.length?await this.supabase.client.from('classes').select('id,name').in('id',classIds):{data:[],error:null};
  if(classes.error)throw new Error('Sinf ma’lumotlarini yuklash amalga oshmadi.');
  const classMap=new Map((classes.data??[]).map((x:any)=>[x.id,x.name])),studentMap=new Map((students.data??[]).map((x:any)=>[x.id,x]));
  return conversations.map((conv:any)=>{
    const student:any=studentMap.get(conv.student_id),roomMessages=(messages.data??[]).filter((x:any)=>x.room_id===conv.room_id),last=roomMessages[0]??null;
    const readAt=members.data?.find((x:any)=>x.room_id===conv.room_id)?.last_read_at;
    const unread=roomMessages.filter((x:any)=>x.sender_id===conv.student_id&&(!readAt||new Date(x.created_at)>new Date(readAt))).length;
    return {...conv,student:student?{id:student.id,firstName:student.first_name,lastName:student.last_name,nickname:student.nickname,telegramUsername:student.telegram_username,className:classMap.get(student.class_id)??null}:null,lastMessage:last?{body:last.body,messageType:last.message_type,createdAt:last.created_at,senderId:last.sender_id}:null,unread};
  });
}
async supportMessages(initData:string,conversationId:string){
  const admin=await this.access(initData,['super_admin','student_manager','moderator']);
  const {data:conv,error}=await this.supabase.client.from('admin_support_conversations').select('id,room_id,student_id,status,subject').eq('id',conversationId).maybeSingle();
  if(error||!conv)throw new NotFoundException('Murojaat topilmadi.');
  const membership=await this.supabase.client.from('chat_members').upsert({room_id:conv.room_id,user_id:admin.id},{onConflict:'room_id,user_id',ignoreDuplicates:true});
  if(membership.error)throw new Error('Murojaatga ulanish amalga oshmadi.');
  const [messages,student]=await Promise.all([
    this.supabase.client.from('chat_messages').select('id,sender_id,message_type,body,file_path,reply_to_id,forwarded_from_id,edited_at,deleted_at,created_at').eq('room_id',conv.room_id).order('created_at',{ascending:true}).limit(200),
    this.supabase.client.from('app_users').select('id,first_name,last_name,nickname').eq('id',conv.student_id).maybeSingle(),
  ]);
  if(messages.error||student.error)throw new Error('Murojaat xabarlarini yuklash amalga oshmadi.');
  await this.supabase.client.from('chat_members').update({last_read_at:new Date().toISOString()}).eq('room_id',conv.room_id).eq('user_id',admin.id);
  const data=await Promise.all((messages.data??[]).map(async(x:any)=>{let mediaUrl:string|null=null;if(x.file_path){const signed=await this.supabase.client.storage.from('chat-media').createSignedUrl(x.file_path,3600);if(!signed.error)mediaUrl=signed.data.signedUrl;}return {...x,mediaUrl,sender:{name:x.sender_id===conv.student_id?[student.data?.first_name,student.data?.last_name].filter(Boolean).join(' '):'Administrator'}};}));
  return {conversation:conv,student:student.data,messages:data};
}
async sendSupportReply(initData:string,conversationId:string,body:string){
  const admin=await this.access(initData,['super_admin','student_manager','moderator']),message=String(body??'').trim();
  if(!conversationId||!message||message.length>3000)throw new BadRequestException('Javob 1–3000 belgi oralig‘ida bo‘lishi kerak.');
  const {data:conv,error}=await this.supabase.client.from('admin_support_conversations').select('id,room_id,student_id,status').eq('id',conversationId).maybeSingle();
  if(error||!conv)throw new NotFoundException('Murojaat topilmadi.');
  if(conv.status!=='open')throw new BadRequestException('Yopilgan murojaatga javob yuborib bo‘lmaydi.');
  const inserted=await this.supabase.client.from('chat_messages').insert({room_id:conv.room_id,sender_id:admin.id,message_type:'text',body:message}).select('id,created_at').single();
  if(inserted.error||!inserted.data)throw new Error('Administrator javobi yuborilmadi.');
  await this.supabase.client.from('admin_support_conversations').update({updated_at:new Date().toISOString()}).eq('id',conversationId);
  await this.supabase.client.from('notifications').insert({user_id:conv.student_id,type:'admin_support_reply',title:'Administrator javob berdi',body:'Murojaatingizga yangi javob keldi.',payload:{conversationId}});
  return {success:true,id:inserted.data.id,created_at:inserted.data.created_at};
}
async setSupportStatus(initData:string,conversationId:string,status:'open'|'closed'){
  await this.access(initData,['super_admin','student_manager','moderator']);
  if(!conversationId||!['open','closed'].includes(status))throw new BadRequestException('Murojaat holati noto‘g‘ri.');
  const {data,error}=await this.supabase.client.from('admin_support_conversations').update({status,closed_at:status==='closed'?new Date().toISOString():null,updated_at:new Date().toISOString()}).eq('id',conversationId).select('id,status').maybeSingle();
  if(error||!data)throw new NotFoundException('Murojaat topilmadi.');
  return data;
}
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
    .select('id,title,author,description,cover_path,subject_id,reading_reward_stars,status,created_at')
    .order('created_at',{ascending:false}).limit(100);
  if(error) throw new Error('Kitoblar ro‘yxatini yuklash amalga oshmadi.');
  return data??[];
}
async createBook(initData:string,input:{title?:string;author?:string;description?:string;pdfBase64?:string;fileName?:string;readingRewardStars?:number}){
  const user=await this.access(initData,['super_admin','content_manager']);
  const title=input.title?.trim();
  const author=input.author?.trim()||null;
  const description=input.description?.trim()||null;const reward=Number(input.readingRewardStars??5);if(!Number.isInteger(reward)||reward<0||reward>100)throw new BadRequestException('Kitob mukofoti 0–100 yulduz oralig‘ida bo‘lishi kerak.');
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
    title,author,description,reading_reward_stars:reward,pdf_path:storagePath,status:'published',published_at:new Date().toISOString(),created_by:user.id
  }).select('id,title,author,description,reading_reward_stars,status,created_at').single();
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

async zakovatDashboard(initData:string){
  await this.access(initData,['super_admin','content_manager','game_manager']);
  const [teams,competitions]=await Promise.all([
    this.supabase.client.from('zakovat_teams').select('id,name,status,captain_user_id,created_at,admin_note').order('created_at',{ascending:false}).limit(100),
    this.supabase.client.from('zakovat_competitions').select('id,title,status,starts_at,question_count,min_teams,max_teams,created_at').order('created_at',{ascending:false}).limit(50),
  ]);
  if(teams.error||competitions.error) throw new Error('Zakovat boshqaruv ma’lumotlarini yuklash amalga oshmadi.');
  const teamIds=(teams.data??[]).map((x:any)=>x.id);
  const [members,people]=await Promise.all([
    teamIds.length?this.supabase.client.from('zakovat_team_members').select('team_id,user_id,member_role,status').in('team_id',teamIds).eq('status','active'):{data:[],error:null},
    teamIds.length?this.supabase.client.from('zakovat_team_members').select('user_id').in('team_id',teamIds).eq('status','active'):{data:[],error:null},
  ]);
  if(members.error||people.error) throw new Error('Zakovat jamoa tarkibini yuklash amalga oshmadi.');
  const userIds=[...new Set((people.data??[]).map((x:any)=>x.user_id))];
  const users=userIds.length?await this.supabase.client.from('app_users').select('id,first_name,last_name,nickname,class_id').in('id',userIds):{data:[],error:null};
  if(users.error) throw new Error('Zakovat a’zolari ma’lumotlarini yuklash amalga oshmadi.');
  const userMap=new Map((users.data??[]).map((x:any)=>[x.id,x]));
  const membersByTeam=new Map<string,any[]>();
  for(const member of members.data??[]) membersByTeam.set(member.team_id,[...(membersByTeam.get(member.team_id)??[]),{...userMap.get(member.user_id),role:member.member_role}]);
  return {teams:(teams.data??[]).map((team:any)=>({...team,members:membersByTeam.get(team.id)??[]})),competitions:competitions.data??[]};
}

async reviewZakovatTeam(initData:string,teamId:string,decision:'approve'|'reject',note?:string){
  const admin=await this.access(initData,['super_admin','content_manager','game_manager']);
  if(!teamId||!['approve','reject'].includes(decision)) throw new BadRequestException('Jamoa qarori noto‘g‘ri.');
  const {data:team,error}=await this.supabase.client.from('zakovat_teams').select('id,name,status').eq('id',teamId).maybeSingle();
  if(error||!team) throw new NotFoundException('Jamoa topilmadi.');
  const retryApproval=decision==='approve'&&team.status==='approved';
  if(team.status!=='pending'&&!retryApproval) throw new BadRequestException('Faqat kutilayotgan jamoani ko‘rib chiqish mumkin.');
  const {data:members,error:membersError}=await this.supabase.client.from('zakovat_team_members').select('user_id').eq('team_id',teamId).eq('status','active');
  if(membersError) throw new Error('Jamoa a’zolarini tekshirish amalga oshmadi.');
  if(decision==='approve'){
    if((members??[]).length<3||(members??[]).length>6) throw new BadRequestException('Jamoada 3–6 nafar faol a’zo bo‘lishi kerak.');
    const {data:existingRoom,error:roomLookupError}=await this.supabase.client.from('chat_rooms').select('id').eq('room_type','team').eq('team_id',teamId).maybeSingle();
    if(roomLookupError) throw new Error('Jamoa chatini tekshirish amalga oshmadi.');
    let roomId=existingRoom?.id;
    if(!roomId){
      const {data:room,error:roomError}=await this.supabase.client.from('chat_rooms').insert({room_type:'team',team_id:teamId}).select('id').single();
      if(roomError||!room) throw new Error('Jamoa chatini yaratish amalga oshmadi.');
      roomId=room.id;
    }
    const chatMembers=(members??[]).map((m:any)=>({room_id:roomId,user_id:m.user_id}));
    if(chatMembers.length){
      const {error:chatMemberError}=await this.supabase.client.from('chat_members').upsert(chatMembers,{onConflict:'room_id,user_id',ignoreDuplicates:true});
      if(chatMemberError) throw new Error('Jamoa chatiga a’zolarni qo‘shish amalga oshmadi.');
    }
    if(!retryApproval){
      const {data:updated,error:updateError}=await this.supabase.client.from('zakovat_teams').update({
        status:'approved',admin_note:String(note??'').trim().slice(0,500)||null,
        reviewed_by:admin.id,reviewed_at:new Date().toISOString(),updated_at:new Date().toISOString()
      }).eq('id',teamId).eq('status','pending').select('id,name,status,admin_note').single();
      if(updateError||!updated) throw new Error('Jamoa tasdig‘ini saqlash amalga oshmadi.');
      return {success:true,team:updated,chatRoomId:roomId};
    }
    return {success:true,team,chatRoomId:roomId};
  }
  const {data:updated,error:updateError}=await this.supabase.client.from('zakovat_teams').update({
    status:'rejected',admin_note:String(note??'').trim().slice(0,500)||null,
    reviewed_by:admin.id,reviewed_at:new Date().toISOString(),updated_at:new Date().toISOString()
  }).eq('id',teamId).eq('status','pending').select('id,name,status,admin_note').single();
  if(updateError||!updated) throw new Error('Jamoa qarorini saqlash amalga oshmadi.');
  const {error:memberReleaseError}=await this.supabase.client.from('zakovat_team_members').update({status:'removed',left_at:new Date().toISOString()}).eq('team_id',teamId).eq('status','active');
  const {error:inviteCancelError}=await this.supabase.client.from('zakovat_team_invitations').update({status:'cancelled',responded_at:new Date().toISOString()}).eq('team_id',teamId).eq('status','pending');
  if(memberReleaseError||inviteCancelError) throw new Error('Rad etilgan jamoa a’zolarini bo‘shatish amalga oshmadi.');
  return {success:true,team:updated};
}
async createZakovatCompetition(initData:string,input:{title?:string;description?:string;questionCount?:number;minTeams?:number;maxTeams?:number;firstPlaceStars?:number;secondPlaceStars?:number;thirdPlaceStars?:number;startsAt?:string}){
  const admin=await this.access(initData,['super_admin','content_manager','game_manager']);
  const title=String(input.title??'').trim();const questionCount=Number(input.questionCount);
  const minTeams=Number(input.minTeams??3);const maxTeams=Number(input.maxTeams??5);
  const first=Number(input.firstPlaceStars??10);const second=Number(input.secondPlaceStars??5);const third=Number(input.thirdPlaceStars??3);
  if(title.length<3||title.length>100) throw new BadRequestException('Musobaqa nomi 3–100 belgi bo‘lishi kerak.');
  if(!Number.isInteger(questionCount)||questionCount<1||questionCount>100) throw new BadRequestException('Savollar soni 1–100 oralig‘ida bo‘lishi kerak.');
  if(!Number.isInteger(minTeams)||!Number.isInteger(maxTeams)||minTeams<3||maxTeams>5||minTeams>maxTeams) throw new BadRequestException('Musobaqada 3–5 ta jamoa qatnashishi mumkin.');
  if([first,second,third].some(x=>!Number.isInteger(x)||x<0||x>100)) throw new BadRequestException('Yulduz mukofotlari 0–100 oralig‘ida butun son bo‘lishi kerak.');
  const {data,error}=await this.supabase.client.from('zakovat_competitions').insert({
    title,description:String(input.description??'').trim().slice(0,1000)||null,status:'registration',
    question_count:questionCount,min_teams:minTeams,max_teams:maxTeams,
    first_place_stars:first,second_place_stars:second,third_place_stars:third,
    starts_at:input.startsAt||null,created_by:admin.id
  }).select('*').single();
  if(error||!data) throw new Error('Zakovat musobaqasini yaratish amalga oshmadi.');
  return data;
}

async saveZakovatQuestion(initData:string,input:{competitionId?:string;questionId?:string;questionText?:string;correctAnswer?:string;timeLimitSeconds?:number;points?:number;answerMode?:'manual'|'exact';imageBase64?:string;fileName?:string;removeImage?:boolean}){
  await this.access(initData,['super_admin','content_manager','game_manager']);
  const competitionId=String(input.competitionId??'');const questionText=String(input.questionText??'').trim();const correctAnswer=String(input.correctAnswer??'').trim();
  const time=Number(input.timeLimitSeconds??60);const points=Number(input.points??1);
  if(!competitionId||questionText.length<5||questionText.length>3000||correctAnswer.length<1||correctAnswer.length>500) throw new BadRequestException('Savol yoki to‘g‘ri javob noto‘g‘ri kiritilgan.');
  if(!Number.isInteger(time)||time<10||time>900||!Number.isInteger(points)||points<1||points>100) throw new BadRequestException('Vaqt 10–900 soniya, ball 1–100 oralig‘ida bo‘lishi kerak.');
  const {data:competition,error:competitionError}=await this.supabase.client.from('zakovat_competitions').select('id,status,question_count').eq('id',competitionId).maybeSingle();
  if(competitionError||!competition) throw new NotFoundException('Musobaqa topilmadi.');
  if(!['draft','registration','ready'].includes(competition.status)) throw new BadRequestException('Boshlangan musobaqa savollarini o‘zgartirib bo‘lmaydi.');
  let imagePath:string|null=null;
  if(input.imageBase64){
    const base64=String(input.imageBase64).replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/,'');
    const buffer=Buffer.from(base64,'base64');
    if(!buffer.length||buffer.length>3*1024*1024) throw new BadRequestException('Rasm 3 MB dan oshmasligi kerak.');
    const fileName=String(input.fileName??'question.webp').toLowerCase();
    const mime=fileName.endsWith('.png')?'image/png':fileName.endsWith('.jpg')||fileName.endsWith('.jpeg')?'image/jpeg':fileName.endsWith('.webp')?'image/webp':'';
    if(!mime) throw new BadRequestException('Faqat JPG, PNG yoki WEBP rasm yuklash mumkin.');
    imagePath=competitionId+'/'+randomUUID()+'.'+(mime==='image/png'?'png':mime==='image/jpeg'?'jpg':'webp');
    const {error:uploadError}=await this.supabase.client.storage.from('zakovat-question-images').upload(imagePath,buffer,{contentType:mime,upsert:false});
    if(uploadError) throw new Error('Savol rasmi yuklanmadi.');
  }
  const table=this.supabase.client.from('zakovat_questions');
  if(input.questionId){
    const {data:existing,error:existingError}=await table.select('id,sort_order,image_path').eq('id',input.questionId).eq('competition_id',competitionId).maybeSingle();
    if(existingError||!existing) throw new NotFoundException('Savol topilmadi.');
    const {data,error}=await this.supabase.client.from('zakovat_questions').update({
      question_text:questionText,correct_answer:correctAnswer,answer_text:correctAnswer,time_limit_seconds:time,points,
      answer_mode:input.answerMode==='exact'?'exact':'manual',
      image_path:input.removeImage?null:(imagePath??existing.image_path),updated_at:new Date().toISOString()
    }).eq('id',input.questionId).select('*').single();
    if(error||!data) throw new Error('Savolni yangilash amalga oshmadi.');
    return data;
  }
  const {count,error:countError}=await this.supabase.client.from('zakovat_questions').select('*',{count:'exact',head:true}).eq('competition_id',competitionId);
  if(countError) throw new Error('Savollar sonini tekshirish amalga oshmadi.');
  if((count??0)>=Number(competition.question_count)) throw new BadRequestException('Belgilangan savollar soniga yetdingiz.');
  const {data,error}=await this.supabase.client.from('zakovat_questions').insert({
    competition_id:competitionId,sort_order:(count??0)+1,question_text:questionText,
    correct_answer:correctAnswer,answer_text:correctAnswer,time_limit_seconds:time,points,
    answer_mode:input.answerMode==='exact'?'exact':'manual',image_path:imagePath
  }).select('*').single();
  if(error||!data) throw new Error('Savolni saqlash amalga oshmadi.');
  return data;
}

async deleteZakovatQuestion(initData:string,questionId:string){
  await this.access(initData,['super_admin','content_manager','game_manager']);
  const {data:question,error}=await this.supabase.client.from('zakovat_questions').select('id,competition_id,image_path').eq('id',questionId).maybeSingle();
  if(error||!question) throw new NotFoundException('Savol topilmadi.');
  const {data:competition}=await this.supabase.client.from('zakovat_competitions').select('status').eq('id',question.competition_id).maybeSingle();
  if(!competition||!['draft','registration','ready'].includes(competition.status)) throw new BadRequestException('Musobaqa boshlanganidan keyin savol o‘chirib bo‘lmaydi.');
  const {error:deleteError}=await this.supabase.client.from('zakovat_questions').delete().eq('id',questionId);
  if(deleteError) throw new Error('Savolni o‘chirish amalga oshmadi.');
  if(question.image_path) await this.supabase.client.storage.from('zakovat-question-images').remove([question.image_path]);
  const {data:remaining}=await this.supabase.client.from('zakovat_questions').select('id').eq('competition_id',question.competition_id).order('sort_order');
  for(let i=0;i<(remaining??[]).length;i++) await this.supabase.client.from('zakovat_questions').update({sort_order:i+1}).eq('id',remaining![i].id);
  return {success:true};
}

async assignZakovatTeams(initData:string,competitionId:string,teamIds:string[]){
  await this.access(initData,['super_admin','content_manager','game_manager']);
  const unique=[...new Set((teamIds??[]).filter(Boolean))];
  const {data:competition,error:compError}=await this.supabase.client.from('zakovat_competitions').select('id,status,min_teams,max_teams').eq('id',competitionId).maybeSingle();
  if(compError||!competition) throw new NotFoundException('Musobaqa topilmadi.');
  if(!['draft','registration','ready'].includes(competition.status)) throw new BadRequestException('Boshlangan musobaqa tarkibini o‘zgartirib bo‘lmaydi.');
  if(unique.length<Number(competition.min_teams)||unique.length>Number(competition.max_teams)) throw new BadRequestException('Musobaqaga 3–5 ta jamoa tanlang.');
  const {data:teams,error:teamsError}=await this.supabase.client.from('zakovat_teams').select('id').in('id',unique).eq('status','approved');
  if(teamsError||teams?.length!==unique.length) throw new BadRequestException('Faqat admin tasdiqlagan jamoalarni tanlash mumkin.');
  const {error:deleteError}=await this.supabase.client.from('zakovat_competition_teams').delete().eq('competition_id',competitionId);
  if(deleteError) throw new Error('Oldingi jamoalar ro‘yxatini tozalash amalga oshmadi.');
  const {error:insertError}=await this.supabase.client.from('zakovat_competition_teams').insert(unique.map(teamId=>({competition_id:competitionId,team_id:teamId,status:'joined'})));
  if(insertError) throw new Error('Musobaqa jamoalarini biriktirish amalga oshmadi.');
  const {data,error}=await this.supabase.client.from('zakovat_competitions').update({status:'ready',updated_at:new Date().toISOString()}).eq('id',competitionId).select('id,title,status').single();
  if(error||!data) throw new Error('Musobaqa holatini yangilash amalga oshmadi.');
  return {success:true,competition:data,teamCount:unique.length};
}

async startZakovatCompetition(initData:string,competitionId:string){
  await this.access(initData,['super_admin','content_manager','game_manager']);
  const {data:competition,error}=await this.supabase.client.from('zakovat_competitions').select('id,status,min_teams,max_teams,question_count,starts_at').eq('id',competitionId).maybeSingle();
  if(error||!competition) throw new NotFoundException('Musobaqa topilmadi.');
  if(!['ready','registration'].includes(competition.status)) throw new BadRequestException('Musobaqa tayyor holatda emas.');
  if(competition.starts_at&&new Date(competition.starts_at).getTime()>Date.now()) throw new BadRequestException('Musobaqaning belgilangan boshlanish vaqti hali kelmagan.');
  const [teams,questions]=await Promise.all([
    this.supabase.client.from('zakovat_competition_teams').select('team_id').eq('competition_id',competitionId).eq('status','joined'),
    this.supabase.client.from('zakovat_questions').select('id').eq('competition_id',competitionId),
  ]);
  if(teams.error||questions.error) throw new Error('Musobaqa tayyorgarligini tekshirish amalga oshmadi.');
  if((teams.data??[]).length<Number(competition.min_teams)||(teams.data??[]).length>Number(competition.max_teams)) throw new BadRequestException('Musobaqada 3–5 ta jamoa bo‘lishi kerak.');
  if((questions.data??[]).length!==Number(competition.question_count)) throw new BadRequestException('Belgilangan savollar sonini to‘liq kiriting.');
  const {data,error:updateError}=await this.supabase.client.from('zakovat_competitions').update({status:'live',started_at:new Date().toISOString(),updated_at:new Date().toISOString()}).eq('id',competitionId).select('id,title,status,started_at').single();
  if(updateError||!data) throw new Error('Zakovat musobaqasini boshlash amalga oshmadi.');
  return data;
}

async openZakovatQuestion(initData:string,competitionId:string,questionId:string){
  await this.access(initData,['super_admin','content_manager','game_manager']);
  const {data:competition,error:competitionError}=await this.supabase.client.from('zakovat_competitions').select('starts_at').eq('id',competitionId).maybeSingle();
  if(competitionError||!competition) throw new NotFoundException('Musobaqa topilmadi.');
  if(competition.starts_at&&new Date(competition.starts_at).getTime()>Date.now()) throw new BadRequestException('Musobaqaning belgilangan boshlanish vaqti hali kelmagan.');
  const {data,error}=await this.supabase.client.rpc('zakovat_open_question',{p_competition_id:competitionId,p_question_id:questionId});
  if(error) throw new BadRequestException(error.message||'Savolni ochib bo‘lmadi.');
  return data;
}

async getZakovatCompetitionAdmin(initData:string,competitionId:string){
  await this.access(initData,['super_admin','content_manager','game_manager']);
  const {data:competition,error}=await this.supabase.client.from('zakovat_competitions').select('*').eq('id',competitionId).maybeSingle();
  if(error||!competition) throw new NotFoundException('Musobaqa topilmadi.');
  const [questions,participants,answers,results]=await Promise.all([
    this.supabase.client.from('zakovat_questions').select('*').eq('competition_id',competitionId).order('sort_order'),
    this.supabase.client.from('zakovat_competition_teams').select('team_id,status').eq('competition_id',competitionId).eq('status','joined'),
    this.supabase.client.from('zakovat_answers').select('*').eq('competition_id',competitionId).order('submitted_at'),
    this.supabase.client.from('zakovat_results').select('team_id,place,total_points,stars_per_member,awarded_at').eq('competition_id',competitionId).order('place'),
  ]);
  if(questions.error||participants.error||answers.error||results.error) throw new Error('Musobaqa tafsilotlarini yuklash amalga oshmadi.');
  const teamIds=(participants.data??[]).map((x:any)=>x.team_id);
  const [teams,rounds]=await Promise.all([
    teamIds.length?this.supabase.client.from('zakovat_teams').select('id,name,captain_user_id').in('id',teamIds):{data:[],error:null},
    this.supabase.client.from('zakovat_question_rounds').select('*').eq('competition_id',competitionId).order('opened_at',{ascending:false}),
  ]);
  if(teams.error||rounds.error) throw new Error('Jamoalar va raundlar ma’lumotlarini yuklash amalga oshmadi.');
  const teamMap=new Map((teams.data??[]).map((x:any)=>[x.id,x]));
  const imageUrl=(path:string|null)=>path?this.supabase.client.storage.from('zakovat-question-images').getPublicUrl(path).data.publicUrl:null;
  return {competition,questions:(questions.data??[]).map((q:any)=>({...q,imageUrl:imageUrl(q.image_path)})),
    teams:(participants.data??[]).map((p:any)=>({...teamMap.get(p.team_id),status:p.status})),
    rounds:rounds.data??[],answers:(answers.data??[]).map((a:any)=>({...a,team:teamMap.get(a.team_id)??null})),
    results:(results.data??[]).map((r:any)=>({...r,team:teamMap.get(r.team_id)??null}))};
}

async reviewZakovatAnswer(initData:string,answerId:string,isCorrect:boolean,points:number){
  const admin=await this.access(initData,['super_admin','content_manager','game_manager']);
  const score=Number(points);
  if(!answerId||!Number.isInteger(score)||score<0||score>100) throw new BadRequestException('Javob yoki ball noto‘g‘ri.');
  const {data:answer,error:answerError}=await this.supabase.client.from('zakovat_answers').select('id,question_id,competition_id').eq('id',answerId).maybeSingle();
  if(answerError||!answer) throw new NotFoundException('Javob topilmadi.');
  const [question,competition]=await Promise.all([
    this.supabase.client.from('zakovat_questions').select('points').eq('id',answer.question_id).maybeSingle(),
    this.supabase.client.from('zakovat_competitions').select('status').eq('id',answer.competition_id).maybeSingle(),
  ]);
  if(question.error||competition.error||!question.data) throw new Error('Javobni baholash shartlarini tekshirish amalga oshmadi.');
  if(competition.data?.status==='completed') throw new BadRequestException('Yakunlangan musobaqa javoblarini o‘zgartirib bo‘lmaydi.');
  if(score>Number(question.data.points)) throw new BadRequestException('Beriladigan ball savolning maksimal balidan oshmasligi kerak.');
  const {data,error}=await this.supabase.client.from('zakovat_answers').update({
    is_correct:Boolean(isCorrect),points_awarded:score,reviewed_by:admin.id,reviewed_at:new Date().toISOString()
  }).eq('id',answerId).select('id,team_id,is_correct,points_awarded,reviewed_at').single();
  if(error||!data) throw new Error('Javob natijasini saqlash amalga oshmadi.');
  return data;
}

async finalizeZakovatCompetition(initData:string,competitionId:string,places:{teamId:string;place:number}[]){
  const admin=await this.access(initData,['super_admin','content_manager','game_manager']);
  const uniquePlaces=new Set(places.map(x=>x.place));const uniqueTeams=new Set(places.map(x=>x.teamId));
  if(!places.length||uniquePlaces.size!==places.length||uniqueTeams.size!==places.length) throw new BadRequestException('Har bir jamoaga alohida o‘rin bering.');
  const {data:competition,error:competitionError}=await this.supabase.client.from('zakovat_competitions').select('id,status,question_count').eq('id',competitionId).maybeSingle();
  if(competitionError||!competition) throw new NotFoundException('Musobaqa topilmadi.');
  if(competition.status!=='live') throw new BadRequestException('Faqat jonli musobaqani yakunlash mumkin.');
  const [questions,rounds,participants]=await Promise.all([
    this.supabase.client.from('zakovat_questions').select('id').eq('competition_id',competitionId),
    this.supabase.client.from('zakovat_question_rounds').select('id,status,deadline_at').eq('competition_id',competitionId),
    this.supabase.client.from('zakovat_competition_teams').select('team_id').eq('competition_id',competitionId).eq('status','joined'),
  ]);
  if(questions.error||rounds.error||participants.error) throw new Error('Raundlar va jamoalar holatini tekshirish amalga oshmadi.');
  if((questions.data??[]).length!==Number(competition.question_count)||(rounds.data??[]).length!==Number(competition.question_count))
    throw new BadRequestException('Barcha savollar navbat bilan ochilishi kerak.');
  if((rounds.data??[]).some((r:any)=>r.status!=='closed'&&!(r.status==='open'&&r.deadline_at&&new Date(r.deadline_at).getTime()<=Date.now())))
    throw new BadRequestException('Barcha savol raundlari yopilishi kerak; oxirgi savol vaqtini kuting.');
  const participantIds=(participants.data??[]).map((item:any)=>item.team_id);
  if(participantIds.length!==places.length||participantIds.some((id:string)=>!uniqueTeams.has(id)))
    throw new BadRequestException('Yakuniy jadvalga musobaqadagi barcha jamoalarni kiriting.');
  const {error:closeError}=await this.supabase.client.from('zakovat_question_rounds').update({status:'closed',closed_at:new Date().toISOString()}).eq('competition_id',competitionId).eq('status','open');
  if(closeError) throw new Error('Oxirgi raundni yopish amalga oshmadi.');
  const {data:answers,error}=await this.supabase.client.from('zakovat_answers').select('team_id,points_awarded,is_correct').eq('competition_id',competitionId);
  if(error) throw new Error('Javoblar ballarini yig‘ish amalga oshmadi.');
  if((answers??[]).some((a:any)=>a.is_correct===null)) throw new BadRequestException('Avval barcha qo‘lda tekshiriladigan javoblarni baholang.');
  const totals=new Map<string,number>();
  for(const answer of answers??[]) totals.set(answer.team_id,(totals.get(answer.team_id)??0)+Number(answer.points_awarded??0));
  const payload=places.map(x=>({teamId:x.teamId,place:x.place,totalPoints:totals.get(x.teamId)??0}));
  const {data,error:awardError}=await this.supabase.client.rpc('zakovat_award_competition',{p_competition_id:competitionId,p_awarded_by:admin.id,p_results:payload});
  if(awardError) throw new BadRequestException(awardError.message||'Zakovat natijalarini yakunlash amalga oshmadi.');
  return data;
}

}
