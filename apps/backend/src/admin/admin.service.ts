import {randomUUID} from 'node:crypto';
import {BadRequestException,ForbiddenException,Injectable,NotFoundException} from '@nestjs/common';import {SupabaseService} from '../supabase/supabase.service';import {TelegramAuthService} from '../telegram-auth/telegram-auth.service';@Injectable()export class AdminService{constructor(private readonly supabase:SupabaseService,private readonly auth:TelegramAuthService){}private async access(initData:string,allowed:string[]=['super_admin']){const user=initData.startsWith('adm.')?await this.auth.verifyAdminSession(initData):(await this.auth.authenticate(initData)).user;if(user.role==='super_admin'&&allowed.includes('super_admin'))return user;if(user.role==='helper_admin'){const permissionMap:Record<string,string[]>={students:['students'],classes:['classes'],books:['books'],tests:['tests'],news:['news'],games:['games'],zakovat:['zakovat'],moderation:['moderation'],support:['support'],analytics:['analytics'],notifications:['notifications'],profile:['profile']};const required=allowed.filter(code=>code!=='super_admin').flatMap(code=>permissionMap[code]??[code]);const granted=Array.isArray((user as any).permissions)?(user as any).permissions:[];if(required.some(permission=>granted.includes(permission)))return user;}throw new ForbiddenException('Bu bo‘lim uchun administrator ruxsati kerak.');}async media(initData:string){await this.access(initData,['super_admin']);const buckets=['book-pdfs','book-covers','school-books','news-images','news-media','zakovat-question-images','question-images','assignment-pdfs','certificates'];const collectBucket=async(bucket:string)=>{const files:any[]=[];const walk=async(prefix:string,depth:number):Promise<void>=>{const {data,error}=await this.supabase.client.storage.from(bucket).list(prefix,{limit:100,sortBy:{column:'created_at',order:'desc'}});if(error)throw new Error('Media fayllar ro‘yxatini yuklash amalga oshmadi: '+bucket);for(const file of data??[]){const path=prefix?prefix+'/'+file.name:file.name;if(file.id){files.push({bucket,name:path,created_at:file.created_at??null,updated_at:file.updated_at??null,size:Number(file.metadata?.size??0),mime_type:String(file.metadata?.mimetype??'')});}else if(depth<2&&file.name){await walk(path,depth+1);}}};await walk('',0);return files;};const results=await Promise.all(buckets.map(collectBucket));return results.flat().sort((a,b)=>String(b.created_at??'').localeCompare(String(a.created_at??'')));}async admins(initData:string){await this.access(initData,['super_admin']);const {data:accounts,error}=await this.supabase.client.from('admin_accounts').select('id,user_id,role_id,status,approved_at,created_at,permissions').order('created_at',{ascending:false});if(error)throw new Error('Administratorlar ro‘yxatini yuklash amalga oshmadi.');const userIds=[...new Set((accounts??[]).map((x:any)=>x.user_id))],roleIds=[...new Set((accounts??[]).map((x:any)=>x.role_id))];const [users,roles]=await Promise.all([userIds.length?this.supabase.client.from('app_users').select('id,first_name,last_name,nickname,telegram_username').in('id',userIds):Promise.resolve({data:[],error:null}),roleIds.length?this.supabase.client.from('admin_roles').select('id,code,title').in('id',roleIds):Promise.resolve({data:[],error:null})]);if(users.error||roles.error)throw new Error('Administrator ma’lumotlarini yuklash amalga oshmadi.');const userMap=new Map((users.data??[]).map((x:any)=>[x.id,x])),roleMap=new Map((roles.data??[]).map((x:any)=>[x.id,x]));return(accounts??[]).map((account:any)=>{const user:any=userMap.get(account.user_id),role:any=roleMap.get(account.role_id);return{...account,first_name:user?.first_name??null,last_name:user?.last_name??null,nickname:user?.nickname??null,telegram_username:user?.telegram_username??null,role_code:role?.code??'unknown',role_title:role?.title??'Noma’lum rol'};});}async revokeAdminAccount(initData:string,accountId:string){const admin=await this.access(initData,['super_admin']);if(!accountId)throw new BadRequestException('Administrator hisobini tanlang.');const {data,error}=await this.supabase.client.rpc('admin_revoke_account',{p_account_id:accountId,p_reviewer_id:admin.id});if(error)throw new BadRequestException(error.message||'Administrator vakolatini bekor qilish amalga oshmadi.');return data;}async updateAdminPermissions(initData:string,accountId:string,permissions:unknown){await this.access(initData,['super_admin']);if(!accountId||!Array.isArray(permissions))throw new BadRequestException('Administrator va ruxsatlar ro‘yxatini tanlang.');const allowed=['students','classes','registration','books','tests','news','games','zakovat','moderation','support','analytics','notifications'];const clean=[...new Set(permissions.filter((value):value is string=>typeof value==='string'&&allowed.includes(value)))];const {data:account,error:readError}=await this.supabase.client.from('admin_accounts').select('id,admin_roles!inner(code)').eq('id',accountId).maybeSingle();if(readError||!account)throw new NotFoundException('Administrator topilmadi.');if((account as any).admin_roles?.code!=='helper_admin')throw new ForbiddenException('Ruxsatlar faqat yordamchi admin uchun o‘zgartiriladi.');const {data,error}=await this.supabase.client.from('admin_accounts').update({permissions:clean,updated_at:new Date().toISOString()}).eq('id',accountId).select('id,permissions').single();if(error||!data)throw new Error('Yordamchi admin ruxsatlari saqlanmadi.');return {success:true,account:data};}async settings(initData:string){await this.access(initData,['super_admin']);const {data,error}=await this.supabase.client.from('platform_settings').select('key,value');if(error)throw new Error('Tizim sozlamalarini yuklash amalga oshmadi.');const values=new Map((data??[]).map((row:any)=>[row.key,row.value]));const delay=Number(values.get('news_default_visibility_delay_hours')??0);return{registrationEnabled:values.get('registration_enabled')!==false,zakovatEnabled:values.get('zakovat_enabled')!==false,newsDefaultVisibilityDelayHours:Number.isInteger(delay)?Math.max(0,Math.min(48,delay)):48};}async updateSettings(initData:string,input:{registrationEnabled?:boolean;zakovatEnabled?:boolean;newsDefaultVisibilityDelayHours?:number}){const admin=await this.access(initData,['super_admin']);if(typeof input.registrationEnabled!=='boolean'||typeof input.zakovatEnabled!=='boolean')throw new BadRequestException('Tizim holati sozlamalari noto‘g‘ri.');const delay=Number(input.newsDefaultVisibilityDelayHours);if(!Number.isInteger(delay)||delay<0||delay>48)throw new BadRequestException('Yangilik ochilish vaqti 0–48 soat oralig‘ida bo‘lishi kerak.');const rows=[{key:'registration_enabled',value:input.registrationEnabled,updated_by:admin.id,updated_at:new Date().toISOString()},{key:'zakovat_enabled',value:input.zakovatEnabled,updated_by:admin.id,updated_at:new Date().toISOString()},{key:'news_default_visibility_delay_hours',value:delay,updated_by:admin.id,updated_at:new Date().toISOString()}];const {error}=await this.supabase.client.from('platform_settings').upsert(rows,{onConflict:'key'});if(error)throw new Error('Tizim sozlamalarini saqlash amalga oshmadi.');return this.settings(initData);}async adminNotifications(initData:string){
  const admin=await this.access(initData,['super_admin','notifications']);
  const {data,error}=await this.supabase.client.from('notifications')
    .select('id,type,title,body,payload,created_at,read_at')
    .eq('user_id',admin.id).order('created_at',{ascending:false}).limit(40);
  if(error)throw new Error('Administrator bildirishnomalarini yuklash amalga oshmadi.');
  return data??[];
}
async markAdminNotificationsRead(initData:string){
  const admin=await this.access(initData,['super_admin','notifications']);
  const {data,error}=await this.supabase.client.from('notifications')
    .update({read_at:new Date().toISOString()})
    .eq('user_id',admin.id).is('read_at',null).select('id');
  if(error)throw new Error('Bildirishnomalarni o‘qilgan deb belgilash amalga oshmadi.');
  return {success:true,markedCount:data?.length??0};
}
async dismissAdminNotification(initData:string,notificationId:string){
  const admin=await this.access(initData,['super_admin','notifications']);
  if(!notificationId)throw new BadRequestException('Bildirishnomani tanlang.');
  const {data,error}=await this.supabase.client.from('notifications')
    .delete().eq('id',notificationId).eq('user_id',admin.id).select('id').maybeSingle();
  if(error)throw new Error('Bildirishnomani o‘chirish amalga oshmadi.');
  if(!data)throw new NotFoundException('Bildirishnoma topilmadi.');
  return {success:true,id:data.id};
}
async adminColleagues(initData:string){
  const current=await this.access(initData,['super_admin','notifications']);
  const {data:accounts,error}=await this.supabase.client.from('admin_accounts')
    .select('user_id,permissions,admin_roles!inner(code,title)').eq('status','active');
  if(error)throw new Error('Yordamchi administratorlar ro‘yxatini yuklash amalga oshmadi.');
  const ids=[...new Set((accounts??[]).map((x:any)=>x.user_id).filter((id:string)=>id!==current.id))];
  if(!ids.length)return [];
  const {data:users,error:userError}=await this.supabase.client.from('app_users')
    .select('id,first_name,last_name,nickname,telegram_username,last_seen_at').in('id',ids);
  if(userError)throw new Error('Administrator profillarini yuklash amalga oshmadi.');
  const roleByUser=new Map((accounts??[]).map((x:any)=>[x.user_id,x.admin_roles]));
  return (users??[]).map((u:any)=>({id:u.id,firstName:u.first_name,lastName:u.last_name,nickname:u.nickname,telegramUsername:u.telegram_username,lastSeenAt:u.last_seen_at,roleTitle:(roleByUser.get(u.id) as any)?.title??'Yordamchi admin'}));
}
async openAdminColleagueChat(initData:string,otherUserId:string){
  const current=await this.access(initData,['super_admin','notifications']);
  if(!otherUserId||otherUserId===current.id)throw new BadRequestException('Suhbatdosh noto‘g‘ri.');
  const {data:other,error}=await this.supabase.client.from('admin_accounts').select('id')
    .eq('user_id',otherUserId).eq('status','active').limit(1).maybeSingle();
  if(error||!other)throw new ForbiddenException('Faqat faol administrator bilan yozishish mumkin.');
  const {data:roomId,error:roomError}=await this.supabase.client.rpc('open_direct_chat',{p_user_a:current.id,p_user_b:otherUserId});
  if(roomError||!roomId)throw new Error('Administratorlar chatini ochish amalga oshmadi.');
  return {roomId};
}
async adminColleagueMessages(initData:string,roomId:string){
  const current=await this.access(initData,['super_admin','notifications']);
  const membership=await this.supabase.client.from('chat_members').select('room_id').eq('room_id',roomId).eq('user_id',current.id).maybeSingle();
  const room=await this.supabase.client.from('chat_rooms').select('id,room_type').eq('id',roomId).maybeSingle();
  if(membership.error||!membership.data||room.error||room.data?.room_type!=='direct')throw new ForbiddenException('Administratorlar chatiga kirish huquqi yo‘q.');
  const members=await this.supabase.client.from('chat_members').select('user_id,last_read_at').eq('room_id',roomId);
  if(members.error||members.data?.length!==2)throw new ForbiddenException('Chat tarkibi noto‘g‘ri.');
  const otherId=members.data.find((x:any)=>x.user_id!==current.id)?.user_id;
  const activeAdmin=await this.supabase.client.from('admin_accounts').select('id').eq('user_id',otherId).eq('status','active').limit(1).maybeSingle();
  if(activeAdmin.error||!activeAdmin.data)throw new ForbiddenException('Suhbatdosh endi administrator emas.');
  const {data,error}=await this.supabase.client.from('chat_messages')
    .select('id,sender_id,message_type,body,created_at,edited_at,deleted_at')
    .eq('room_id',roomId).order('created_at',{ascending:false}).limit(100);
  if(error)throw new Error('Administratorlar xabarlarini yuklash amalga oshmadi.');
  await this.supabase.client.from('chat_members').update({last_read_at:new Date().toISOString()}).eq('room_id',roomId).eq('user_id',current.id);
  return (data??[]).reverse().map((m:any)=>({...m,body:m.deleted_at?'Xabar o‘chirildi':m.body}));
}
async sendAdminColleagueMessage(initData:string,roomId:string,body:string){
  const current=await this.access(initData,['super_admin','notifications']);
  const message=String(body??'').trim();
  if(!roomId||!message||message.length>2000)throw new BadRequestException('Xabar 1–2000 belgi oralig‘ida bo‘lishi kerak.');
  const members=await this.supabase.client.from('chat_members').select('user_id').eq('room_id',roomId);
  if(members.error||!members.data?.some((x:any)=>x.user_id===current.id)||members.data.length!==2)throw new ForbiddenException('Bu chatga yozish huquqi yo‘q.');
  const otherId=members.data.find((x:any)=>x.user_id!==current.id)?.user_id;
  const activeAdmin=await this.supabase.client.from('admin_accounts').select('id').eq('user_id',otherId).eq('status','active').limit(1).maybeSingle();
  if(activeAdmin.error||!activeAdmin.data)throw new ForbiddenException('Suhbatdosh endi administrator emas.');
  const {data,error}=await this.supabase.client.from('chat_messages').insert({room_id:roomId,sender_id:current.id,message_type:'text',body:message})
    .select('id,sender_id,message_type,body,created_at').single();
  if(error||!data)throw new Error('Administrator xabari yuborilmadi.');
  return data;
}
async overview(initData:string){
  await this.access(initData,['super_admin','analytics']);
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
  const tashkentMidnight=new Date(now+5*60*60*1000);tashkentMidnight.setUTCHours(0,0,0,0);
  const todayStart=new Date(tashkentMidnight.getTime()-5*60*60*1000).toISOString();
  const weekStart=new Date(now-6*24*60*60*1000).toISOString();
  let base=this.supabase.client.from('app_users').select('id,telegram_id,first_name,last_name,nickname,class_id,last_seen_at',{count:'exact'}).eq('registration_status','profile_completed');
  base=excludeAdmins(base);
  const [totalResult,botTotalResult,onlineResult,todayResult,onlineListResult,milestonesResult,testsResult,gamesResult,booksResult,starsResult]=await Promise.all([
    base,
    this.supabase.client.from('telegram_bot_activity').select('telegram_id',{count:'exact',head:true}),
    this.supabase.client.from('telegram_bot_activity').select('telegram_id',{count:'exact',head:true}).gte('last_seen_at',onlineSince),
    this.supabase.client.from('telegram_bot_activity').select('telegram_id',{count:'exact',head:true}).gte('last_seen_at',todayStart),
    this.supabase.client.from('telegram_bot_activity').select('telegram_id,first_name,last_name,username,last_seen_at').gte('last_seen_at',onlineSince).order('last_seen_at',{ascending:false}).limit(30),
    this.supabase.client.rpc('get_first_500_star_achievers'),
    this.supabase.client.from('test_attempts').select('id,user_id,finished_at,score,total_questions').not('finished_at','is',null).gte('finished_at',weekStart).order('finished_at',{ascending:false}).limit(500),
    this.supabase.client.from('game_sessions').select('id,created_by,finished_at,score').not('finished_at','is',null).gte('finished_at',weekStart).order('finished_at',{ascending:false}).limit(500),
    this.supabase.client.from('book_progress').select('id,user_id,started_at,completed_at').gte('started_at',weekStart).order('started_at',{ascending:false}).limit(500),
    this.supabase.client.from('star_transactions').select('user_id,amount').limit(10000),
  ]);
  if(totalResult.error||botTotalResult.error||onlineResult.error||todayResult.error||onlineListResult.error||milestonesResult.error||testsResult.error||gamesResult.error||booksResult.error||starsResult.error)
    throw new Error('Boshqaruv paneli statistikalarini yuklash amalga oshmadi.');

  const students=totalResult.data??[];
  const studentMap=new Map(students.map((x:any)=>[x.id,x]));
  const telegramIds=(onlineListResult.data??[]).map((x:any)=>String(x.telegram_id));
  const registeredUsers=telegramIds.length
    ?await this.supabase.client.from('app_users').select('id,telegram_id,first_name,last_name,nickname,class_id').in('telegram_id',telegramIds)
    :{data:[],error:null};
  if(registeredUsers.error)throw new Error('Faol foydalanuvchilar profillarini yuklash amalga oshmadi.');
  const onlineUserMap=new Map((registeredUsers.data??[]).map((x:any)=>[String(x.telegram_id),x]));
  const classIds=[...new Set([...students.map((x:any)=>x.class_id),...(registeredUsers.data??[]).map((x:any)=>x.class_id)].filter(Boolean))];
  const classes=classIds.length?await this.supabase.client.from('classes').select('id,name').in('id',classIds):{data:[],error:null};
  if(classes.error)throw new Error('Sinflar statistikasini yuklash amalga oshmadi.');
  const classMap=new Map((classes.data??[]).map((x:any)=>[x.id,x.name]));
  const onlineStudents=(onlineListResult.data??[]).map((x:any)=>{
    const registered:any=onlineUserMap.get(String(x.telegram_id));
    return {id:registered?.id??'telegram-'+String(x.telegram_id),firstName:registered?.first_name??x.first_name,lastName:registered?.last_name??x.last_name,nickname:registered?.nickname??x.username,className:registered?.class_id?classMap.get(registered.class_id)??null:null,lastSeenAt:x.last_seen_at};
  });

  const eventRows=[
    ...(testsResult.data??[]).map((x:any)=>({id:'test-'+x.id,userId:x.user_id,at:x.finished_at,action:'Testni yakunladi',detail:Number(x.score??0)+'% natija',status:'Tugallangan'})),
    ...(gamesResult.data??[]).map((x:any)=>({id:'game-'+x.id,userId:x.created_by,at:x.finished_at,action:'O‘yinni yakunladi',detail:Number(x.score??0)+' ball',status:'Tugallangan'})),
    ...(booksResult.data??[]).map((x:any)=>({id:'book-'+x.id,userId:x.user_id,at:x.completed_at??x.started_at,action:x.completed_at?'Kitob mutolaasini yakunladi':'Kitob mutolaasini boshladi',detail:'Elektron kutubxona',status:x.completed_at?'Tugallangan':'Jarayonda'})),
  ].filter((x:any)=>x.at&&studentMap.has(x.userId));
  const weeklyActivity=Array.from({length:7},(_,index)=>{
    const date=new Date(tashkentMidnight.getTime()-(6-index)*24*60*60*1000);
    const key=date.toISOString().slice(0,10);
    return {date:key,label:date.toLocaleDateString('uz-UZ',{timeZone:'Asia/Tashkent',weekday:'short'}),count:0};
  });
  const dayMap=new Map<string,any>(weeklyActivity.map((x:any)=>[x.date,x] as [string,any]));
  for(const event of eventRows){
    const localDate=new Date(new Date(event.at).getTime()+5*60*60*1000).toISOString().slice(0,10);
    const day:any=dayMap.get(localDate);if(day)day.count++;
  }
  const classActivity=new Map<string,{name:string;stars:number;events:number}>();
  for(const tx of starsResult.data??[]){
    const student:any=studentMap.get(tx.user_id);if(!student?.class_id)continue;
    const name=String(classMap.get(student.class_id)??'Sinf ko‘rsatilmagan');
    const item=classActivity.get(student.class_id)??{name,stars:0,events:0};
    item.stars+=Number(tx.amount??0);classActivity.set(student.class_id,item);
  }
  for(const event of eventRows){
    const student:any=studentMap.get(event.userId);if(!student?.class_id)continue;
    const item=classActivity.get(student.class_id)??{name:String(classMap.get(student.class_id)??'Sinf'),stars:0,events:0};
    item.events++;classActivity.set(student.class_id,item);
  }
  const topClasses=[...classActivity.values()].sort((a,b)=>b.stars-a.stars||b.events-a.events).slice(0,4);
  const recentActivities=eventRows.sort((a:any,b:any)=>new Date(b.at).getTime()-new Date(a.at).getTime()).slice(0,8).map((event:any)=>{
    const student:any=studentMap.get(event.userId);
    return {id:event.id,studentName:[student.first_name,student.last_name].filter(Boolean).join(' ')||student.nickname||'O‘quvchi',className:student.class_id?classMap.get(student.class_id)??'—':'—',action:event.action,detail:event.detail,status:event.status,at:event.at};
  });
  const first500Achievers=(milestonesResult.data??[]).map((x:any)=>({userId:x.user_id,firstName:x.first_name,lastName:x.last_name,nickname:x.nickname,className:x.class_name,starsAtMilestone:Number(x.stars_at_milestone),achievedAt:x.achieved_at}));
  return {...Object.fromEntries(counts),telegram_bot_users:botTotalResult.count??0,totalStudents:totalResult.count??0,
    onlineNow:onlineResult.count??0,todayActive:todayResult.count??0,onlineStudents,first500Achievers,weeklyActivity,topClasses,recentActivities};
}async setStudentAccess(initData:string,userId:string,status:'blocked'|'profile_completed'){const admin=await this.access(initData,['super_admin','students']);if(!userId||!['blocked','profile_completed'].includes(status))throw new BadRequestException('O‘quvchi holati noto‘g‘ri.');const {data,error}=await this.supabase.client.rpc('admin_set_student_access',{p_user_id:userId,p_admin_id:admin.id,p_status:status});if(error)throw new BadRequestException(error.message||'O‘quvchi kirish holatini yangilash amalga oshmadi.');return data;}async forceLogoutStudent(initData:string,userId:string){await this.access(initData,['super_admin','students']);if(!userId)throw new BadRequestException('O‘quvchi tanlanmadi.');const {data,error}=await this.supabase.client.from('app_users').update({auth_revoked_before:new Date().toISOString()}).eq('id',userId).select('id').maybeSingle();if(error||!data)throw new BadRequestException(error?.message||'O‘quvchi sessiyasini tugatish amalga oshmadi.');return {success:true,userId};}async adminOwnProfile(initData:string){
  const user=initData.startsWith('adm.')?await this.auth.verifyAdminSession(initData):(await this.auth.authenticate(initData)).user;
  if(!['super_admin','helper_admin'].includes(user.role))throw new ForbiddenException('Administrator profili faqat adminlar uchun.');
  const [profile,account]=await Promise.all([
    this.supabase.client.from('app_users').select('id,first_name,last_name,nickname,telegram_username').eq('id',user.id).maybeSingle(),
    this.supabase.client.from('admin_accounts').select('subject').eq('user_id',user.id).eq('status','active').limit(1).maybeSingle(),
  ]);
  if(profile.error||!profile.data||account.error||!account.data)throw new NotFoundException('Administrator profili topilmadi.');
  return {id:profile.data.id,firstName:profile.data.first_name,lastName:profile.data.last_name,nickname:profile.data.nickname,telegramUsername:profile.data.telegram_username,subject:account.data.subject??'',role:user.role};
}
async updateAdminOwnProfile(initData:string,input:{firstName?:string;lastName?:string;subject?:string}){
  const user=initData.startsWith('adm.')?await this.auth.verifyAdminSession(initData):(await this.auth.authenticate(initData)).user;
  if(!['super_admin','helper_admin'].includes(user.role))throw new ForbiddenException('Administrator profili faqat adminlar uchun.');
  const firstName=String(input.firstName??'').trim(),lastName=String(input.lastName??'').trim(),subject=String(input.subject??'').trim();
  if(!firstName||firstName.length>60||!lastName||lastName.length>60||!subject||subject.length>80)throw new BadRequestException('Ism, familiya va fan 1–80 belgi oralig‘ida kiritilishi kerak.');
  const {data:profile,error:profileError}=await this.supabase.client.from('app_users').update({first_name:firstName,last_name:lastName,updated_at:new Date().toISOString()}).eq('id',user.id).select('id').maybeSingle();
  if(profileError||!profile)throw new Error('Administrator ismi va familiyasini saqlash amalga oshmadi.');
  const {data:account,error:accountError}=await this.supabase.client.from('admin_accounts').update({subject,updated_at:new Date().toISOString()}).eq('user_id',user.id).eq('status','active').select('id').maybeSingle();
  if(accountError||!account)throw new Error('Administrator fanini saqlash amalga oshmadi.');
  return {success:true,profile:await this.adminOwnProfile(initData)};
}
async studentPosts(initData:string){
  await this.access(initData,['super_admin','students']);
  const {data:posts,error}=await this.supabase.client.from('student_posts')
    .select('id,author_id,caption,image_path,created_at,status')
    .eq('status','published').order('created_at',{ascending:false}).limit(100);
  if(error)throw new Error('O‘quvchilar postlarini yuklash amalga oshmadi.');
  if(!posts?.length)return [];
  const ids=[...new Set(posts.map((x:any)=>x.author_id))],postIds=posts.map((x:any)=>x.id);
  const [users,likes,comments]=await Promise.all([
    this.supabase.client.from('app_users').select('id,first_name,last_name,nickname,class_id').in('id',ids),
    this.supabase.client.from('student_post_likes').select('post_id').in('post_id',postIds),
    this.supabase.client.from('student_post_comments').select('post_id').in('post_id',postIds).is('deleted_at',null),
  ]);
  if(users.error||likes.error||comments.error)throw new Error('Post mualliflari va faolligini yuklash amalga oshmadi.');
  const classIds=[...new Set((users.data??[]).map((x:any)=>x.class_id).filter(Boolean))];
  const classes=classIds.length?await this.supabase.client.from('classes').select('id,name').in('id',classIds):{data:[],error:null};
  if(classes.error)throw new Error('O‘quvchi sinflarini yuklash amalga oshmadi.');
  const classMap=new Map((classes.data??[]).map((x:any)=>[x.id,x.name]));
  const userMap=new Map((users.data??[]).map((x:any)=>[x.id,x]));
  const count=(rows:any[])=>{const map=new Map<string,number>();for(const row of rows??[])map.set(row.post_id,(map.get(row.post_id)??0)+1);return map;};
  const likeCounts=count(likes.data??[]),commentCounts=count(comments.data??[]);
  return await Promise.all(posts.map(async(post:any)=>{
    const author:any=userMap.get(post.author_id);
    const signed=await this.supabase.client.storage.from('student-posts').createSignedUrl(post.image_path,3600);
    return {...post,imageUrl:signed.error?null:signed.data.signedUrl,likesCount:likeCounts.get(post.id)??0,commentsCount:commentCounts.get(post.id)??0,
      author:author?{id:author.id,firstName:author.first_name,lastName:author.last_name,nickname:author.nickname,className:author.class_id?classMap.get(author.class_id)??null:null}:null};
  }));
}
async students(initData:string,input:{search?:string;classId?:string;offset?:number}){
  const currentAdmin=await this.access(initData,['super_admin','students']);
  const {data:adminAccounts,error:adminError}=await this.supabase.client.from('admin_accounts').select('user_id').eq('status','active');
  if(adminError) throw new Error('Administrator hisoblarini ajratish amalga oshmadi.');
  const adminIds=[...new Set([currentAdmin.id,...(adminAccounts??[]).map(account=>account.user_id)].filter(Boolean))];
  const requestedOffset=Number(input.offset??0);const offset=Number.isFinite(requestedOffset)?Math.max(0,Math.min(100000,Math.floor(requestedOffset))):0;let query=this.supabase.client.from('app_users').select('id,first_name,last_name,nickname,class_id,registration_status,created_at,telegram_username',{count:'exact'}).order('created_at',{ascending:false});
  if(adminIds.length) query=query.not('id','in','('+adminIds.join(',')+')');
  if(input.classId) query=query.eq('class_id',input.classId);
  const term=input.search?.trim().replace(/[^\p{L}\p{N}_ -]/gu,'').slice(0,60);
  if(term) query=query.or('first_name.ilike.%'+term+'%,last_name.ilike.%'+term+'%,nickname.ilike.%'+term+'%');
  const {data,error,count}=await query.range(offset,offset+99);
  if(error) throw new Error('O‘quvchilar ro‘yxatini yuklash amalga oshmadi.');
  const [classesResult,rankingsResult]=await Promise.all([
    this.supabase.client.from('classes').select('id,name'),
    this.supabase.client.rpc('get_student_rankings'),
  ]);
  if(classesResult.error||rankingsResult.error) throw new Error('O‘quvchi statistikalarini yuklash amalga oshmadi.');
  const classMap=new Map((classesResult.data??[]).map(c=>[c.id,c.name]));
  const statsMap=new Map((rankingsResult.data??[]).map((row:any)=>[row.user_id,row]));
  const items=(data??[]).map(s=>{
    const stat:any=statsMap.get(s.id);
    return {...s,class_name:s.class_id?classMap.get(s.class_id)??null:null,
      stars:Number(stat?.total_stars??0),level:stat?.level_name??(s.registration_status==='profile_completed'?'Boshlovchi':'—'),
      rank:Number(stat?.school_rank??0),completed_tests:Number(stat?.completed_tests??0),completed_games:Number(stat?.completed_games??0)};
  });
  return {items,total:count??0,offset,limit:100};
}async classes(initData:string){await this.access(initData,['super_admin','classes']);const {data,error}=await this.supabase.client.from('classes').select('id,name,grade,section,is_active,sort_order').order('sort_order');if(error)throw new Error('Sinflarni yuklash amalga oshmadi.');return data??[];}async studentProfileInsights(initData:string,studentId:string){
  await this.access(initData,['super_admin','students']);
  if(!studentId)throw new BadRequestException('O‘quvchi tanlanmagan.');
  const {data:user,error:userError}=await this.supabase.client.from('app_users')
    .select('id,first_name,last_name,nickname,telegram_username,class_id,registration_status,created_at,last_seen_at,bio')
    .eq('id',studentId).maybeSingle();
  if(userError||!user)throw new NotFoundException('O‘quvchi profili topilmadi.');
  const [ranking,attempts,games,posts,comments,friends,books,achievements,certificates,classRow]=await Promise.all([
    this.supabase.client.rpc('get_student_rankings'),
    this.supabase.client.from('test_attempts').select('score,correct_count,total_questions,finished_at,status').eq('user_id',studentId).not('finished_at','is',null).order('finished_at',{ascending:false}).limit(500),
    this.supabase.client.from('game_sessions').select('score,status,finished_at').eq('created_by',studentId).eq('status','completed').not('finished_at','is',null).order('finished_at',{ascending:false}).limit(500),
    this.supabase.client.from('student_posts').select('id',{count:'exact',head:true}).eq('author_id',studentId),
    this.supabase.client.from('student_post_comments').select('id',{count:'exact',head:true}).eq('user_id',studentId).is('deleted_at',null),
    this.supabase.client.from('friend_requests').select('id',{count:'exact',head:true}).eq('status','accepted').or('sender_id.eq.'+studentId+',receiver_id.eq.'+studentId),
    this.supabase.client.from('book_progress').select('status').eq('user_id',studentId).limit(500),
    this.supabase.client.from('user_achievements').select('achievement_id',{count:'exact',head:true}).eq('user_id',studentId),
    this.supabase.client.from('certificates').select('id',{count:'exact',head:true}).eq('user_id',studentId).is('revoked_at',null),
    user.class_id?this.supabase.client.from('classes').select('name').eq('id',user.class_id).maybeSingle():Promise.resolve({data:null,error:null}),
  ]);
  if(ranking.error||attempts.error||games.error||posts.error||comments.error||friends.error||books.error||achievements.error||certificates.error||classRow.error)
    throw new Error('O‘quvchi profili tahlilini yuklash amalga oshmadi.');
  const rank=(ranking.data??[]).find((x:any)=>x.user_id===studentId);
  const finishedAttempts=attempts.data??[],finishedGames=games.data??[];
  const averageScore=finishedAttempts.length?Math.round(finishedAttempts.reduce((sum:number,x:any)=>sum+Number(x.score??0),0)/finishedAttempts.length*10)/10:0;
  return {
    profile:{id:user.id,firstName:user.first_name,lastName:user.last_name,nickname:user.nickname,telegramUsername:user.telegram_username,className:classRow.data?.name??null,status:user.registration_status,createdAt:user.created_at,lastSeenAt:user.last_seen_at,bio:user.bio},
    stats:{stars:Number(rank?.total_stars??0),rank:Number(rank?.school_rank??0),level:rank?.level_name??'Boshlovchi',completedTests:finishedAttempts.length,averageTestScore:averageScore,correctAnswers:finishedAttempts.reduce((sum:number,x:any)=>sum+Number(x.correct_count??0),0),completedGames:Number(rank?.completed_games??finishedGames.length),posts:posts.count??0,comments:comments.count??0,friends:friends.count??0,booksStarted:(books.data??[]).length,booksCompleted:(books.data??[]).filter((x:any)=>x.status==='completed').length,achievements:achievements.count??0,certificates:certificates.count??0},
    recentTests:finishedAttempts.slice(0,5).map((x:any)=>({score:Number(x.score??0),correctCount:Number(x.correct_count??0),totalQuestions:Number(x.total_questions??0),finishedAt:x.finished_at})),
    recentGames:finishedGames.slice(0,5).map((x:any)=>({score:Number(x.score??0),status:x.status,finishedAt:x.finished_at})),
  };
}
async classInsights(initData:string){
  await this.access(initData,['super_admin','classes']);
  const [classes,students,links,tests]=await Promise.all([
    this.supabase.client.from('classes').select('id').limit(500),
    this.supabase.client.from('app_users').select('class_id').eq('registration_status','profile_completed').limit(10000),
    this.supabase.client.from('class_subjects').select('class_id').limit(5000),
    this.supabase.client.from('tests').select('class_id').eq('status','published').limit(5000),
  ]);
  if(classes.error||students.error||links.error||tests.error)throw new Error('Sinf tahlili ma’lumotlarini yuklash amalga oshmadi.');
  const count=(rows:any[],key:string)=>{const map=new Map<string,number>();for(const row of rows??[]){if(row[key])map.set(row[key],(map.get(row[key])??0)+1);}return map;};
  const studentCounts=count(students.data??[],'class_id'),subjectCounts=count(links.data??[],'class_id'),testCounts=count(tests.data??[],'class_id');
  return (classes.data??[]).map((c:any)=>({classId:c.id,students:studentCounts.get(c.id)??0,subjects:subjectCounts.get(c.id)??0,tests:testCounts.get(c.id)??0}));
}
async subjectInsights(initData:string){
  await this.access(initData,['super_admin','classes']);
  const [subjects,links,tests]=await Promise.all([
    this.supabase.client.from('subjects').select('id').limit(500),
    this.supabase.client.from('class_subjects').select('subject_id').limit(5000),
    this.supabase.client.from('tests').select('subject_id').eq('status','published').limit(5000),
  ]);
  if(subjects.error||links.error||tests.error)throw new Error('Fan tahlili ma’lumotlarini yuklash amalga oshmadi.');
  const count=(rows:any[],key:string)=>{const map=new Map<string,number>();for(const row of rows??[]){if(row[key])map.set(row[key],(map.get(row[key])??0)+1);}return map;};
  const classCounts=count(links.data??[],'subject_id'),testCounts=count(tests.data??[],'subject_id');
  return (subjects.data??[]).map((subject:any)=>({subjectId:subject.id,classes:classCounts.get(subject.id)??0,tests:testCounts.get(subject.id)??0}));
}
async createClass(initData:string,name:string){await this.access(initData,['super_admin','classes']);const normalized=name.trim().toUpperCase();const match=normalized.match(/^(5|6|7|8|9|10|11)-([A-Z])$/);if(!match)throw new BadRequestException('Sinf nomi 5-A dan 11-A gacha bo‘lgan formatda bo‘lishi kerak.');const grade=Number(match[1]);const section=match[2];const {data,error}=await this.supabase.client.from('classes').insert({name:normalized,grade,section,is_active:true,sort_order:grade*10}).select('id,name,grade,section,is_active').single();if(error?.code==='23505')throw new BadRequestException('Bu sinf allaqachon mavjud.');if(error||!data)throw new Error('Sinf yaratilmadi.');return data;}async toggleClass(initData:string,classId:string,isActive:boolean){await this.access(initData,['super_admin','classes']);if(!classId)throw new BadRequestException('Sinf ID kiritilmagan.');const {data,error}=await this.supabase.client.from('classes').update({is_active:isActive}).eq('id',classId).select('id,name,is_active').single();if(error?.code==='PGRST116')throw new NotFoundException('Sinf topilmadi.');if(error||!data)throw new Error('Sinf holatini yangilash amalga oshmadi.');return data;}
async subjects(initData:string){
  await this.access(initData,['super_admin','classes']);
  const {data,error}=await this.supabase.client.from('subjects').select('id,name,description,is_active').order('name');
  if(error)throw new Error('Fanlar ro‘yxatini yuklash amalga oshmadi.');
  return data??[];
}
async createSubject(initData:string,name:string,description?:string){
  await this.access(initData,['super_admin','classes']);
  const normalized=name.trim().replace(/\s+/g,' ');
  if(normalized.length<2||normalized.length>60)throw new BadRequestException('Fan nomi 2–60 belgi oralig‘ida bo‘lishi kerak.');
  const {data:duplicate,error:duplicateError}=await this.supabase.client.from('subjects').select('id').ilike('name',normalized).limit(1).maybeSingle();
  if(duplicateError)throw new Error('Mavjud fanlarni tekshirish amalga oshmadi.');
  if(duplicate)throw new BadRequestException('Bu fan avval qo‘shilgan.');
  const {data,error}=await this.supabase.client.from('subjects').insert({name:normalized,description:description?.trim()||null,is_active:true}).select('id,name,description,is_active').single();
  if(error?.code==='23505')throw new BadRequestException('Bu fan avval qo‘shilgan.');
  if(error||!data)throw new Error('Fan yaratilmadi.');
  return data;
}
async toggleSubject(initData:string,subjectId:string,isActive:boolean){
  await this.access(initData,['super_admin','classes']);
  if(!subjectId||typeof isActive!=='boolean')throw new BadRequestException('Fan holati noto‘g‘ri.');
  const {data,error}=await this.supabase.client.from('subjects').update({is_active:isActive,updated_at:new Date().toISOString()}).eq('id',subjectId).select('id,name,is_active').maybeSingle();
  if(error)throw new Error('Fan holatini yangilash amalga oshmadi.');
  if(!data)throw new NotFoundException('Fan topilmadi.');
  return data;
}
async testClasses(initData:string){await this.access(initData,['super_admin','tests']);const {data,error}=await this.supabase.client.from('classes').select('id,name,grade,section,is_active,sort_order').eq('is_active',true).order('sort_order');if(error)throw new Error('Test sinflarini yuklash amalga oshmadi.');return data??[];}async testSubjects(initData:string){await this.access(initData,['super_admin','tests']);const {data,error}=await this.supabase.client.from('subjects').select('id,name').eq('is_active',true).order('name');if(error)throw new Error('Test fanlarini yuklash amalga oshmadi.');return data??[];}async tests(initData:string){await this.access(initData,['super_admin','tests']);const {data,error}=await this.supabase.client.from('tests').select('id,title,description,class_id,subject_id,status,duration_seconds,reward_stars,available_from,available_until,created_at').order('created_at',{ascending:false}).limit(100);if(error)throw new Error('Testlar ro‘yxatini yuklash amalga oshmadi.');const ids=(data??[]).map(x=>x.id);const counts=ids.length?await this.supabase.client.from('test_questions').select('test_id').in('test_id',ids):{data:[],error:null};if(counts.error)throw new Error('Test savollari sonini yuklash amalga oshmadi.');const map=new Map<string,number>();for(const q of counts.data??[])map.set(q.test_id,(map.get(q.test_id)??0)+1);return(data??[]).map(x=>({...x,question_count:map.get(x.id)??0}));}async deleteTest(initData:string,testId:string){await this.access(initData,['super_admin','tests']);if(!testId)throw new BadRequestException('Test tanlanmagan.');const {data,error}=await this.supabase.client.from('tests').update({status:'archived',updated_at:new Date().toISOString()}).eq('id',testId).select('id,title,status').maybeSingle();if(error||!data)throw new NotFoundException('Test topilmadi yoki arxivlanmadi.');return data;}
async createTest(initData:string,input:{title?:string;description?:string;classId?:string;subjectId?:string;durationSeconds?:number;rewardStars?:number;questions?:{questionText:string;options:string[];correctOptionIndex:number;explanation?:string}[]}){const admin=await this.access(initData,['super_admin','tests']);const title=String(input.title??'').trim();const classId=String(input.classId??'');const subjectId=String(input.subjectId??'');if(!classId)throw new BadRequestException('Test uchun sinfni tanlash majburiy.');if(!subjectId)throw new BadRequestException('Test uchun fanni tanlash majburiy.');const [classResult,subjectResult]=await Promise.all([this.supabase.client.from('classes').select('id').eq('id',classId).eq('is_active',true).maybeSingle(),this.supabase.client.from('subjects').select('id').eq('id',subjectId).eq('is_active',true).maybeSingle()]);if(classResult.error||!classResult.data)throw new BadRequestException('Tanlangan sinf faol emas yoki topilmadi.');if(subjectResult.error||!subjectResult.data)throw new BadRequestException('Tanlangan fan faol emas yoki topilmadi.');const questions=Array.isArray(input.questions)?input.questions:[];const duration=Number(input.durationSeconds??0);const stars=Number(input.rewardStars??0);if(title.length<3||title.length>180)throw new BadRequestException('Test nomi 3–180 belgi bo‘lishi kerak.');if(!questions.length||questions.length>100)throw new BadRequestException('Testda 1–100 ta savol bo‘lishi kerak.');if(!Number.isInteger(duration)||duration<0||duration>14400||!Number.isInteger(stars)||stars<0||stars>100)throw new BadRequestException('Vaqt yoki yulduz miqdori noto‘g‘ri.');for(const q of questions){const text=String(q.questionText??'').trim();const options=Array.isArray(q.options)?q.options.map(x=>String(x).trim()):[];if(text.length<5||text.length>2000||options.length<2||options.length>6||options.some(x=>!x||x.length>300)||!Number.isInteger(q.correctOptionIndex)||q.correctOptionIndex<0||q.correctOptionIndex>=options.length)throw new BadRequestException('Savol matni, variantlari yoki to‘g‘ri javobi noto‘g‘ri.');}const {data,error}=await this.supabase.client.rpc('admin_create_test',{
  p_admin_id:admin.id,
  p_title:title,
  p_description:String(input.description??'').trim()||null,
  p_class_id:classId,
  p_subject_id:subjectId,
  p_duration_seconds:duration,
  p_reward_stars:stars,
  p_questions:questions.map(q=>({questionText:q.questionText.trim(),options:q.options.map(x=>String(x).trim()),correctOptionIndex:q.correctOptionIndex,explanation:String(q.explanation??'').trim()||null})),
});
if(error||!data) throw new Error('Test va savollarini atomik saqlash amalga oshmadi: '+(error?.message??'Server javobi bo‘sh.'));
return data;
}
async publishTest(initData:string,testId:string,published:boolean){await this.access(initData,['super_admin','tests']);if(!testId)throw new BadRequestException('Test tanlanmagan.');const {data:target,error:targetError}=await this.supabase.client.from('tests').select('id,class_id,subject_id,status').eq('id',testId).maybeSingle();if(targetError||!target)throw new NotFoundException('Test topilmadi.');if(target.status==='archived')throw new BadRequestException('Arxivlangan testni qayta e’lon qilib bo‘lmaydi.');if(published){if(!target.class_id)throw new BadRequestException('Testni e’lon qilishdan oldin unga aniq sinf biriktiring.');const {data:targetClass,error:classError}=await this.supabase.client.from('classes').select('id').eq('id',target.class_id).eq('is_active',true).maybeSingle();if(classError||!targetClass)throw new BadRequestException('Test biriktirilgan sinf faol emas.');if(target.subject_id){const {data:targetSubject,error:subjectError}=await this.supabase.client.from('subjects').select('id').eq('id',target.subject_id).eq('is_active',true).maybeSingle();if(subjectError||!targetSubject)throw new BadRequestException('Test biriktirilgan fan faol emas.');}const {count,error:countError}=await this.supabase.client.from('test_questions').select('id',{count:'exact',head:true}).eq('test_id',testId);if(countError||!count)throw new BadRequestException('E’lon qilishdan oldin testga kamida bitta savol qo‘shing.');}const {data,error}=await this.supabase.client.from('tests').update({status:published?'published':'draft',updated_at:new Date().toISOString()}).eq('id',testId).select('id,title,status').maybeSingle();if(error||!data)throw new NotFoundException('Test topilmadi yoki holatini o‘zgartirib bo‘lmadi.');return data;}
async news(initData:string){await this.access(initData,['super_admin','news']);const {data,error}=await this.supabase.client.from('news_posts').select('id,title,body,media_items,image_paths,status,published_at,visible_at,visibility_delay_hours,created_at').order('created_at',{ascending:false}).limit(50);if(error)throw new Error('Yangiliklarni yuklash amalga oshmadi.');const ids=(data??[]).map(item=>item.id);const [likesResult]=await Promise.all([ids.length?this.supabase.client.from('news_likes').select('post_id').in('post_id',ids):Promise.resolve({data:[],error:null})]);if(likesResult.error)throw new Error('Yangiliklar tahlilini yuklash amalga oshmadi.');const counts=new Map<string,number>();for(const like of likesResult.data??[])counts.set(like.post_id,(counts.get(like.post_id)??0)+1);return(data??[]).map(item=>({...item,likesCount:counts.get(item.id)??0}));}
async uploadNewsMedia(initData:string,input:{fileBase64?:string;fileName?:string;mimeType?:string}){
  const user=await this.access(initData,['super_admin','news']);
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
  const user=await this.access(initData,['super_admin','news']);
  const title=input.title?.trim();const body=input.body?.trim();
  if(!title||title.length>120||!body||body.length<10||body.length>5000)throw new BadRequestException('Sarlavha 1–120 belgi, matn esa 10–5000 belgi bo‘lishi kerak.');
  const mediaItems=Array.isArray(input.mediaItems)?input.mediaItems:[];const delay=Number(input.visibilityDelayHours??0);if(!Number.isInteger(delay)||delay<0||delay>48)throw new BadRequestException('Yangilikni ochish muddati 0–48 soat oralig‘ida bo‘lishi kerak.');
  if(mediaItems.length>8||mediaItems.some(item=>!item||typeof item.path!=='string'||!item.path.startsWith(user.id+'/')||typeof item.url!=='string'||!['image','video','audio'].includes(item.kind)||typeof item.mime_type!=='string'))throw new BadRequestException('Yangilik media fayllari noto‘g‘ri yoki ruxsatsiz.');
  const {data,error}=await this.supabase.client.from('news_posts').insert({title,body,media_items:mediaItems,visibility_delay_hours:delay,status:'draft',created_by:user.id}).select('id,title,body,media_items,status,published_at,visible_at,visibility_delay_hours,created_at').single();
  if(error||!data)throw new Error('Yangilik qoralama sifatida saqlanmadi.');
  return data;
}
async deleteNews(initData:string,id:string){await this.access(initData,['super_admin','news']);if(!id)throw new BadRequestException('Yangilik ID kiritilmagan.');const {data,error}=await this.supabase.client.from('news_posts').update({status:'archived',updated_at:new Date().toISOString()}).eq('id',id).select('id,title,status').maybeSingle();if(error||!data)throw new NotFoundException('Yangilik topilmadi yoki arxivlanmadi.');return data;}
async publishNews(initData:string,id:string,published:boolean){
  await this.access(initData,['super_admin','news']);
  if(!id)throw new BadRequestException('Yangilik ID kiritilmagan.');
  const {data:existing,error:readError}=await this.supabase.client.from('news_posts').select('id,visibility_delay_hours,status').eq('id',id).maybeSingle();
  if(readError||!existing)throw new NotFoundException('Yangilik topilmadi.');
  if(existing.status==='archived')throw new BadRequestException('Arxivlangan yangilikni qayta e’lon qilib bo‘lmaydi.');
  const publishedAt=published?new Date():null;
  const delay=Math.max(0,Math.min(48,Number(existing.visibility_delay_hours??0)));
  const visibleAt=publishedAt?new Date(publishedAt.getTime()+delay*3600000):null;
  const {data,error}=await this.supabase.client.from('news_posts').update({status:published?'published':'draft',published_at:publishedAt?.toISOString()??null,visible_at:visibleAt?.toISOString()??null}).eq('id',id).select('id,title,status,published_at,visible_at,visibility_delay_hours').single();
  if(error?.code==='PGRST116')throw new NotFoundException('Yangilik topilmadi.');
  if(error||!data)throw new Error('Yangilik holatini o‘zgartirib bo‘lmadi.');
  let notificationsSent=0;
  if(published&&visibleAt&&visibleAt.getTime()<=Date.now()){
    const [students,admins]=await Promise.all([
      this.supabase.client.from('app_users').select('id').eq('registration_status','profile_completed'),
      this.supabase.client.from('admin_accounts').select('user_id').eq('status','active'),
    ]);
    if(!students.error&&!admins.error){
      const adminIds=new Set((admins.data??[]).map((item:any)=>item.user_id));
      const recipients=(students.data??[]).map((item:any)=>item.id).filter((userId:string)=>!adminIds.has(userId));
      if(recipients.length){
        const {data:sent,error:notificationError}=await this.supabase.client.from('notifications').insert(recipients.map((userId:string)=>({user_id:userId,type:'news',title:'Yangi maktab yangiligi',body:data.title,payload:{newsId:data.id}}))).select('id');
        if(notificationError)console.error('News notification delivery failed:',notificationError.message);
        else notificationsSent=sent?.length??recipients.length;
      }
    }else console.error('News notification recipients lookup failed:',students.error?.message??admins.error?.message);
  }
  return {...data,notificationsSent};
}

async moderationReports(initData:string){
  await this.access(initData,['super_admin','moderation']);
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
  const admin=await this.access(initData,['super_admin','moderation']);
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
  const admin=await this.access(initData,['super_admin','support']);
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
  const admin=await this.access(initData,['super_admin','support']);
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
  const admin=await this.access(initData,['super_admin','support']);
  if(!conversationId||!body?.trim()||body.length>3000)throw new BadRequestException('Javob 1–3000 belgi oralig‘ida bo‘lishi kerak.');
  const {data:conv,error}=await this.supabase.client.from('admin_support_conversations').select('id,room_id,student_id,status').eq('id',conversationId).maybeSingle();
  if(error||!conv)throw new NotFoundException('Murojaat topilmadi.');
  if(conv.status!=='open')throw new BadRequestException('Yopilgan murojaatga javob yuborib bo‘lmaydi.');
  const inserted=await this.supabase.client.from('chat_messages').insert({room_id:conv.room_id,sender_id:admin.id,message_type:'text',body:body.trim()}).select('id,created_at').single();
  if(inserted.error||!inserted.data)throw new Error('Administrator javobi yuborilmadi.');
  await this.supabase.client.from('admin_support_conversations').update({updated_at:new Date().toISOString()}).eq('id',conversationId);
  await this.supabase.client.from('notifications').insert({user_id:conv.student_id,type:'admin_support_reply',title:'Administrator javob berdi',body:'Murojaatingizga yangi javob keldi.',payload:{conversationId}});
  return {success:true,id:inserted.data.id,created_at:inserted.data.created_at};
}
async setSupportStatus(initData:string,conversationId:string,status:'open'|'closed'){
  await this.access(initData,['super_admin','support']);
  if(!conversationId||!['open','closed'].includes(status))throw new BadRequestException('Murojaat holati noto‘g‘ri.');
  const {data,error}=await this.supabase.client.from('admin_support_conversations').update({status,closed_at:status==='closed'?new Date().toISOString():null,updated_at:new Date().toISOString()}).eq('id',conversationId).select('id,status').maybeSingle();
  if(error||!data)throw new NotFoundException('Murojaat topilmadi.');
  return data;
}
async registrationRequests(initData:string){
  await this.access(initData,['super_admin','students','registration']);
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
  const reviewer=await this.access(initData,['super_admin','students','registration']);
  if(!userId) throw new BadRequestException('Ariza foydalanuvchisi ko‘rsatilmagan.');
  if(decision!=='approve'&&decision!=='reject') throw new BadRequestException('Ariza bo‘yicha qaror noto‘g‘ri.');
  if(decision==='reject'&&(!reason?.trim()||reason.trim().length>500))
    throw new BadRequestException('Rad etish sababini 1–500 belgi oralig‘ida kiriting.');
  const {data,error}=await this.supabase.client.rpc('admin_review_student_registration',{
    p_user_id:userId,
    p_reviewer_id:reviewer.id,
    p_decision:decision,
    p_reason:decision==='reject'?reason!.trim():null,
  });
  if(error) throw new BadRequestException(error.message||'Arizani ko‘rib chiqish va audit yozuvi amalga oshmadi.');
  return data;
}

async books(initData:string){
  await this.access(initData,['super_admin','books']);
  const {data,error}=await this.supabase.client.from('books')
    .select('id,title,author,description,cover_path,subject_id,reading_reward_stars,status,created_at')
    .order('created_at',{ascending:false}).limit(100);
  if(error) throw new Error('Kitoblar ro‘yxatini yuklash amalga oshmadi.');
  return data??[];
}
async createBook(initData:string,input:{title?:string;author?:string;description?:string;pdfBase64?:string;fileName?:string;readingRewardStars?:number}){
  const user=await this.access(initData,['super_admin','books']);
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
  await this.access(initData,['super_admin','books']);
  if(!bookId) throw new BadRequestException('Kitob tanlanmagan.');
  const {data,error}=await this.supabase.client.from('books')
    .update({status:published?'published':'archived',published_at:published?new Date().toISOString():null,updated_at:new Date().toISOString()})
    .eq('id',bookId).select('id,title,status').maybeSingle();
  if(error) throw new Error('Kitob holatini saqlash amalga oshmadi.');
  if(!data) throw new NotFoundException('Kitob topilmadi.');
  return {success:true,book:data};
}
async games(initData:string){
  await this.access(initData,['super_admin','games']);
  const {data,error}=await this.supabase.client.from('games')
    .select('id,code,title,description,icon_path,config,reward_config,is_enabled,updated_at')
    .order('title',{ascending:true});
  if(error) throw new Error('O‘yinlar ro‘yxatini yuklash amalga oshmadi.');
  return data??[];
}
async toggleGame(initData:string,gameId:string,isEnabled:boolean){
  await this.access(initData,['super_admin','games']);
  if(!gameId) throw new BadRequestException('O‘yin tanlanmagan.');
  const {data,error}=await this.supabase.client.from('games')
    .update({is_enabled:isEnabled,updated_at:new Date().toISOString()})
    .eq('id',gameId).select('id,code,title,is_enabled').maybeSingle();
  if(error) throw new Error('O‘yin holatini saqlash amalga oshmadi.');
  if(!data) throw new NotFoundException('O‘yin topilmadi.');
  return {success:true,game:data};
}
async updateGameRewards(initData:string,gameId:string,baseStars?:number,minimumScore?:number){
  await this.access(initData,['super_admin','games']);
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
  const allowedRoles=['helper_admin'];
  if(decision==='approve'&&(!roleCode||!allowedRoles.includes(roleCode))) throw new BadRequestException('Beriladigan administrator roli noto‘g‘ri.');
  const requestInfo=await this.supabase.client.from('admin_access_requests').select('user_id').eq('id',requestId).maybeSingle();
  if(requestInfo.error||!requestInfo.data)throw new NotFoundException('Administrator so‘rovi topilmadi.');
  const {data,error}=await this.supabase.client.rpc('admin_review_access_request',{
    p_request_id:requestId,
    p_reviewer_id:reviewer.id,
    p_decision:decision,
    p_role_code:decision==='approve'?roleCode:null,
  });
  if(error) throw new BadRequestException(error.message||'Administrator so‘rovini ko‘rib chiqish amalga oshmadi.');
  if(decision==='approve'){
    const role=this.supabase.client.from('admin_roles').select('id').eq('code','helper_admin').maybeSingle();
    const {data:helperRole,error:roleError}=await role;
    if(roleError||!helperRole)throw new Error('Yordamchi admin roli topilmadi.');
    const {error:permissionError}=await this.supabase.client.from('admin_accounts').update({permissions:['notifications']}).eq('user_id',requestInfo.data.user_id).eq('role_id',helperRole.id);
    if(permissionError)throw new Error('Yangi yordamchi admin bildirishnoma ruxsatini saqlash amalga oshmadi.');
  }
  return data;
}

async zakovatDashboard(initData:string){
  await this.access(initData,['super_admin','zakovat']);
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
  const admin=await this.access(initData,['super_admin','zakovat']);
  if(!teamId||!['approve','reject'].includes(decision)) throw new BadRequestException('Jamoa qarori noto‘g‘ri.');
  const {data,error}=await this.supabase.client.rpc('admin_review_zakovat_team',{
    p_team_id:teamId,
    p_decision:decision,
    p_admin_id:admin.id,
    p_note:String(note??'').trim().slice(0,500)||null,
  });
  if(error) throw new BadRequestException(error.message||'Zakovat jamoasi qarorini atomik saqlash amalga oshmadi.');
  return data;
}

async createZakovatCompetition(initData:string,input:{title?:string;description?:string;questionCount?:number;minTeams?:number;maxTeams?:number;firstPlaceStars?:number;secondPlaceStars?:number;thirdPlaceStars?:number;startsAt?:string}){
  const admin=await this.access(initData,['super_admin','zakovat']);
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
  await this.access(initData,['super_admin','zakovat']);
  const competitionId=String(input.competitionId??'');const questionText=String(input.questionText??'').trim();const correctAnswer=String(input.correctAnswer??'').trim();
  const time=Number(input.timeLimitSeconds??60);const points=Number(input.points??1);
  if(!competitionId||questionText.length<5||questionText.length>3000||correctAnswer.length<1||correctAnswer.length>500) throw new BadRequestException('Savol yoki to‘g‘ri javob noto‘g‘ri kiritilgan.');
  if(input.removeImage&&input.imageBase64) throw new BadRequestException('Rasmni almashtirish yoki o‘chirish amallaridan bittasini tanlang.');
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
    if(error||!data){if(imagePath)await this.supabase.client.storage.from('zakovat-question-images').remove([imagePath]);throw new Error('Savolni yangilash amalga oshmadi.');}
    if(existing.image_path&&(input.removeImage||imagePath)){const {error:cleanupError}=await this.supabase.client.storage.from('zakovat-question-images').remove([existing.image_path]);if(cleanupError)console.error('Old Zakovat question image cleanup failed:',cleanupError.message);}
    return data;
  }
  const {count,error:countError}=await this.supabase.client.from('zakovat_questions').select('*',{count:'exact',head:true}).eq('competition_id',competitionId);
  if(countError){if(imagePath)await this.supabase.client.storage.from('zakovat-question-images').remove([imagePath]);throw new Error('Savollar sonini tekshirish amalga oshmadi.');}
  if((count??0)>=Number(competition.question_count)){if(imagePath)await this.supabase.client.storage.from('zakovat-question-images').remove([imagePath]);throw new BadRequestException('Belgilangan savollar soniga yetdingiz.');}
  const {data,error}=await this.supabase.client.from('zakovat_questions').insert({
    competition_id:competitionId,sort_order:(count??0)+1,question_text:questionText,
    correct_answer:correctAnswer,answer_text:correctAnswer,time_limit_seconds:time,points,
    answer_mode:input.answerMode==='exact'?'exact':'manual',image_path:imagePath
  }).select('*').single();
  if(error||!data){if(imagePath)await this.supabase.client.storage.from('zakovat-question-images').remove([imagePath]);throw new Error('Savolni saqlash amalga oshmadi.');}
  return data;
}

async deleteZakovatQuestion(initData:string,questionId:string){
  await this.access(initData,['super_admin','zakovat']);
  if(!questionId) throw new BadRequestException('Savol tanlanmagan.');
  const {data,error}=await this.supabase.client.rpc('admin_delete_zakovat_question',{p_question_id:questionId});
  if(error) throw new BadRequestException(error.message||'Savolni xavfsiz o‘chirish amalga oshmadi.');
  if(data?.imagePath){
    const {error:storageError}=await this.supabase.client.storage.from('zakovat-question-images').remove([data.imagePath]);
    if(storageError) console.error('Zakovat question image cleanup failed:',storageError.message);
  }
  return {success:true,remainingQuestions:Number(data?.remainingQuestions??0)};
}

async assignZakovatTeams(initData:string,competitionId:string,teamIds:string[]){
  await this.access(initData,['super_admin','zakovat']);
  if(!competitionId) throw new BadRequestException('Musobaqa tanlanmagan.');
  const unique=[...new Set((teamIds??[]).filter(Boolean))];
  const {data,error}=await this.supabase.client.rpc('admin_assign_zakovat_teams',{
    p_competition_id:competitionId,
    p_team_ids:unique,
  });
  if(error) throw new BadRequestException(error.message||'Musobaqa jamoalarini atomik biriktirish amalga oshmadi.');
  return data;
}

async startZakovatCompetition(initData:string,competitionId:string){
  await this.access(initData,['super_admin','zakovat']);
  if(!competitionId) throw new BadRequestException('Musobaqa tanlanmagan.');
  const {data,error}=await this.supabase.client.rpc('admin_start_zakovat_competition',{p_competition_id:competitionId});
  if(error) throw new BadRequestException(error.message||'Zakovat musobaqasini xavfsiz boshlash amalga oshmadi.');
  return data;
}

async openZakovatQuestion(initData:string,competitionId:string,questionId:string){
  await this.access(initData,['super_admin','zakovat']);
  const {data:competition,error:competitionError}=await this.supabase.client.from('zakovat_competitions').select('starts_at').eq('id',competitionId).maybeSingle();
  if(competitionError||!competition) throw new NotFoundException('Musobaqa topilmadi.');
  if(competition.starts_at&&new Date(competition.starts_at).getTime()>Date.now()) throw new BadRequestException('Musobaqaning belgilangan boshlanish vaqti hali kelmagan.');
  const {data,error}=await this.supabase.client.rpc('zakovat_open_question',{p_competition_id:competitionId,p_question_id:questionId});
  if(error) throw new BadRequestException(error.message||'Savolni ochib bo‘lmadi.');
  return data;
}

async getZakovatCompetitionAdmin(initData:string,competitionId:string){
  await this.access(initData,['super_admin','zakovat']);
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
  const admin=await this.access(initData,['super_admin','zakovat']);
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

async cancelZakovatCompetition(initData:string,competitionId:string){
  await this.access(initData,['super_admin','zakovat']);
  if(!competitionId)throw new BadRequestException('Musobaqa tanlanmagan.');
  const {data,error}=await this.supabase.client.rpc('admin_cancel_zakovat_competition',{p_competition_id:competitionId});
  if(error)throw new BadRequestException(error.message||'Musobaqani atomik bekor qilish amalga oshmadi.');
  return data;
}
async finalizeZakovatCompetition(initData:string,competitionId:string,places:{teamId:string;place:number}[]){
  const admin=await this.access(initData,['super_admin','zakovat']);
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


async openStudentDirectChat(initData:string,studentId:string) {
  const admin=await this.access(initData,['super_admin','students']);
  if(!studentId||studentId===admin.id)throw new BadRequestException('O‘quvchi tanlanmagan.');
  const [student,adminTarget,blocked]=await Promise.all([
    this.supabase.client.from('app_users').select('id,first_name,last_name,nickname,class_id').eq('id',studentId).eq('registration_status','profile_completed').maybeSingle(),
    this.supabase.client.from('admin_accounts').select('user_id').eq('user_id',studentId).eq('status','active').maybeSingle(),
    this.supabase.client.from('user_blocks').select('blocker_id').or('and(blocker_id.eq.'+admin.id+',blocked_id.eq.'+studentId+'),and(blocker_id.eq.'+studentId+',blocked_id.eq.'+admin.id+')').maybeSingle(),
  ]);
  if(student.error||!student.data||adminTarget.data)throw new NotFoundException('Tasdiqlangan o‘quvchi topilmadi.');
  if(blocked.error||blocked.data)throw new ForbiddenException('Bu foydalanuvchi bilan chat ochish cheklangan.');
  const {data:roomId,error}=await this.supabase.client.rpc('open_direct_chat',{p_user_a:admin.id,p_user_b:studentId});
  if(error||!roomId)throw new Error('O‘quvchi bilan chat ochilmadi.');
  return {roomId,student:{id:student.data.id,firstName:student.data.first_name,lastName:student.data.last_name,nickname:student.data.nickname}};
}

private async verifyAdminStudentChat(initData:string,roomId:string) {
  const admin=await this.access(initData,['super_admin','students']);
  if(!roomId)throw new BadRequestException('Chat tanlanmagan.');
  const [room,membership,members]=await Promise.all([
    this.supabase.client.from('chat_rooms').select('id,room_type').eq('id',roomId).maybeSingle(),
    this.supabase.client.from('chat_members').select('room_id').eq('room_id',roomId).eq('user_id',admin.id).maybeSingle(),
    this.supabase.client.from('chat_members').select('user_id').eq('room_id',roomId),
  ]);
  if(room.error||!room.data||room.data.room_type!=='direct'||membership.error||!membership.data||members.error||(members.data??[]).length!==2)
    throw new ForbiddenException('Bu chatga kirish huquqi yo‘q.');
  const studentId=(members.data??[]).find((x:any)=>x.user_id!==admin.id)?.user_id;
  if(!studentId)throw new ForbiddenException('Chat ishtirokchisi topilmadi.');
  const [student,adminTarget,blocked]=await Promise.all([
    this.supabase.client.from('app_users').select('id,first_name,last_name,nickname').eq('id',studentId).eq('registration_status','profile_completed').maybeSingle(),
    this.supabase.client.from('admin_accounts').select('user_id').eq('user_id',studentId).eq('status','active').maybeSingle(),
    this.supabase.client.from('user_blocks').select('blocker_id').or('and(blocker_id.eq.'+admin.id+',blocked_id.eq.'+studentId+'),and(blocker_id.eq.'+studentId+',blocked_id.eq.'+admin.id+')').maybeSingle(),
  ]);
  if(student.error||!student.data||adminTarget.data)throw new ForbiddenException('Bu chat tasdiqlangan o‘quvchi bilan emas.');
  if(blocked.error||blocked.data)throw new ForbiddenException('Bu foydalanuvchi bilan chat cheklangan.');
  return {admin,student:student.data};
}

async getStudentDirectChatMessages(initData:string,roomId:string) {
  const {admin,student}=await this.verifyAdminStudentChat(initData,roomId);
  const [messages,members]=await Promise.all([
    this.supabase.client.from('chat_messages').select('id,sender_id,message_type,body,created_at,edited_at,deleted_at')
      .eq('room_id',roomId).order('created_at',{ascending:true}).limit(100),
    this.supabase.client.from('chat_members').select('user_id,last_read_at').eq('room_id',roomId),
  ]);
  if(messages.error||members.error)throw new Error('Chat xabarlarini yuklash amalga oshmadi.');
  const studentMember=(members.data??[]).find((x:any)=>x.user_id===student.id);
  const readAt=studentMember?.last_read_at?new Date(studentMember.last_read_at).getTime():0;
  await this.supabase.client.from('chat_members').update({last_read_at:new Date().toISOString()}).eq('room_id',roomId).eq('user_id',admin.id);
  return {
    student:{id:student.id,firstName:student.first_name,lastName:student.last_name,nickname:student.nickname},
    messages:(messages.data??[]).map((x:any)=>({
      id:x.id,senderId:x.sender_id,messageType:x.message_type,body:x.deleted_at?'Xabar o‘chirildi':x.body,
      createdAt:x.created_at,editedAt:x.edited_at,isMine:x.sender_id===admin.id,
      isRead:x.sender_id===admin.id&&readAt>=new Date(x.created_at).getTime(),
    })),
  };
}

async sendStudentDirectChatMessage(initData:string,roomId:string,body:string) {
  const {admin}=await this.verifyAdminStudentChat(initData,roomId);
  const message=String(body??'').trim();
  if(!message||message.length>2000)throw new BadRequestException('Xabar 1–2000 belgi bo‘lishi kerak.');
  const {data,error}=await this.supabase.client.from('chat_messages').insert({
    room_id:roomId,sender_id:admin.id,message_type:'text',body:message,
  }).select('id').single();
  if(error||!data)throw new Error('Xabar yuborilmadi.');
  return {success:true,messageId:data.id};
}

}
