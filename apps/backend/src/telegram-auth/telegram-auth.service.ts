import {BadRequestException,ConflictException,ForbiddenException,Injectable,NotFoundException,HttpException,HttpStatus,UnauthorizedException} from '@nestjs/common';
import {createHmac,randomBytes,randomUUID,timingSafeEqual} from 'node:crypto';
import {SupabaseService} from '../supabase/supabase.service';
import {Chess} from 'chess.js';

type TgUser={id:number;username?:string;language_code?:string};

function dailyShuffle<T>(items:T[],seed:string):T[]{
  const result=[...items];let state=0;
  for(let i=0;i<seed.length;i++)state=(Math.imul(state,31)+seed.charCodeAt(i))>>>0;
  for(let i=result.length-1;i>0;i--){state=(Math.imul(state,1664525)+1013904223)>>>0;const j=state%(i+1);[result[i],result[j]]=[result[j],result[i]];}
  return result;
}
function transformSudoku(puzzle:number[][],solution:number[][],seed:string){
  const digits=dailyShuffle([1,2,3,4,5,6,7,8,9],seed+':digits');
  const bandOrder=dailyShuffle([0,1,2],seed+':bands');
  const rowOrder=bandOrder.flatMap(band=>dailyShuffle([0,1,2],seed+':rows:'+band).map(row=>band*3+row));
  const stackOrder=dailyShuffle([0,1,2],seed+':stacks');
  const columnOrder=stackOrder.flatMap(stack=>dailyShuffle([0,1,2],seed+':cols:'+stack).map(col=>stack*3+col));
  const transform=(grid:number[][])=>rowOrder.map(row=>columnOrder.map(col=>{const value=grid[row][col];return value===0?0:digits[value-1];}));
  return {puzzle:transform(puzzle),solution:transform(solution)};
}
function transformWordGrid(grid:string[][],seed:string):string[][]{
  const mode=dailyShuffle([0,1,2,3],seed+':word-grid')[0];
  if(mode===1)return grid.map(row=>[...row].reverse());
  if(mode===2)return [...grid].reverse().map(row=>[...row]);
  if(mode===3)return grid[0].map((_,column)=>grid.map(row=>row[column]));
  return grid.map(row=>[...row]);
}
@Injectable()
export class TelegramAuthService {
  constructor(private readonly supabase:SupabaseService) {}
  private readonly adminLoginFailures=new Map<string,{count:number;windowStartedAt:number;lockedUntil:number}>();

  private async platformFeatureEnabled(key:string,fallback=true):Promise<boolean>{const {data,error}=await this.supabase.client.from('platform_settings').select('value').eq('key',key).maybeSingle();if(error)throw new Error('Platforma sozlamasini tekshirish amalga oshmadi.');return data?data.value===true:fallback;}
  private async requirePlatformFeature(key:string,message:string){if(!(await this.platformFeatureEnabled(key,true)))throw new ForbiddenException(message);}

  private getAdminSessionSecret():Buffer {
    const botToken=process.env.TELEGRAM_BOT_TOKEN;
    if(!botToken) throw new Error('TELEGRAM_BOT_TOKEN backend muhitida sozlanmagan.');
    return createHmac('sha256',botToken).update('Paxtaobod Admin Session v1').digest();
  }

  async adminLogin(initData:string,login:string) {
    const auth=await this.authenticate(initData);
    const now=Date.now();
    const current=this.adminLoginFailures.get(auth.user.id);
    if(current?.lockedUntil&&current.lockedUntil>now) throw new HttpException('Kirish urinishlari ko‘payib ketdi. 15 daqiqadan keyin qayta urinib ko‘ring.',HttpStatus.TOO_MANY_REQUESTS);
    const supplied=Buffer.from(typeof login==='string'?login:'','utf8');
    const matches=(configured:string|undefined)=>{
      if(!configured)return false;
      const expected=Buffer.from(configured,'utf8');
      return supplied.length===expected.length&&timingSafeEqual(supplied,expected);
    };
    const superAdminLogin=matches(process.env.ADMIN_LOGIN);
    const helperAdminLogin=matches(process.env.HELPER_ADMIN_LOGIN);
    if(!superAdminLogin&&!helperAdminLogin){
      const state=current&&now-current.windowStartedAt<15*60*1000?current:{count:0,windowStartedAt:now,lockedUntil:0};
      state.count+=1;
      if(state.count>=5)state.lockedUntil=now+15*60*1000;
      this.adminLoginFailures.set(auth.user.id,state);
      throw new UnauthorizedException('Login noto‘g‘ri.');
    }
    this.adminLoginFailures.delete(auth.user.id);
    if(superAdminLogin){
      const {data:superRole,error:roleError}=await this.supabase.client.from('admin_roles')
        .select('id').eq('code','super_admin').eq('is_active',true).maybeSingle();
      if(roleError||!superRole?.id)throw new Error('Super admin roli topilmadi.');
      const {error:grantError}=await this.supabase.client.from('admin_accounts').upsert({
        user_id:auth.user.id,role_id:superRole.id,status:'active',approved_at:new Date().toISOString(),permissions:['all'],
      },{onConflict:'user_id,role_id'});
      if(grantError)throw new Error('Super admin vakolatini berish amalga oshmadi.');
      const {data:helperRole}=await this.supabase.client.from('admin_roles').select('id').eq('code','helper_admin').maybeSingle();
      if(helperRole?.id)await this.supabase.client.from('admin_accounts').update({status:'revoked',updated_at:new Date().toISOString()}).eq('user_id',auth.user.id).eq('role_id',helperRole.id).eq('status','active');
    }else if(auth.user.role!=='super_admin'){
      const {error:registerError}=await this.supabase.client.rpc('register_helper_admin',{p_user_id:auth.user.id});
      if(registerError){
        if(String(registerError.message??'').includes('12'))throw new ForbiddenException('Yordamchi administratorlar soni 12 taga yetgan.');
        throw new ForbiddenException(registerError.message||'Yordamchi administrator sifatida ro‘yxatdan o‘tib bo‘lmadi.');
      }
    }
    const role=await this.getPrimaryRole(auth.user.id);
    if(role==='student')throw new ForbiddenException('Administrator vakolati berilmadi.');
    const permissions=role==='super_admin'?['all']:await this.getAdminPermissions(auth.user.id);
    return this.createAdminSession(auth.user.id,role,permissions);
  }

  private signAdminAccessToken(userId:string,sessionId:string) {
    const expiresIn=15*60;
    const payload=Buffer.from(JSON.stringify({sub:userId,sid:sessionId,exp:Math.floor(Date.now()/1000)+expiresIn})).toString('base64url');
    const signature=createHmac('sha256',this.getAdminSessionSecret()).update(payload).digest('base64url');
    return {token:'adm.'+payload+'.'+signature,expiresIn};
  }

  private async createAdminSession(userId:string,role:string,permissions:string[]) {
    const sessionId=randomUUID();
    const refreshToken=randomBytes(48).toString('base64url');
    const refreshTokenHash=createHmac('sha256',this.getAdminSessionSecret()).update(refreshToken).digest('hex');
    const expiresAt=new Date(Date.now()+30*24*60*60*1000).toISOString();
    const {error}=await this.supabase.client.from('admin_sessions').insert({id:sessionId,user_id:userId,refresh_token_hash:refreshTokenHash,expires_at:expiresAt});
    if(error)throw new Error('Administrator sessiyasini saqlash amalga oshmadi.');
    return {success:true,...this.signAdminAccessToken(userId,sessionId),refreshToken,userId,role,permissions};
  }

  async refreshAdminSession(refreshToken:string) {
    if(typeof refreshToken!=='string'||refreshToken.length<40||refreshToken.length>200)throw new UnauthorizedException('Sessiyani tiklash ma’lumotlari noto‘g‘ri.');
    const hash=createHmac('sha256',this.getAdminSessionSecret()).update(refreshToken).digest('hex');
    const {data:session,error}=await this.supabase.client.from('admin_sessions').select('id,user_id,expires_at,revoked_at').eq('refresh_token_hash',hash).maybeSingle();
    if(error||!session||session.revoked_at||new Date(session.expires_at).getTime()<=Date.now())throw new UnauthorizedException('Administrator sessiyasi tugagan. Qayta kiring.');
    const role=await this.getPrimaryRole(session.user_id);
    if(role==='student')throw new UnauthorizedException('Administrator vakolati bekor qilingan.');
    const permissions=role==='super_admin'?['all']:await this.getAdminPermissions(session.user_id);
    const nextRefreshToken=randomBytes(48).toString('base64url');
    const nextHash=createHmac('sha256',this.getAdminSessionSecret()).update(nextRefreshToken).digest('hex');
    const expiresAt=new Date(Date.now()+30*24*60*60*1000).toISOString();
    const {data:rotated,error:rotateError}=await this.supabase.client.from('admin_sessions').update({refresh_token_hash:nextHash,expires_at:expiresAt,last_used_at:new Date().toISOString()}).eq('id',session.id).eq('refresh_token_hash',hash).is('revoked_at',null).select('id').maybeSingle();
    if(rotateError||!rotated)throw new UnauthorizedException('Sessiyani yangilash amalga oshmadi. Qayta kiring.');
    return {success:true,...this.signAdminAccessToken(session.user_id,session.id),refreshToken:nextRefreshToken,userId:session.user_id,role,permissions};
  }

  async logoutAdminSession(refreshToken:string) {
    if(typeof refreshToken==='string'&&refreshToken.length>=40&&refreshToken.length<=200){
      const hash=createHmac('sha256',this.getAdminSessionSecret()).update(refreshToken).digest('hex');
      await this.supabase.client.from('admin_sessions').update({revoked_at:new Date().toISOString()}).eq('refresh_token_hash',hash).is('revoked_at',null);
    }
    return {success:true};
  }

  async verifyAdminSession(token:string) {
    const sessionSecret=this.getAdminSessionSecret();
    const parts=typeof token==='string'?token.split('.'):[];
    if(parts.length!==3||parts[0]!=='adm') throw new UnauthorizedException('Administrator sessiyasi noto‘g‘ri.');
    const expected=createHmac('sha256',sessionSecret).update(parts[1]).digest();
    const supplied=Buffer.from(parts[2],'base64url');
    if(supplied.length!==expected.length||!timingSafeEqual(supplied,expected)) throw new UnauthorizedException('Administrator sessiyasi tasdiqlanmadi.');
    let payload:{sub?:string;sid?:string;exp?:number};
    try { payload=JSON.parse(Buffer.from(parts[1],'base64url').toString('utf8')) as {sub?:string;sid?:string;exp?:number}; }
    catch { throw new UnauthorizedException('Administrator sessiyasi noto‘g‘ri formatda.'); }
    if(typeof payload.sub!=='string'||!payload.sub||typeof payload.sid!=='string'||!payload.sid||typeof payload.exp!=='number'||payload.exp<Math.floor(Date.now()/1000))
      throw new UnauthorizedException('Administrator sessiyasi muddati tugagan. Qayta kiring.');
    const {data:session,error:sessionError}=await this.supabase.client.from('admin_sessions').select('id,user_id,expires_at,revoked_at').eq('id',payload.sid).eq('user_id',payload.sub).maybeSingle();
    if(sessionError||!session||session.revoked_at||new Date(session.expires_at).getTime()<=Date.now())throw new UnauthorizedException('Administrator sessiyasi bekor qilingan yoki muddati tugagan.');
    const {data:user,error}=await this.supabase.client.from('app_users').select('id').eq('id',payload.sub).maybeSingle();
    if(error||!user) throw new UnauthorizedException('Administrator foydalanuvchisi topilmadi.');
    const role=await this.getPrimaryRole(user.id);
    if(role==='student') throw new UnauthorizedException('Administrator vakolati bekor qilingan. Qayta kiring.');
    const permissions=role==='super_admin'?['all']:await this.getAdminPermissions(user.id);
    return {id:user.id,role,permissions};
  }

  private verify(initData:string):TgUser & {authDate:number} {
    const token=process.env.TELEGRAM_BOT_TOKEN;
    if(!token) throw new Error('TELEGRAM_BOT_TOKEN backend muhitida sozlanmagan.');
    if(!initData||initData.length>8192) throw new BadRequestException('Telegram ma’lumotlari topilmadi.');
    const params=new URLSearchParams(initData);
    const hash=params.get('hash');
    const authDate=Number(params.get('auth_date'));
    const raw=params.get('user');
    if(!hash||!authDate||!raw) throw new UnauthorizedException('Telegram sessiyasi noto‘g‘ri.');
    const age=Math.floor(Date.now()/1000)-authDate;
    if(age < -60||age>86400) throw new UnauthorizedException('Telegram sessiyasi eskirgan.');
    params.delete('hash');
    const check=[...params.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>k+'='+v).join('\n');
    const secret=createHmac('sha256','WebAppData').update(token).digest();
    const expected=createHmac('sha256',secret).update(check).digest();
    const supplied=Buffer.from(hash,'hex');
    if(supplied.length!==expected.length||!timingSafeEqual(supplied,expected)) throw new UnauthorizedException('Telegram imzosi tasdiqlanmadi.');
    let user:TgUser;
    try { user=JSON.parse(raw) as TgUser; } catch { throw new UnauthorizedException('Telegram foydalanuvchi ma’lumoti noto‘g‘ri.'); }
    if(!Number.isSafeInteger(user.id)||user.id<=0) throw new UnauthorizedException('Telegram ID noto‘g‘ri.');
    return {...user,authDate};
  }

  private async assertStudentSession(tg:TgUser & {authDate:number}) {
    const {data:user,error}=await this.supabase.client.from('app_users').select('id,auth_revoked_before').eq('telegram_id',tg.id).maybeSingle();
    if(error)throw new Error('O‘quvchi sessiyasini tekshirish amalga oshmadi.');
    if(!user)return;
    if((await this.getPrimaryRole(user.id))!=='student')return;
    if(user.auth_revoked_before && tg.authDate*1000<=new Date(user.auth_revoked_before).getTime())
      throw new UnauthorizedException('Administrator sessiyangizni tugatdi. Telegram Mini App’ni qayta ochib kiring.');
  }

  private async getPrimaryRole(userId:string):Promise<string> {
    const {data:accounts,error}=await this.supabase.client.from('admin_accounts')
      .select('admin_roles!inner(code)')
      .eq('user_id',userId).eq('status','active').eq('admin_roles.is_active',true);
    if(error) throw new Error('Administrator ruxsatlarini tekshirish amalga oshmadi.');
    const roleCodes=(accounts??[]).map((account:any)=>account.admin_roles?.code).filter(Boolean);
    const priority=['super_admin','helper_admin'];
    return priority.find(code=>roleCodes.includes(code))??'student';
  }

  private async getAdminPermissions(userId:string):Promise<string[]> {
    const {data,error}=await this.supabase.client.from('admin_accounts')
      .select('permissions,admin_roles!inner(code)')
      .eq('user_id',userId).eq('status','active').eq('admin_roles.is_active',true)
      .order('created_at',{ascending:false}).limit(1).maybeSingle();
    if(error)throw new Error('Administrator bo‘lim ruxsatlarini tekshirish amalga oshmadi.');
    return Array.isArray(data?.permissions)?data.permissions.filter((value:any)=>typeof value==='string'):[];
  }

  async authenticate(initData:string) {
    const tg=this.verify(initData); await this.assertStudentSession(tg);
    // Atomic upsert prevents duplicate Telegram users when two webhook requests
    // arrive for the same first-time user at nearly the same moment.
    const {data,error}=await this.supabase.client.from('app_users')
      .upsert({
        telegram_id:tg.id,
        telegram_username:tg.username??null,
        last_seen_at:new Date().toISOString(),
      },{onConflict:'telegram_id'})
      .select('id,first_name,last_name,nickname,class_id,registration_status,registration_rejection_reason')
      .single();
    if(error||!data) throw new Error('Foydalanuvchi sessiyasini yaratish yoki yangilash amalga oshmadi.');
    const activity={telegram_id:tg.id,first_name:data.first_name??null,last_name:data.last_name??null,username:tg.username??null,last_seen_at:new Date().toISOString(),last_update_type:'mini_app'};
    void this.supabase.client.from('telegram_bot_activity').upsert(activity,{onConflict:'telegram_id'}).then(({error:activityError})=>{if(activityError)console.error('Mini App activity tracking failed:',activityError.message);});
    const initialAdminId=process.env.INITIAL_SUPER_ADMIN_TELEGRAM_ID;
    if(initialAdminId && /^\d+$/.test(initialAdminId) && Number(initialAdminId)===tg.id) {
      const {data:superRole,error:roleError}=await this.supabase.client.from('admin_roles')
        .select('id').eq('code','super_admin').eq('is_active',true).maybeSingle();
      if(roleError||!superRole?.id) throw new Error('Boshlang‘ich super admin roli topilmadi.');
      const {error:grantError}=await this.supabase.client.from('admin_accounts').upsert({
        user_id:data.id,role_id:superRole.id,status:'active',approved_at:new Date().toISOString(),
      },{onConflict:'user_id,role_id',ignoreDuplicates:true});
      if(grantError) throw new Error('Super admin ruxsatini berish amalga oshmadi.');
    }
    const role=await this.getPrimaryRole(data.id);
    const permissions=role==='super_admin'?['all']:role==='helper_admin'?await this.getAdminPermissions(data.id):[];
    return {authenticated:true,user:{id:data.id,firstName:data.first_name,lastName:data.last_name,nickname:data.nickname,classId:data.class_id,registrationStatus:data.registration_status,registrationRejectionReason:data.registration_rejection_reason??null,profileComplete:data.registration_status==='profile_completed',role,permissions}};
  }

  async listClasses() {
    const {data,error}=await this.supabase.client.from('classes').select('id,name,grade,section')
      .eq('is_active',true).order('sort_order');
    if(error) {
      console.error('Supabase classes query failed:', {
        code: error.code,
        message: error.message,
        details: error.details,
        hint: error.hint,
      });
      throw new Error('Sinflarni yuklash amalga oshmadi.');
    }
    return data??[];
  }

  async completeProfile(initData:string,input:{firstName?:string;lastName?:string;nickname?:string;classId?:string}) {
    const tg=this.verify(initData); await this.assertStudentSession(tg);
    await this.requirePlatformFeature('registration_enabled','Yangi o‘quvchilarni ro‘yxatdan o‘tkazish vaqtincha yopilgan. Administrator bilan bog‘laning.');
    const firstName=input.firstName?.trim();
    const lastName=input.lastName?.trim();
    const nickname=input.nickname?.trim().toLowerCase();
    const classId=input.classId;
    if(!firstName||!lastName||!nickname||!classId) throw new BadRequestException('Barcha majburiy maydonlarni to‘ldiring.');
    if(firstName.length>60||lastName.length>60||nickname.length<3||nickname.length>20||!/^[a-z0-9_]+$/.test(nickname))
      throw new BadRequestException('Ism, familiya yoki nickname formati noto‘g‘ri.');
    const {data:tgUser,error:findError}=await this.supabase.client.from('app_users')
      .select('id,profile_completed_at,registration_status').eq('telegram_id',tg.id).single();
    if(findError||!tgUser) throw new UnauthorizedException('Avval Telegram orqali tizimga kiring.');
    if(tgUser.profile_completed_at||tgUser.registration_status==='profile_completed') throw new ConflictException('Profil avval tasdiqlangan. O‘zgartirish uchun administratorga murojaat qiling.');
    if(tgUser.registration_status==='restricted'||tgUser.registration_status==='blocked') throw new ForbiddenException('Hisobingizda ro‘yxatdan o‘tish cheklangan. Administrator bilan bog‘laning.');
    const {data:schoolClass}=await this.supabase.client.from('classes').select('id')
      .eq('id',classId).eq('is_active',true).maybeSingle();
    if(!schoolClass) throw new NotFoundException('Tanlangan sinf topilmadi yoki faol emas.');
    const completedAt=new Date().toISOString();
    const {data,error}=await this.supabase.client.from('app_users').update({
      first_name:firstName,last_name:lastName,nickname,class_id:classId,
      registration_status:'profile_completed',registration_rejection_reason:null,profile_completed_at:completedAt
    }).eq('id',tgUser.id).select('id,first_name,last_name,nickname,class_id,registration_status').single();
    if(error?.code==='23505') throw new ConflictException('Bu nickname band. Boshqasini tanlang.');
    if(error||!data) throw new Error('Profilni saqlash amalga oshmadi.');
    void this.supabase.client.from('admin_accounts').select('user_id').eq('status','active').then(({data:admins,error:adminsError})=>{
      if(adminsError){console.error('New student admin notification lookup failed:',adminsError.message);return;}
      const recipients=[...new Set((admins??[]).map((item:any)=>item.user_id).filter(Boolean))];
      if(!recipients.length)return;
      void this.supabase.client.from('notifications').insert(recipients.map(userId=>({
        user_id:userId,type:'new_student_registration',title:'Yangi o‘quvchi ro‘yxatdan o‘tdi',
        body:firstName+' '+lastName+' (@'+nickname+') platformaga qo‘shildi.',
        payload:{studentId:data.id,nickname,classId}
      }))).then(({error:notificationError})=>{
        if(notificationError)console.error('New student admin notification failed:',notificationError.message);
      });
    });
    const role=await this.getPrimaryRole(data.id);
    return {success:true,user:{id:data.id,firstName:data.first_name,lastName:data.last_name,nickname:data.nickname,classId:data.class_id,registrationStatus:data.registration_status,profileComplete:true,role}};
  }

  async adminAccessStatus(initData:string) {
    const tg=this.verify(initData); await this.assertStudentSession(tg);
    const {data:user,error}=await this.supabase.client.from('app_users')
      .select('id,registration_status').eq('telegram_id',tg.id).maybeSingle();
    if(error||!user) throw new UnauthorizedException('Avval Telegram orqali tizimga kiring.');
    if(user.registration_status==='blocked'||user.registration_status==='restricted')
      return {status:'restricted',message:'Hisobingizda administrator ruxsatini so‘rash cheklangan.'};
    const role=await this.getPrimaryRole(user.id);
    if(role!=='student') return {status:'approved',role};
    const {data:account,error:accountError}=await this.supabase.client.from('admin_accounts')
      .select('status').eq('user_id',user.id).order('updated_at',{ascending:false}).limit(1).maybeSingle();
    if(accountError) throw new Error('Administrator hisob holatini tekshirish amalga oshmadi.');
    if(account?.status==='revoked') return {status:'revoked',message:'Administrator vakolatingiz bekor qilingan. Maktab bosh administratori bilan bog‘laning.'};
    const {data:request,error:requestError}=await this.supabase.client.from('admin_access_requests')
      .select('id,status,message,created_at').eq('user_id',user.id)
      .order('created_at',{ascending:false}).limit(1).maybeSingle();
    if(requestError) throw new Error('Administrator so‘rovi holatini tekshirish amalga oshmadi.');
    return {status:request?.status??'none',requestId:request?.id??null,message:request?.message??null};
  }

  async requestAdminAccess(initData:string) {
    const tg=this.verify(initData); await this.assertStudentSession(tg);
    const {data:user,error}=await this.supabase.client.from('app_users')
      .select('id,registration_status').eq('telegram_id',tg.id).maybeSingle();
    if(error||!user) throw new UnauthorizedException('Avval Telegram orqali tizimga kiring.');
    if(user.registration_status==='blocked'||user.registration_status==='restricted')
      throw new ForbiddenException('Hisobingiz administrator ruxsatini so‘rash uchun cheklangan.');
    const role=await this.getPrimaryRole(user.id);
    if(role!=='student') throw new ConflictException('Hisobingizda administrator ruxsati allaqachon mavjud.');
    const {data:revokedAccount}=await this.supabase.client.from('admin_accounts').select('status').eq('user_id',user.id).eq('status','revoked').limit(1).maybeSingle();
    if(revokedAccount) throw new ForbiddenException('Administrator vakolatingiz bekor qilingan. Bosh administrator bilan bog‘laning.');
    const {data:pending,error:pendingError}=await this.supabase.client.from('admin_access_requests')
      .select('id,status').eq('user_id',user.id).eq('status','pending').limit(1).maybeSingle();
    if(pendingError) throw new Error('Mavjud administrator so‘rovini tekshirish amalga oshmadi.');
    if(pending) return {success:true,status:'pending',requestId:pending.id};
    const {data:request,error:insertError}=await this.supabase.client.from('admin_access_requests')
      .insert({user_id:user.id,message:'Administrator ruxsati so‘raldi.',status:'pending'})
      .select('id,status').single();
    if(insertError?.code==='23505') {
      const {data:existing}=await this.supabase.client.from('admin_access_requests')
        .select('id').eq('user_id',user.id).eq('status','pending').maybeSingle();
      if(existing) return {success:true,status:'pending',requestId:existing.id};
    }
    if(insertError||!request) throw new Error('Administrator ruxsati so‘rovini yuborib bo‘lmadi.');
    return {success:true,status:'pending',requestId:request.id};
  }



  async listPublishedBooks(initData:string) {
    const auth=await this.authenticate(initData);
    if(auth.user.role==='student'&&!auth.user.profileComplete) throw new ForbiddenException('Avval o‘quvchi arizangiz tasdiqlanishi kerak.');
    const [booksResult,progressResult]=await Promise.all([
      this.supabase.client.from('books')
        .select('id,title,author,description,cover_path,pdf_path,reading_reward_stars,published_at,subjects(name)')
        .eq('status','published').order('published_at',{ascending:false}).limit(100),
      auth.user.role==='student'
        ?this.supabase.client.from('book_progress').select('book_id,status,started_at,completed_at').eq('user_id',auth.user.id)
        :Promise.resolve({data:[],error:null}),
    ]);
    if(booksResult.error) throw new Error('Kutubxonani yuklash amalga oshmadi.');
    if(progressResult.error)throw new Error('Kitob mutolaa holatini yuklash amalga oshmadi.');
    const books=booksResult.data??[];
    const progressMap=new Map((progressResult.data??[]).map((item:any)=>[item.book_id,item]));
    const privatePdfPaths=[...new Set(books
      .map(book=>book.pdf_path)
      .filter((path):path is string=>Boolean(path)&&!/^https:\/\/raw\.githubusercontent\.com\/botirov-15\/Paxtaobod-IM\/[A-Za-z0-9._/-]+\.pdf$/.test(path)))];
    const signedResult=privatePdfPaths.length
      ?await this.supabase.client.storage.from('school-books').createSignedUrls(privatePdfPaths,3600)
      :{data:[],error:null};
    if(signedResult.error)throw new Error('Kitob PDF havolalarini tayyorlash amalga oshmadi.');
    const signedUrlMap=new Map((signedResult.data??[]).map((item:any)=>[item.path,item.signedUrl??null]));
    return books.map(book=>{
      const externalPdf=/^https:\/\/raw\.githubusercontent\.com\/botirov-15\/Paxtaobod-IM\/[A-Za-z0-9._/-]+\.pdf$/.test(book.pdf_path??'');
      const signedUrl=externalPdf?book.pdf_path:signedUrlMap.get(book.pdf_path??'')??null;
      const progress:any=progressMap.get(book.id);
      return {id:book.id,title:book.title,author:book.author,description:book.description,
        coverPath:book.cover_path,
        coverUrl:book.cover_path?this.supabase.client.storage.from('book-covers').getPublicUrl(book.cover_path).data.publicUrl:null,
        subject:book.subjects,pdfUrl:signedUrl,
        readingRewardStars:Number((book as any).reading_reward_stars??5),readingStatus:progress?.status??null,readingStartedAt:progress?.started_at??null};
    });
  }
  async startBookReading(initData:string,bookId:string){
    const user=await this.requireStudent(initData);if(!bookId)throw new BadRequestException('Kitob tanlanmagan.');
    const {data:book,error:bookError}=await this.supabase.client.from('books').select('id,pdf_path,status').eq('id',bookId).eq('status','published').maybeSingle();
    if(bookError||!book)throw new NotFoundException('E’lon qilingan kitob topilmadi.');
    const {data:existing,error:progressError}=await this.supabase.client.from('book_progress').select('status,started_at').eq('user_id',user.id).eq('book_id',bookId).maybeSingle();
    if(progressError)throw new Error('Mutolaa holatini tekshirish amalga oshmadi.');
    if(!existing){const {error}=await this.supabase.client.from('book_progress').insert({user_id:user.id,book_id:bookId,current_page:1,status:'reading'});if(error)throw new Error('Kitob mutolaasini boshlash amalga oshmadi.');}
    const externalPdf=/^https:\/\/raw\.githubusercontent\.com\/botirov-15\/Paxtaobod-IM\/[A-Za-z0-9._/-]+\.pdf$/.test(book.pdf_path);
    const signed=externalPdf?{data:{signedUrl:book.pdf_path},error:null}:await this.supabase.client.storage.from('school-books').createSignedUrl(book.pdf_path,3600);
    if(signed.error||!signed.data?.signedUrl)throw new Error('PDF havolasini yaratish amalga oshmadi.');
    return {bookId,pdfUrl:signed.data.signedUrl,startedAt:existing?.started_at??new Date().toISOString(),alreadyCompleted:existing?.status==='completed'};
  }

  async completeBookReading(initData:string,bookId:string){
    const user=await this.requireStudent(initData);if(!bookId)throw new BadRequestException('Kitob tanlanmagan.');
    const {data,error}=await this.supabase.client.rpc('complete_book_reading',{p_user_id:user.id,p_book_id:bookId});
    if(error)throw new BadRequestException(error.message||'Kitob mutolaasini yakunlash amalga oshmadi.');
    return {success:true,stars:Number(data??0),bookId};
  }

  async listPublishedTests(initData:string) {
    const auth=await this.authenticate(initData);
    if(auth.user.role!=='student'||!auth.user.profileComplete)
      throw new ForbiddenException('Tasdiqlangan o‘quvchi hisobi talab qilinadi.');
    if(!auth.user.classId)
      throw new ForbiddenException('Profilingizga sinf biriktirilmagan. Administrator bilan bog‘laning.');

    const now=new Date().toISOString();
    const {data:tests,error}=await this.supabase.client.from('tests')
      .select('id,title,description,difficulty,duration_seconds,reward_stars,subject_id,class_id,available_from,available_until,allow_retry,show_answers_after_finish,subjects(name)')
      .eq('status','published')
      .eq('class_id',auth.user.classId)
      .or('available_from.is.null,available_from.lte.'+now)
      .or('available_until.is.null,available_until.gte.'+now)
      .order('created_at',{ascending:false})
      .limit(50);
    if(error) {
      console.error('Published tests query failed:',{code:error.code,message:error.message});
      throw new Error('Faol testlarni yuklash amalga oshmadi.');
    }
    if(!tests?.length)return [];

    const ids=tests.map(test=>test.id);
    const [{data:questionRows,error:questionError},{data:studentClass,error:classError}]=await Promise.all([
      this.supabase.client.from('test_questions').select('test_id').in('test_id',ids),
      this.supabase.client.from('classes').select('name').eq('id',auth.user.classId).maybeSingle(),
    ]);
    if(questionError) {
      console.error('Published test question counts failed:',{code:questionError.code,message:questionError.message});
      throw new Error('Test savollari sonini aniqlash amalga oshmadi.');
    }
    if(classError) {
      console.error('Student test class lookup failed:',{code:classError.code,message:classError.message});
      throw new Error('O‘quvchi sinfi ma’lumotini aniqlash amalga oshmadi.');
    }
    const counts=new Map<string,number>();
    for(const row of questionRows??[])counts.set(row.test_id,(counts.get(row.test_id)??0)+1);
    return tests
      .map(test=>({...test,question_count:counts.get(test.id)??0,class_name:studentClass?.name??null}))
      .filter(test=>test.question_count>0);
  }
  async startTest(initData:string,testId:string) {
    const auth=await this.authenticate(initData);
    if(auth.user.role!=='student'||!auth.user.profileComplete) throw new ForbiddenException('Tasdiqlangan o‘quvchi hisobi talab qilinadi.');
    if(!testId) throw new BadRequestException('Test tanlanmagan.');
    const {data:test,error:testError}=await this.supabase.client.from('tests')
      .select('id,class_id,allow_retry,available_from,available_until,status,duration_seconds')
      .eq('id',testId).eq('status','published').maybeSingle();
    if(testError||!test) throw new NotFoundException('Faol test topilmadi.');
    if(!auth.user.classId||test.class_id!==auth.user.classId) throw new ForbiddenException('Bu test sizning sinfingiz uchun emas.');
    const now=Date.now();
    if(test.available_from&&new Date(test.available_from).getTime()>now) throw new ForbiddenException('Test hali boshlanmagan.');
    if(test.available_until&&new Date(test.available_until).getTime()<now) throw new ForbiddenException('Test muddati tugagan.');
    const {data:existing,error:existingError}=await this.supabase.client.from('test_attempts')
      .select('id,attempt_number,status,started_at').eq('test_id',testId).eq('user_id',auth.user.id)
      .order('attempt_number',{ascending:false}).limit(1).maybeSingle();
    if(existingError) throw new Error('Test urinishlarini tekshirish amalga oshmadi.');
    if(existing?.status==='in_progress') {
      const {data:questions,error:questionsError}=await this.supabase.client.from('test_questions')
        .select('id,question_text,image_path,options,explanation,sort_order')
        .eq('test_id',testId).order('sort_order',{ascending:true});
      if(questionsError||!questions?.length)
        throw new Error('Davom etayotgan test savollarini yuklash amalga oshmadi.');
      return {attemptId:existing.id,attemptNumber:existing.attempt_number,startedAt:existing.started_at,serverNow:new Date().toISOString(),durationSeconds:test.duration_seconds,questions};
    }
    if(existing&&!test.allow_retry) throw new ConflictException('Bu testni avval topshirgansiz. Qayta ishlashga ruxsat berilmagan.');
    const attemptNumber=(existing?.attempt_number??0)+1;
    const {data:attempt,error:insertError}=await this.supabase.client.from('test_attempts')
      .insert({test_id:testId,user_id:auth.user.id,attempt_number:attemptNumber,status:'in_progress'})
      .select('id,attempt_number,started_at').single();
    if(insertError||!attempt) throw new Error('Test urinishini boshlash amalga oshmadi.');
    const {data:questions,error:questionsError}=await this.supabase.client.from('test_questions')
      .select('id,question_text,image_path,options,explanation,sort_order')
      .eq('test_id',testId).order('sort_order',{ascending:true});
    if(questionsError||!questions?.length) {
      await this.supabase.client.from('test_attempts').update({status:'abandoned',finished_at:new Date().toISOString()}).eq('id',attempt.id);
      throw new Error('Test savollarini yuklash amalga oshmadi yoki testda savol yo‘q.');
    }
    return {attemptId:attempt.id,attemptNumber:attempt.attempt_number,startedAt:attempt.started_at,serverNow:new Date().toISOString(),durationSeconds:test.duration_seconds,questions};
  }

async submitTest(initData:string,attemptId:string,answers:unknown) {
    const auth=await this.authenticate(initData);
    if(auth.user.role!=='student'||!auth.user.profileComplete) throw new ForbiddenException('Tasdiqlangan o‘quvchi hisobi talab qilinadi.');
    if(!attemptId||!Array.isArray(answers)) throw new BadRequestException('Test javoblari noto‘g‘ri formatda.');
    if(answers.length>200) throw new BadRequestException('Javoblar soni ruxsat etilgan chegaradan oshdi.');
    const clean=answers.map((item:any)=>{
      const questionId=typeof item?.questionId==='string'?item.questionId:'';
      const selectedOptionIndex=Number(item?.selectedOptionIndex);
      if(!questionId||!Number.isInteger(selectedOptionIndex)||selectedOptionIndex<0||selectedOptionIndex>20)
        throw new BadRequestException('Test javoblaridan biri noto‘g‘ri.');
      return {questionId,selectedOptionIndex};
    });
    const {data,error}=await this.supabase.client.rpc('finish_test_attempt',{
      p_attempt_id:attemptId,p_user_id:auth.user.id,p_answers:clean
    });
    if(error) throw new BadRequestException(error.message||'Test natijasini hisoblash amalga oshmadi.');
    if(data?.expired) return data;
    return data;
  }


  async listGames(initData:string) {
    const auth=await this.authenticate(initData);
    if(auth.user.role!=='student'||!auth.user.profileComplete) throw new ForbiddenException('Tasdiqlangan o‘quvchi hisobi talab qilinadi.');
    const {data,error}=await this.supabase.client.from('games').select('id,code,title,description,icon_path,reward_config').eq('is_enabled',true).order('title',{ascending:true});
    if(error) throw new Error('O‘yinlar ro‘yxatini yuklash amalga oshmadi.');
    return (data??[]).map(game=>{const base=Math.max(0,Math.min(20,Number((game.reward_config as any)?.base_stars??10)));return{id:game.id,code:game.code,title:game.title,description:game.description,iconPath:game.icon_path,rewardStars:Math.round(base*1.5),difficultyRewards:{easy:Math.round(base*.5),medium:base,hard:Math.round(base*1.5)}};});
  }
  async startGame(initData:string,gameId:string,difficulty='medium') {
    const auth=await this.authenticate(initData);
    if(auth.user.role!=='student'||!auth.user.profileComplete) throw new ForbiddenException('Tasdiqlangan o‘quvchi hisobi talab qilinadi.');
    if(!gameId) throw new BadRequestException('O‘yin tanlanmagan.');
    const level=['easy','medium','hard'].includes(difficulty)?difficulty:'medium';
    const {data:game,error}=await this.supabase.client.from('games').select('id,code,title,config,reward_config').eq('id',gameId).eq('is_enabled',true).maybeSingle();
    if(error||!game) throw new NotFoundException('Faol o‘yin topilmadi.');
    const {data:existingSession,error:existingError}=await this.supabase.client.from('game_sessions')
      .select('id,result').eq('game_id',game.id).eq('created_by',auth.user.id).eq('status','active').maybeSingle();
    if(existingError) throw new Error('Davom etayotgan o‘yin sessiyasini tekshirish amalga oshmadi.');
    if(existingSession?.result?.challenge)
      return {sessionId:existingSession.id,game:{id:game.id,code:game.code,title:game.title},difficulty:existingSession.result.difficulty??'medium',rewardStars:Number(existingSession.result.rewardStars??10),challenge:existingSession.result.challenge};
    const config=game.config as Record<string,any>;
    const configuredBase=Math.max(0,Math.min(20,Number((game as any).reward_config?.base_stars??10)));
    const rewardStars=level==='hard'?Math.round(configuredBase*1.5):level==='easy'?Math.round(configuredBase*.5):configuredBase;
    const dayKey=new Date(Date.now()+5*60*60*1000).toISOString().slice(0,10);
    const seed=auth.user.id+':'+game.code+':'+dayKey+':'+level;
    const challenge:Record<string,any>={type:config.type,instructions:config.instructions??''};
    const answerKey:Record<string,any>={};
    if(game.code==='chess') {
      challenge.type='chess';
      challenge.instructions='Oq donalar sizniki. Paxtaobod AI bilan navbatma-navbat yuring. Donani tanlab, yurmoqchi bo‘lgan katakni bosing.';
      challenge.startFen=new Chess().fen();
      answerKey.mode='chess';
    } else if(config.type==='quiz'||config.type==='math') {
      const questions=Array.isArray(config.questions)?config.questions:[];
      if(questions.length<5) throw new BadRequestException('Bu o‘yin savollari hali tayyor emas.');
      const ordered=dailyShuffle(questions,seed);
      const count=level==='easy'?5:level==='hard'?questions.length:Math.min(6,questions.length);
      const selected=ordered.slice(0,count);
      challenge.questions=selected.map((q:any)=>({id:q.id,question:q.question,options:q.options}));
      answerKey.answers=Object.fromEntries(selected.map((q:any)=>[q.id,q.correctIndex]));
      answerKey.explanations=Object.fromEntries(selected.map((q:any)=>[q.id,q.explanation??'']));
    } else if(config.type==='sudoku') {
      if(!Array.isArray(config.puzzle)||!Array.isArray(config.solution)) throw new BadRequestException('Sudoku topshirig‘i sozlanmagan.');
      const transformed=transformSudoku(config.puzzle,config.solution,seed);challenge.puzzle=transformed.puzzle;answerKey.solution=transformed.solution;
      if(level==='easy')challenge.instructions=(config.instructions??'')+' Oson daraja: kunlik yangi doska, boshlang‘ich kataklar saqlanadi.';
      if(level==='hard')challenge.instructions=(config.instructions??'')+' Qiyin daraja: kunlik yangi doska va mustaqil yechim talab qilinadi.';
    } else if(config.type==='word_search') {
      if(!Array.isArray(config.grid)||!Array.isArray(config.words)) throw new BadRequestException('So‘z qidirish topshirig‘i sozlanmagan.');
      challenge.grid=transformWordGrid(config.grid,seed);
      const ordered=dailyShuffle(config.words,seed);
      const count=level==='easy'?5:level==='hard'?config.words.length:Math.min(7,config.words.length);
      challenge.words=ordered.slice(0,count);answerKey.words=challenge.words;
    } else if(config.type==='board_puzzle') {
      if(!Array.isArray(config.board)||!config.answer) throw new BadRequestException('Doskali topshiriq sozlanmagan.');
      challenge.board=config.board;
      challenge.prompt=level==='hard'?'Vaziyatni mustaqil tahlil qiling va eng to‘g‘ri katakni tanlang.':config.prompt??'To‘g‘ri katakni tanlang.';
      challenge.fromSquare=config.fromSquare??null;
      answerKey.answer=config.answer;
      answerKey.fromSquare=config.fromSquare??null;
    } else throw new BadRequestException('O‘yin turi qo‘llab-quvvatlanmaydi.');
    const startedAt=new Date().toISOString();
    const {data:session,error:sessionError}=await this.supabase.client.from('game_sessions').insert({game_id:game.id,created_by:auth.user.id,mode:'solo',status:'active',result:{challenge,answerKey,difficulty:level,dailyKey:dayKey,rewardStars},started_at:startedAt}).select('id').single();
    if(sessionError||!session) throw new Error('O‘yin sessiyasini boshlash amalga oshmadi.');
    const {error:playerError}=await this.supabase.client.from('game_session_players').insert({session_id:session.id,user_id:auth.user.id,player_role:'player',score:0});
    if(playerError){await this.supabase.client.from('game_sessions').delete().eq('id',session.id);throw new Error('O‘yin ishtirokchisini ro‘yxatga olish amalga oshmadi.');}
    return {sessionId:session.id,game:{id:game.id,code:game.code,title:game.title},difficulty:level,rewardStars,challenge};
  }
  async finishGame(initData:string,sessionId:string,submission:any) {
    const auth=await this.authenticate(initData);
    if(auth.user.role!=='student'||!auth.user.profileComplete) throw new ForbiddenException('Tasdiqlangan o‘quvchi hisobi talab qilinadi.');
    if(!sessionId||!submission||typeof submission!=='object'||Array.isArray(submission)) throw new BadRequestException('O‘yin javobi noto‘g‘ri formatda.');
    const {data:session,error:sessionError}=await this.supabase.client.from('game_sessions').select('id,game_id,status,result').eq('id',sessionId).eq('created_by',auth.user.id).maybeSingle();
    if(sessionError||!session) throw new NotFoundException('O‘yin sessiyasi topilmadi.');
    if(session.status==='completed'){
      const {data:existing}=await this.supabase.client.from('star_transactions').select('amount').eq('idempotency_key','game_session:'+sessionId).maybeSingle();
      return {sessionId,score:session.result?.score??0,correctCount:session.result?.correctCount??0,totalCount:session.result?.totalCount??0,rewardStars:existing?.amount??0,alreadyCompleted:true};
    }
    if(session.status!=='active') throw new ConflictException('O‘yin sessiyasi faol emas.');
    const stored=session.result as Record<string,any>,challenge=stored.challenge as Record<string,any>,key=stored.answerKey as Record<string,any>;
    const {data:game,error:gameError}=await this.supabase.client.from('games').select('code,reward_config').eq('id',session.game_id).maybeSingle();
    if(gameError||!game) throw new NotFoundException('O‘yin topilmadi.');
    let correct=0,total=1,scoreOverride:number|null=null;const review:Record<string,any>={};
    if(challenge.type==='chess') {
      const pgn=typeof submission.pgn==='string'?submission.pgn:'';
      if(!pgn||pgn.length>12000)throw new BadRequestException('Shaxmat partiyasi ma’lumoti noto‘g‘ri.');
      const replay=new Chess();
      try { replay.loadPgn(pgn); } catch { throw new BadRequestException('Shaxmat yurishlari qoidaga mos emas.'); }
      const headers=replay.getHeaders();
      if(headers.FEN||headers.SetUp)throw new BadRequestException('Faqat standart boshlang‘ich doskadan boshlangan partiya qabul qilinadi.');
      if(!replay.history({verbose:true}).length||replay.history({verbose:true})[0].color!=='w')throw new BadRequestException('Partiya oq donalar yurishi bilan boshlanishi kerak.');
      if(!replay.isGameOver())throw new BadRequestException('Partiya hali yakunlanmagan.');
      const won=replay.isCheckmate()&&replay.turn()==='b';
      const draw=replay.isDraw();
      scoreOverride=won?100:draw?50:0;
      correct=won?1:0;total=1;
      review.outcome=won?'win':draw?'draw':'loss';
      review.moves=replay.history();
    } else if(challenge.type==='quiz'||challenge.type==='math'){
      const questions=challenge.questions as {id:string;question:string;options:string[]}[],answers=Array.isArray(submission.answers)?submission.answers:[];
      if(answers.length>questions.length) throw new BadRequestException('Javoblar soni ortiqcha.');
      const selected=new Map<string,number>();
      for(const item of answers){if(typeof item?.questionId!=='string'||!Number.isInteger(item?.selectedOptionIndex)||selected.has(item.questionId))throw new BadRequestException('Javoblardan biri noto‘g‘ri.');selected.set(item.questionId,item.selectedOptionIndex);}
      total=questions.length;
      review.answers=questions.map(q=>{const choice=selected.get(q.id)??-1,right=Number(key.answers[q.id]),isCorrect=choice===right&&choice>=0&&choice<q.options.length;if(isCorrect)correct++;return {questionId:q.id,selectedOptionIndex:choice<0?null:choice,correctOptionIndex:right,isCorrect,explanation:key.explanations[q.id]??''};});
    } else if(challenge.type==='sudoku'){
      const grid=submission.grid;
      if(!Array.isArray(grid)||grid.length!==9||grid.some((row:any)=>!Array.isArray(row)||row.length!==9))throw new BadRequestException('Sudoku javobi 9×9 katakdan iborat bo‘lishi kerak.');
      const puzzle=challenge.puzzle as number[][],solution=key.solution as number[][];total=0;
      for(let r=0;r<9;r++)for(let col=0;col<9;col++)if(puzzle[r][col]===0){total++;const value=Number(grid[r][col]);if(Number.isInteger(value)&&value===solution[r][col])correct++;}
      review.solution=solution;review.correctCells=correct;
    } else if(challenge.type==='word_search'){
      const words=key.words as string[],found=Array.isArray(submission.foundPaths)?submission.foundPaths:[];
      if(found.length>words.length)throw new BadRequestException('Topilgan so‘zlar ro‘yxati noto‘g‘ri.');
      const grid=challenge.grid as string[][];
      if(!Array.isArray(grid)||!grid.length||grid.some(row=>!Array.isArray(row)||row.length!==grid[0].length))
        throw new BadRequestException('So‘z qidirish maydoni noto‘g‘ri sozlangan.');
      const validWords=words.map((word:string)=>String(word).trim().toUpperCase());
      const foundSet=new Set<string>();
      for(const item of found){
        const word=typeof item?.word==='string'?item.word.trim().toUpperCase():'';
        const path=Array.isArray(item?.path)?item.path:[];
        if(!validWords.includes(word)||foundSet.has(word)||path.length!==word.length)
          throw new BadRequestException('Topilgan so‘z yo‘li noto‘g‘ri.');
        const points=path.map((point:any)=>({r:Number(point?.r),c:Number(point?.c)}));
        if(points.some((point:any)=>!Number.isInteger(point.r)||!Number.isInteger(point.c)||point.r<0||point.r>=grid.length||point.c<0||point.c>=grid[point.r].length))
          throw new BadRequestException('So‘z yo‘lidagi katak noto‘g‘ri.');
        const dr=points.length>1?points[1].r-points[0].r:0,dc=points.length>1?points[1].c-points[0].c:0;
        if(points.length>1&&(Math.abs(dr)>1||Math.abs(dc)>1||(dr===0&&dc===0)))
          throw new BadRequestException('So‘z kataklari ketma-ket joylashmagan.');
        for(let i=1;i<points.length;i++)if(points[i].r!==points[0].r+dr*i||points[i].c!==points[0].c+dc*i)
          throw new BadRequestException('So‘z yo‘li to‘g‘ri chiziq bo‘lishi kerak.');
        const selected=points.map((point:any)=>String(grid[point.r][point.c]).toUpperCase()).join('');
        if(selected!==word&&selected.split('').reverse().join('')!==word)
          throw new BadRequestException('Tanlangan kataklar so‘zga mos kelmaydi.');
        foundSet.add(word);
      }
      correct=foundSet.size;total=validWords.length;review.words=validWords;review.foundWords=validWords.filter(word=>foundSet.has(word));
    } else if(challenge.type==='board_puzzle'){
      const chosen=typeof submission.selectedSquare==='string'?submission.selectedSquare.toLowerCase():'';
      const from=typeof submission.fromSquare==='string'?submission.fromSquare.toLowerCase():'';
      if(!/^[a-h][1-8]$/.test(chosen))throw new BadRequestException('Doskadagi katak noto‘g‘ri.');
      if(key.fromSquare&&!/^[a-h][1-8]$/.test(from))throw new BadRequestException('Avval yuruvchi donani tanlang.');
      correct=chosen===key.answer&&(!key.fromSquare||from===key.fromSquare)?1:0;total=1;review.correctSquare=key.answer;review.selectedSquare=chosen;review.fromSquare=key.fromSquare??null;review.selectedFromSquare=from||null;
    } else throw new BadRequestException('O‘yin natijasi turi noto‘g‘ri.');
    const difficulty=['easy','medium','hard'].includes(String(stored.difficulty))?String(stored.difficulty):'medium',score=scoreOverride??Math.round(correct/total*100),configuredBase=Math.max(0,Math.min(20,Number((game.reward_config as any)?.base_stars??10))),baseStars=Number(stored.rewardStars??(difficulty==='hard'?Math.round(configuredBase*1.5):difficulty==='easy'?Math.round(configuredBase*.5):configuredBase)),configuredMinimum=Math.max(0,Math.min(100,Number((game.reward_config as any)?.minimum_score??60))),minimumScore=difficulty==='hard'?Math.max(30,configuredMinimum-20):difficulty==='easy'?Math.min(100,configuredMinimum-10):configuredMinimum,reward=score>=minimumScore?Math.floor(baseStars*correct/total):0;
    const summary={score,correctCount:correct,totalCount:total,review};
    const {data:result,error}=await this.supabase.client.rpc('finish_game_session',{p_session_id:sessionId,p_user_id:auth.user.id,p_score:score,p_correct_count:correct,p_total_count:total,p_reward:reward,p_summary:summary});
    if(error)throw new BadRequestException(error.message||'O‘yin natijasini saqlash amalga oshmadi.');
    return {...result,review};
  }


  private async requireStudent(initData:string) {
    const auth=await this.authenticate(initData);
    if(auth.user.role!=='student'||!auth.user.profileComplete)
      throw new ForbiddenException('Tasdiqlangan o‘quvchi hisobi talab qilinadi.');
    return auth.user;
  }

  async studentRanking(initData:string,period:'weekly'|'overall'|'class'='weekly') {
    const user=await this.requireStudent(initData);
    if(!['weekly','overall','class'].includes(period))throw new BadRequestException('Reyting turi noto‘g‘ri.');
    const weekStart=new Date();
    weekStart.setHours(0,0,0,0);
    weekStart.setDate(weekStart.getDate()-((weekStart.getDay()+6)%7));
    const [rankingResult,usersResult,weeklyResult]=await Promise.all([
      this.supabase.client.rpc('get_student_rankings'),
      this.supabase.client.from('app_users').select('id,first_name,last_name,nickname,class_id').eq('registration_status','profile_completed').limit(5000),
      this.supabase.client.from('star_transactions').select('user_id,amount').gte('created_at',weekStart.toISOString()).limit(50000),
    ]);
    if(rankingResult.error||usersResult.error||weeklyResult.error)throw new Error('Maktab reytingini yuklash amalga oshmadi.');
    const rankRows=rankingResult.data??[];
    const rankMap=new Map(rankRows.map((row:any)=>[row.user_id,row]));
    const classIds=[...new Set((usersResult.data??[]).map((row:any)=>row.class_id).filter(Boolean))];
    const classResult=classIds.length?await this.supabase.client.from('classes').select('id,name').in('id',classIds):{data:[],error:null};
    if(classResult.error)throw new Error('Reyting uchun sinf ma’lumotlari yuklanmadi.');
    const classMap=new Map((classResult.data??[]).map((row:any)=>[row.id,row.name]));
    const weeklyTotals=new Map<string,number>();
    for(const row of weeklyResult.data??[])weeklyTotals.set(row.user_id,(weeklyTotals.get(row.user_id)??0)+Number(row.amount??0));
    let entries=(usersResult.data??[]).filter((row:any)=>rankMap.has(row.id)).map((row:any)=>{
      const rank:any=rankMap.get(row.id);
      return {userId:row.id,firstName:row.first_name,lastName:row.last_name,nickname:row.nickname,className:classMap.get(row.class_id)??null,classId:row.class_id,totalStars:Number(rank.total_stars??0),weeklyStars:weeklyTotals.get(row.id)??0,levelName:rank.level_name??'Boshlovchi',schoolRank:Number(rank.school_rank??0),completedTests:Number(rank.completed_tests??0),completedGames:Number(rank.completed_games??0),rank:Number(rank.school_rank??0)};
    });
    if(period==='class')entries=entries.filter((entry:any)=>entry.classId===user.classId);
    if(period==='weekly')entries.sort((a:any,b:any)=>b.weeklyStars-a.weeklyStars||b.totalStars-a.totalStars||String(a.nickname??'').localeCompare(String(b.nickname??'')));
    else entries.sort((a:any,b:any)=>b.totalStars-a.totalStars||String(a.nickname??'').localeCompare(String(b.nickname??'')));
    if(period!=='overall'){
      let previous:number|null=null,currentRank=0;
      entries=entries.map((entry:any,index:number)=>{
        const value=period==='weekly'?entry.weeklyStars:entry.totalStars;
        if(previous===null||value!==previous)currentRank=index+1;
        previous=value;
        return {...entry,rank:currentRank};
      });
    } else entries=entries.map((entry:any)=>({...entry,rank:entry.schoolRank}));
    const me=entries.find((entry:any)=>entry.userId===user.id)??null;
    return {period,className:classMap.get(user.classId)??null,weekStartsAt:weekStart.toISOString(),entries:entries.slice(0,100),me};
  }

  async updateStudentProfile(initData:string,input:any) {
    const user=await this.requireStudent(initData);
    const nickname=String(input?.nickname??'').trim().toLowerCase();
    const bio=String(input?.bio??'').trim().slice(0,160);
    const profileTheme=['emerald','gold','classic'].includes(input?.profileTheme)?input.profileTheme:'emerald';
    if(!/^[a-z0-9_]{3,24}$/.test(nickname))throw new BadRequestException('Taxallus 3–24 belgidan iborat bo‘lsin. Faqat lotin harflari, raqam va _ ishlatiladi.');
    const {data:existingNickname,error:nicknameError}=await this.supabase.client.from('app_users').select('id').ilike('nickname',nickname).neq('id',user.id).maybeSingle();
    if(nicknameError)throw new Error('Taxallusni tekshirish amalga oshmadi.');
    if(existingNickname)throw new ConflictException('Bu taxallus band. Boshqasini tanlang.');
    const selectedBadges=Array.isArray(input?.selectedBadges)?[...new Set(input.selectedBadges.map((x:any)=>String(x)).filter((x:string)=>/^[0-9a-f-]{36}$/i.test(x)))].slice(0,3):[];
    if(Array.isArray(input?.selectedBadges)&&selectedBadges.length!==input.selectedBadges.length)throw new BadRequestException('Tanlangan yutuqlar ro‘yxati noto‘g‘ri.');
    if(selectedBadges.length){
      const owned=await this.supabase.client.from('user_achievements').select('achievement_id').eq('user_id',user.id).in('achievement_id',selectedBadges);
      if(owned.error)throw new Error('Yutuqlarni tekshirish amalga oshmadi.');
      if((owned.data??[]).length!==selectedBadges.length)throw new BadRequestException('Faqat qo‘lga kiritilgan yutuqlarni profilga joylash mumkin.');
    }
    const {data:current,error:currentError}=await this.supabase.client.from('app_users').select('avatar_path').eq('id',user.id).single();
    if(currentError||!current)throw new Error('Profil ma’lumotlari topilmadi.');
    const update:any={nickname,bio,profile_theme:profileTheme,selected_badges: selectedBadges,updated_at:new Date().toISOString()};
    let newAvatarPath:string|null=null;
    if(input?.avatarBase64){
      const mime=String(input.avatarMimeType??'');
      const ext=mime==='image/jpeg'?'jpg':mime==='image/png'?'png':mime==='image/webp'?'webp':'';
      if(!ext)throw new BadRequestException('Profil rasmi JPEG, PNG yoki WebP bo‘lishi kerak.');
      const encoded=String(input.avatarBase64).replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/,'');
      if(!/^[A-Za-z0-9+/]+={0,2}$/.test(encoded))throw new BadRequestException('Rasm fayli noto‘g‘ri.');
      const buffer=Buffer.from(encoded,'base64');
      if(!buffer.length||buffer.length>2*1024*1024)throw new BadRequestException('Rasm hajmi 2 MB dan oshmasligi kerak.');
      newAvatarPath=user.id+'/'+Date.now()+'.'+ext;
      const upload=await this.supabase.client.storage.from('student-avatars').upload(newAvatarPath,buffer,{contentType:mime,upsert:true,cacheControl:'3600'});
      if(upload.error)throw new Error('Profil rasmini yuklash amalga oshmadi.');
      update.avatar_path=newAvatarPath;
    } else if(input?.removeAvatar===true) update.avatar_path=null;
    const {error:updateError}=await this.supabase.client.from('app_users').update(update).eq('id',user.id);
    if(updateError){
      if(newAvatarPath)await this.supabase.client.storage.from('student-avatars').remove([newAvatarPath]);
      throw new Error('Profil o‘zgarishlarini saqlash amalga oshmadi.');
    }
    if(current.avatar_path&&(newAvatarPath||input?.removeAvatar===true))await this.supabase.client.storage.from('student-avatars').remove([current.avatar_path]);
    return {success:true};
  }

  async studentProfile(initData:string) {
    const user=await this.requireStudent(initData);
    const userId=user.id;
    const [profileResult,starsResult,attemptsResult,gamesResult,levelsResult,rankingResult,followersResult,followingResult,friendsResult,bookProgressResult]=await Promise.all([
      this.supabase.client.from('app_users').select('id,first_name,last_name,nickname,class_id,avatar_path,bio,profile_theme,selected_badges,created_at').eq('id',userId).single(),
      this.supabase.client.from('star_transactions').select('id,amount,activity_type,reason,created_at').eq('user_id',userId).order('created_at',{ascending:false}).limit(10000),
      this.supabase.client.from('test_attempts').select('id,test_id,status,score,correct_count,total_questions,started_at,finished_at').eq('user_id',userId).order('started_at',{ascending:false}).limit(100),
      this.supabase.client.from('game_sessions').select('id,game_id,status,score,started_at,finished_at').eq('created_by',userId).order('started_at',{ascending:false}).limit(100),
      this.supabase.client.from('levels').select('name,required_stars,sort_order').eq('is_active',true).order('sort_order'),
      this.supabase.client.rpc('get_student_rankings'),
      this.supabase.client.from('user_follows').select('follower_id',{count:'exact',head:true}).eq('followed_id',userId),
      this.supabase.client.from('user_follows').select('followed_id',{count:'exact',head:true}).eq('follower_id',userId),
      this.supabase.client.from('friend_requests').select('id',{count:'exact',head:true}).eq('status','accepted').or('sender_id.eq.'+userId+',receiver_id.eq.'+userId),
      this.supabase.client.from('book_progress').select('id',{count:'exact',head:true}).eq('user_id',userId).eq('status','completed'),
    ]);
    if(profileResult.error||!profileResult.data||starsResult.error||attemptsResult.error||gamesResult.error||levelsResult.error||rankingResult.error||followersResult.error||followingResult.error||friendsResult.error||bookProgressResult.error)
      throw new Error('Profil statistikalarini yuklash amalga oshmadi.');
    const profile=profileResult.data;
    let avatarUrl:string|null=null;
    if(profile.avatar_path){const signedAvatar=await this.supabase.client.storage.from('student-avatars').createSignedUrl(profile.avatar_path,3600);avatarUrl=signedAvatar.data?.signedUrl??null;}
    const [achievementsResult,certificatesResult]=await Promise.all([
      this.supabase.client.from('user_achievements').select('achievement_id,awarded_at').eq('user_id',userId).order('awarded_at',{ascending:false}).limit(50),
      this.supabase.client.from('certificates').select('id,title,description,pdf_path,issued_at').eq('user_id',userId).is('revoked_at',null).order('issued_at',{ascending:false}).limit(50),
    ]);
    if(achievementsResult.error||certificatesResult.error) throw new Error('Yutuqlar va sertifikatlarni yuklash amalga oshmadi.');
    const achievementIds=(achievementsResult.data??[]).map((x:any)=>x.achievement_id);
    const achievements=achievementIds.length?await this.supabase.client.from('achievements').select('id,title,description,icon_path').in('id',achievementIds):{data:[],error:null};
    if(achievements.error) throw new Error('Yutuqlar ma’lumotlarini yuklash amalga oshmadi.');
    const achievementMap=new Map((achievements.data??[]).map((x:any)=>[x.id,x]));
    const [classResult,testTitlesResult,gameTitlesResult]=await Promise.all([
      profile.class_id?this.supabase.client.from('classes').select('name').eq('id',profile.class_id).maybeSingle():Promise.resolve({data:null,error:null}),
      attemptsResult.data?.length?this.supabase.client.from('tests').select('id,title').in('id',attemptsResult.data.map((x:any)=>x.test_id)):Promise.resolve({data:[],error:null}),
      gamesResult.data?.length?this.supabase.client.from('games').select('id,title').in('id',gamesResult.data.map((x:any)=>x.game_id)):Promise.resolve({data:[],error:null}),
    ]);
    if(classResult.error||testTitlesResult.error||gameTitlesResult.error) throw new Error('Profil bo‘limlari nomlarini yuklash amalga oshmadi.');
    const ranking=rankingResult.data??[];
    const myRanking=ranking.find((row:any)=>row.user_id===userId);
    const totalStars=Number(myRanking?.total_stars??0);
    const schoolRank=Number(myRanking?.school_rank??(ranking.length+1));
    const totalStudents=ranking.length;
    const levels=levelsResult.data??[];
    const currentLevel=[...levels].reverse().find((level:any)=>totalStars>=Number(level.required_stars))??levels[0]??{name:'Boshlovchi',required_stars:0};
    const nextLevel=levels.find((level:any)=>Number(level.required_stars)>totalStars)??null;
    const progressBase=Number(currentLevel.required_stars)||0;
    const progressTarget=nextLevel?Number(nextLevel.required_stars):Math.max(totalStars,progressBase+1);
    const levelProgress=nextLevel?Math.max(0,Math.min(100,Math.round((totalStars-progressBase)/(progressTarget-progressBase)*100))):100;
    const testNames=new Map((testTitlesResult.data??[]).map((x:any)=>[x.id,x.title]));
    const gameNames=new Map((gameTitlesResult.data??[]).map((x:any)=>[x.id,x.title]));
    const attempts=attemptsResult.data??[],games=gamesResult.data??[];
    return {
      profile:{id:profile.id,firstName:profile.first_name,lastName:profile.last_name,nickname:profile.nickname,className:classResult.data?.name??null,avatarPath:profile.avatar_path,avatarUrl,bio:profile.bio??'',profileTheme:profile.profile_theme??'emerald',selectedBadges:Array.isArray(profile.selected_badges)?profile.selected_badges:[],joinedAt:profile.created_at},
      totalStars,schoolRank,totalStudents,
      level:{name:currentLevel.name,requiredStars:Number(currentLevel.required_stars),nextName:nextLevel?.name??null,nextStars:nextLevel?Number(nextLevel.required_stars):null,progress:levelProgress,starsRemaining:nextLevel?Math.max(0,Number(nextLevel.required_stars)-totalStars):0},
      levelPath:levels.map((level:any)=>({name:level.name,requiredStars:Number(level.required_stars),unlocked:totalStars>=Number(level.required_stars)})),
      followers:followersResult.count??0,following:followingResult.count??0,friends:friendsResult.count??0,booksRead:bookProgressResult.count??0,
      tests:{completed:Number(myRanking?.completed_tests??0),inProgress:attempts.filter((x:any)=>x.status==='in_progress'&&!x.finished_at).map((x:any)=>({id:x.id,title:testNames.get(x.test_id)??'Test',startedAt:x.started_at,score:Number(x.score||0)})),recent:attempts.filter((x:any)=>Boolean(x.finished_at)).slice(0,5).map((x:any)=>({id:x.id,title:testNames.get(x.test_id)??'Test',score:Number(x.score??0),correctCount:Number(x.correct_count??0),totalQuestions:Number(x.total_questions??0),finishedAt:x.finished_at}))},
      games:{completed:Number(myRanking?.completed_games??0),inProgress:games.filter((x:any)=>x.status==='active'||x.status==='waiting').map((x:any)=>({id:x.id,title:gameNames.get(x.game_id)??'O‘yin',startedAt:x.started_at,score:Number(x.score||0)})),recent:games.filter((x:any)=>x.status==='completed'&&Boolean(x.finished_at)).slice(0,5).map((x:any)=>({id:x.id,title:gameNames.get(x.game_id)??'O‘yin',score:Number(x.score??0),finishedAt:x.finished_at}))},
      starHistory:(starsResult.data??[]).slice(0,30).map((x:any)=>({id:x.id,amount:Number(x.amount),activityType:x.activity_type,reason:x.reason,createdAt:x.created_at})),
      achievements:(achievementsResult.data??[]).map((x:any)=>({id:x.achievement_id,awardedAt:x.awarded_at,achievement:achievementMap.get(x.achievement_id)??null})),
      certificates:(certificatesResult.data??[]).map((x:any)=>({id:x.id,title:x.title,description:x.description,pdfPath:x.pdf_path,issuedAt:x.issued_at})),
    };
  }

  async socialOverview(initData:string) {
    const user=await this.requireStudent(initData),userId=user.id;
    const {data:requests,error:requestError}=await this.supabase.client.from('friend_requests')
      .select('id,sender_id,receiver_id,status,created_at').or('sender_id.eq.'+userId+',receiver_id.eq.'+userId)
      .in('status',['pending','accepted']).order('created_at',{ascending:false}).limit(300);
    if(requestError) throw new Error('Do‘stlar ro‘yxatini yuklash amalga oshmadi.');
    const relatedIds=[...new Set((requests??[]).flatMap((x:any)=>[x.sender_id,x.receiver_id]).filter((id:string)=>id!==userId))];
    const [usersResult,membersResult,blocksResult]=await Promise.all([
      relatedIds.length?this.supabase.client.from('app_users').select('id,first_name,last_name,nickname,class_id,last_seen_at').in('id',relatedIds):Promise.resolve({data:[],error:null}),
      this.supabase.client.from('chat_members').select('room_id,last_read_at').eq('user_id',userId),
      this.supabase.client.from('user_blocks').select('blocker_id,blocked_id').or('blocker_id.eq.'+userId+',blocked_id.eq.'+userId),
    ]);
    if(usersResult.error||membersResult.error||blocksResult.error) throw new Error('Ijtimoiy profil ma’lumotlarini yuklash amalga oshmadi.');
    const blockedIds=new Set((blocksResult.data??[]).flatMap((x:any)=>[x.blocker_id,x.blocked_id]));
    const users=usersResult.data??[];
    const classIds=[...new Set(users.map((x:any)=>x.class_id).filter(Boolean))];
    const classesResult=classIds.length?await this.supabase.client.from('classes').select('id,name').in('id',classIds):{data:[],error:null};
    if(classesResult.error) throw new Error('Sinflar ro‘yxatini yuklash amalga oshmadi.');
    const classMap=new Map((classesResult.data??[]).map((x:any)=>[x.id,x.name]));
    const userMap=new Map(users.map((x:any)=>[x.id,{id:x.id,firstName:x.first_name,lastName:x.last_name,nickname:x.nickname,className:classMap.get(x.class_id)??null,lastSeenAt:x.last_seen_at}]));
    const publicUser=(id:string)=>userMap.get(id)??{id,firstName:null,lastName:null,nickname:null,className:null,lastSeenAt:null};
    const friends=(requests??[]).filter((x:any)=>x.status==='accepted').map((x:any)=>publicUser(x.sender_id===userId?x.receiver_id:x.sender_id)).filter((x:any)=>!blockedIds.has(x.id));
    const incoming=(requests??[]).filter((x:any)=>x.status==='pending'&&x.receiver_id===userId&&!blockedIds.has(x.sender_id)).map((x:any)=>({...x,user:publicUser(x.sender_id)}));
    const outgoing=(requests??[]).filter((x:any)=>x.status==='pending'&&x.sender_id===userId&&!blockedIds.has(x.receiver_id)).map((x:any)=>({...x,user:publicUser(x.receiver_id)}));
    const roomIds=(membersResult.data??[]).map((x:any)=>x.room_id);
    let chats:any[]=[];
    if(roomIds.length){
      const [roomsResult,allMembersResult,messagesResult]=await Promise.all([
        this.supabase.client.from('chat_rooms').select('id,room_type,created_at').in('id',roomIds).eq('room_type','direct'),
        this.supabase.client.from('chat_members').select('room_id,user_id,last_read_at').in('room_id',roomIds),
        this.supabase.client.from('chat_messages').select('id,room_id,sender_id,body,message_type,created_at').in('room_id',roomIds).is('deleted_at',null).order('created_at',{ascending:false}).limit(500),
      ]);
      if(roomsResult.error||allMembersResult.error||messagesResult.error) throw new Error('Chatlar ro‘yxatini yuklash amalga oshmadi.');
      const rooms=roomsResult.data??[],members=allMembersResult.data??[],messages=messagesResult.data??[];
      const roomUserIds=[...new Set(members.map((x:any)=>x.user_id).filter((id:string)=>id!==userId))];
      const extraUsers=roomUserIds.filter(id=>!userMap.has(id));
      if(extraUsers.length){
        const extra=await this.supabase.client.from('app_users').select('id,first_name,last_name,nickname,class_id,last_seen_at').in('id',extraUsers);
        if(extra.error) throw new Error('Chat ishtirokchilarini yuklash amalga oshmadi.');
        for(const x of extra.data??[]) userMap.set(x.id,{id:x.id,firstName:x.first_name,lastName:x.last_name,nickname:x.nickname,className:null,lastSeenAt:x.last_seen_at});
      }
      chats=rooms.map((room:any)=>{
        const other=members.find((x:any)=>x.room_id===room.id&&x.user_id!==userId);
        const mine=members.find((x:any)=>x.room_id===room.id&&x.user_id===userId);
        const roomMessages=messages.filter((x:any)=>x.room_id===room.id);
        const last=roomMessages[0]??null;
        const unread=roomMessages.filter((x:any)=>x.sender_id!==userId&&(!mine?.last_read_at||new Date(x.created_at)>new Date(mine.last_read_at))).length;
        return {id:room.id,otherId:other?.user_id,user:other?userMap.get(other.user_id)??publicUser(other.user_id):null,lastMessage:last?{body:last.body,messageType:last.message_type,createdAt:last.created_at,senderId:last.sender_id}:null,unread};
      }).filter((chat:any)=>!chat.otherId||!blockedIds.has(chat.otherId)).map(({otherId,...chat}:any)=>chat).sort((a:any,b:any)=>new Date(b.lastMessage?.createdAt??0).getTime()-new Date(a.lastMessage?.createdAt??0).getTime());
    }
    return {friends,incoming,outgoing,chats};
  }

  async searchSocialStudents(initData:string,search:string) {
    const user=await this.requireStudent(initData);
    const term=String(search??'').trim().replace(/[^\p{L}\p{N}_ -]/gu,' ').replace(/\s+/g,' ').slice(0,50);
    if(term.length<2) return [];
    const {data:adminAccounts,error:adminError}=await this.supabase.client.from('admin_accounts').select('user_id').eq('status','active');
    if(adminError) throw new Error('Foydalanuvchi qidiruvi amalga oshmadi.');
    const adminIds=(adminAccounts??[]).map((x:any)=>x.user_id);
    let query=this.supabase.client.from('app_users').select('id,first_name,last_name,nickname,class_id,last_seen_at')
      .eq('registration_status','profile_completed').neq('id',user.id)
      .or('first_name.ilike.%'+term+'%,last_name.ilike.%'+term+'%,nickname.ilike.%'+term+'%')
      .order('first_name').limit(25);
    if(adminIds.length) query=query.not('id','in','('+adminIds.join(',')+')');
    const {data,error}=await query;
    if(error) throw new Error('O‘quvchilarni qidirish amalga oshmadi.');
    const classIds=[...new Set((data??[]).map((x:any)=>x.class_id).filter(Boolean))];
    const classes=classIds.length?await this.supabase.client.from('classes').select('id,name').in('id',classIds):{data:[],error:null};
    if(classes.error) throw new Error('Sinf ma’lumotlarini yuklash amalga oshmadi.');
    const classMap=new Map((classes.data??[]).map((x:any)=>[x.id,x.name]));
    const ids=(data??[]).map((x:any)=>x.id);
    const [friendsResult,incomingResult,outgoingResult,followingResult]=ids.length?await Promise.all([
      this.supabase.client.from('friend_requests').select('sender_id,receiver_id,status').eq('status','accepted').or('sender_id.in.('+ids.join(',')+'),receiver_id.in.('+ids.join(',')+')'),
      this.supabase.client.from('friend_requests').select('sender_id,receiver_id,status').eq('status','pending').eq('receiver_id',user.id).in('sender_id',ids),
      this.supabase.client.from('friend_requests').select('sender_id,receiver_id,status').eq('status','pending').eq('sender_id',user.id).in('receiver_id',ids),
      this.supabase.client.from('user_follows').select('followed_id').eq('follower_id',user.id).in('followed_id',ids),
    ]):[{data:[],error:null},{data:[],error:null},{data:[],error:null},{data:[],error:null}];
    if(friendsResult.error||incomingResult.error||outgoingResult.error||followingResult.error)throw new Error('Ijtimoiy aloqalarni tekshirish amalga oshmadi.');
    const followingIds=new Set((followingResult.data??[]).map((x:any)=>x.followed_id));
    const statusFor=(id:string)=>{
      if((friendsResult.data??[]).some((x:any)=>(x.sender_id===user.id&&x.receiver_id===id)||(x.sender_id===id&&x.receiver_id===user.id))) return 'friend';
      if((incomingResult.data??[]).some((x:any)=>x.sender_id===id)) return 'incoming';
      if((outgoingResult.data??[]).some((x:any)=>x.receiver_id===id)) return 'sent';
      return 'none';
    };
    return (data??[]).map((x:any)=>({id:x.id,firstName:x.first_name,lastName:x.last_name,nickname:x.nickname,className:classMap.get(x.class_id)??null,lastSeenAt:x.last_seen_at,relationship:statusFor(x.id),isFollowing:followingIds.has(x.id)}));
  }

  async socialFollows(initData:string,direction:'followers'|'following') {
    const user=await this.requireStudent(initData);
    if(!['followers','following'].includes(direction))throw new BadRequestException('Kuzatuvchilar ro‘yxati turi noto‘g‘ri.');
    const relation=direction==='followers'
      ?await this.supabase.client.from('user_follows').select('follower_id,created_at').eq('followed_id',user.id).order('created_at',{ascending:false}).limit(500)
      :await this.supabase.client.from('user_follows').select('followed_id,created_at').eq('follower_id',user.id).order('created_at',{ascending:false}).limit(500);
    if(relation.error)throw new Error('Kuzatuvchilar ro‘yxatini yuklash amalga oshmadi.');
    const ids=(relation.data??[]).map((row:any)=>direction==='followers'?row.follower_id:row.followed_id);
    if(!ids.length)return [];
    const [usersResult,followingResult]=await Promise.all([
      this.supabase.client.from('app_users').select('id,first_name,last_name,nickname,class_id,last_seen_at').eq('registration_status','profile_completed').in('id',ids),
      this.supabase.client.from('user_follows').select('followed_id').eq('follower_id',user.id).in('followed_id',ids),
    ]);
    if(usersResult.error||followingResult.error)throw new Error('Kuzatuvchilar ma’lumotlarini yuklash amalga oshmadi.');
    const classIds=[...new Set((usersResult.data??[]).map((row:any)=>row.class_id).filter(Boolean))];
    const classes=classIds.length?await this.supabase.client.from('classes').select('id,name').in('id',classIds):{data:[],error:null};
    if(classes.error)throw new Error('Sinf ma’lumotlarini yuklash amalga oshmadi.');
    const classMap=new Map((classes.data??[]).map((row:any)=>[row.id,row.name]));
    const followingIds=new Set((followingResult.data??[]).map((row:any)=>row.followed_id));
    const userMap=new Map((usersResult.data??[]).map((row:any)=>[row.id,row]));
    return ids.map((id:string)=>{
      const row:any=userMap.get(id);if(!row)return null;
      return {id:row.id,firstName:row.first_name,lastName:row.last_name,nickname:row.nickname,className:classMap.get(row.class_id)??null,lastSeenAt:row.last_seen_at,isFollowing:followingIds.has(id)};
    }).filter(Boolean);
  }

  async toggleStudentFollow(initData:string,targetId:string) {
    const user=await this.requireStudent(initData);
    if(!targetId||targetId===user.id)throw new BadRequestException('O‘zingizni kuzata olmaysiz.');
    const {data:target,error:targetError}=await this.supabase.client.from('app_users').select('id').eq('id',targetId).eq('registration_status','profile_completed').maybeSingle();
    if(targetError||!target)throw new NotFoundException('O‘quvchi topilmadi.');
    const admin=await this.supabase.client.from('admin_accounts').select('id').eq('user_id',targetId).eq('status','active').maybeSingle();
    if(admin.error)throw new Error('Foydalanuvchi rolini tekshirish amalga oshmadi.');
    if(admin.data)throw new BadRequestException('Administrator hisobini kuzatib bo‘lmaydi.');
    const existing=await this.supabase.client.from('user_follows').select('follower_id').eq('follower_id',user.id).eq('followed_id',targetId).maybeSingle();
    if(existing.error)throw new Error('Kuzatish holatini tekshirish amalga oshmadi.');
    let following=false;
    if(existing.data){
      const removed=await this.supabase.client.from('user_follows').delete().eq('follower_id',user.id).eq('followed_id',targetId);
      if(removed.error)throw new Error('Kuzatishni bekor qilish amalga oshmadi.');
    } else {
      const added=await this.supabase.client.from('user_follows').insert({follower_id:user.id,followed_id:targetId});
      if(added.error&&added.error.code!=='23505')throw new Error('Kuzatish amalga oshmadi.');
      following=true;
    }
    const count=await this.supabase.client.from('user_follows').select('follower_id',{count:'exact',head:true}).eq('followed_id',targetId);
    if(count.error)throw new Error('Kuzatuvchilar sonini yangilash amalga oshmadi.');
    return {success:true,following,followersCount:count.count??0};
  }

  async sendFriendRequest(initData:string,receiverId:string) {
    const user=await this.requireStudent(initData);
    if(!receiverId||receiverId===user.id) throw new BadRequestException('Do‘st tanlashda xatolik.');
    const {data:target,error:targetError}=await this.supabase.client.from('app_users').select('id')
      .eq('id',receiverId).eq('registration_status','profile_completed').maybeSingle();
    if(targetError||!target) throw new NotFoundException('O‘quvchi topilmadi.');
    const {data:targetAdmin,error:targetAdminError}=await this.supabase.client.from('admin_accounts').select('id').eq('user_id',receiverId).eq('status','active').maybeSingle();
    if(targetAdminError) throw new Error('Foydalanuvchi rolini tekshirish amalga oshmadi.');
    if(targetAdmin) throw new BadRequestException('Administrator hisobiga do‘stlik so‘rovi yuborib bo‘lmaydi.');
    const [outgoing,incoming]=await Promise.all([
      this.supabase.client.from('friend_requests').select('id,status').eq('sender_id',user.id).eq('receiver_id',receiverId).in('status',['pending','accepted']).maybeSingle(),
      this.supabase.client.from('friend_requests').select('id,status').eq('sender_id',receiverId).eq('receiver_id',user.id).in('status',['pending','accepted']).maybeSingle(),
    ]);
    if(outgoing.error||incoming.error) throw new Error('Do‘stlik so‘rovini tekshirish amalga oshmadi.');
    if(outgoing.data?.status==='accepted'||incoming.data?.status==='accepted'){
      const {data:roomId,error:roomError}=await this.supabase.client.rpc('open_direct_chat',{p_user_a:user.id,p_user_b:receiverId});
      if(roomError||!roomId)throw new Error('Do‘st chatini ochish amalga oshmadi.');
      return {success:true,status:'accepted'};
    }
    if(incoming.data?.status==='pending'){
      const {error}=await this.supabase.client.from('friend_requests').update({status:'accepted',responded_at:new Date().toISOString()}).eq('id',incoming.data.id);
      if(error)throw new Error('Kelgan do‘stlik aloqasini tasdiqlash amalga oshmadi.');
    }else if(outgoing.data?.status==='pending'){
      const {error}=await this.supabase.client.from('friend_requests').update({status:'accepted',responded_at:new Date().toISOString()}).eq('id',outgoing.data.id);
      if(error)throw new Error('Do‘stlik aloqasini faollashtirish amalga oshmadi.');
    }else{
      const {error}=await this.supabase.client.from('friend_requests').insert({sender_id:user.id,receiver_id:receiverId,status:'accepted',responded_at:new Date().toISOString()});
      if(error?.code!=='23505'&&error)throw new Error('Do‘stni qo‘shish amalga oshmadi.');
    }
    const {data:roomId,error:roomError}=await this.supabase.client.rpc('open_direct_chat',{p_user_a:user.id,p_user_b:receiverId});
    if(roomError||!roomId)throw new Error('Do‘st qo‘shildi, lekin chat ochilmadi.');
    return {success:true,status:'accepted'};
  }

  async respondFriendRequest(initData:string,requestId:string,decision:'accept'|'decline') {
    const user=await this.requireStudent(initData);
    if(!requestId||!['accept','decline'].includes(decision)) throw new BadRequestException('So‘rov ma’lumotlari noto‘g‘ri.');
    const {data,error}=await this.supabase.client.from('friend_requests')
      .update({status:decision==='accept'?'accepted':'declined',responded_at:new Date().toISOString()})
      .eq('id',requestId).eq('receiver_id',user.id).eq('status','pending')
      .select('id,sender_id,receiver_id,status').maybeSingle();
    if(error) throw new Error('Do‘stlik so‘roviga javob berilmadi.');
    if(!data) throw new NotFoundException('Kutilayotgan do‘stlik so‘rovi topilmadi.');
    if(decision==='accept'){
      const {error:chatError}=await this.supabase.client.rpc('open_direct_chat',{p_user_a:user.id,p_user_b:data.sender_id});
      if(chatError) throw new Error('Do‘st qabul qilindi, lekin chat yaratilmadi.');
    }
    return {success:true,status:data.status};
  }

  async studentGroups(initData:string) {
    const user=await this.requireStudent(initData);
    const memberships=await this.supabase.client.from('chat_members').select('room_id,last_read_at').eq('user_id',user.id);
    if(memberships.error) throw new Error('Guruh chatlarini yuklash amalga oshmadi.');
    const roomIds=(memberships.data??[]).map((x:any)=>x.room_id);
    if(!roomIds.length) return [];
    const [rooms,members,messages]=await Promise.all([
      this.supabase.client.from('chat_rooms').select('id,group_name,created_by,created_at').eq('room_type','group').in('id',roomIds),
      this.supabase.client.from('chat_members').select('room_id,user_id,last_read_at').in('room_id',roomIds),
      this.supabase.client.from('chat_messages').select('id,room_id,sender_id,body,message_type,created_at').in('room_id',roomIds).is('deleted_at',null).order('created_at',{ascending:false}).limit(1000),
    ]);
    if(rooms.error||members.error||messages.error) throw new Error('Guruh chatlari ma’lumotlarini yuklash amalga oshmadi.');
    const userIds=[...new Set((members.data??[]).map((x:any)=>x.user_id))];
    const users=userIds.length?await this.supabase.client.from('app_users').select('id,first_name,last_name,nickname').in('id',userIds):{data:[],error:null};
    if(users.error) throw new Error('Guruh a’zolarini yuklash amalga oshmadi.');
    const userMap=new Map((users.data??[]).map((x:any)=>[x.id,x]));
    return (rooms.data??[]).map((room:any)=>{
      const roomMembers=(members.data??[]).filter((x:any)=>x.room_id===room.id);
      const mine=roomMembers.find((x:any)=>x.user_id===user.id);
      const roomMessages=(messages.data??[]).filter((x:any)=>x.room_id===room.id);
      const last=roomMessages[0]??null;
      return {id:room.id,name:room.group_name,createdBy:room.created_by,createdAt:room.created_at,memberCount:roomMembers.length,members:roomMembers.map((x:any)=>{const u:any=userMap.get(x.user_id);return{id:x.user_id,firstName:u?.first_name??null,lastName:u?.last_name??null,nickname:u?.nickname??null};}),lastMessage:last?{body:last.body,messageType:last.message_type,createdAt:last.created_at,senderId:last.sender_id}:null,unread:roomMessages.filter((x:any)=>x.sender_id!==user.id&&(!mine?.last_read_at||new Date(x.created_at)>new Date(mine.last_read_at))).length};
    }).sort((a:any,b:any)=>new Date(b.lastMessage?.createdAt??b.createdAt).getTime()-new Date(a.lastMessage?.createdAt??a.createdAt).getTime());
  }

  async createStudentGroup(initData:string,name:string,memberIds:unknown) {
    const user=await this.requireStudent(initData);
    const groupName=String(name??'').trim().replace(/\s+/g,' ');
    if(groupName.length<2||groupName.length>50) throw new BadRequestException('Guruh nomi 2–50 belgi bo‘lishi kerak.');
    const ids=[...new Set((Array.isArray(memberIds)?memberIds:[]).filter((id):id is string=>typeof id==='string'&&id!==user.id))];
    if(ids.length<1||ids.length>19) throw new BadRequestException('Guruhga 1–19 nafar do‘st tanlang.');
    const [users,friends,blocks]=await Promise.all([
      this.supabase.client.from('app_users').select('id').in('id',ids).eq('registration_status','profile_completed'),
      this.supabase.client.from('friend_requests').select('sender_id,receiver_id').eq('status','accepted').or('sender_id.eq.'+user.id+',receiver_id.eq.'+user.id),
      this.supabase.client.from('user_blocks').select('blocker_id,blocked_id').or('blocker_id.eq.'+user.id+',blocked_id.eq.'+user.id),
    ]);
    if(users.error||friends.error||blocks.error) throw new Error('Guruh a’zolarini tekshirish amalga oshmadi.');
    if((users.data??[]).length!==ids.length) throw new BadRequestException('Tanlangan o‘quvchilardan biri faol emas.');
    const admins=await this.supabase.client.from('admin_accounts').select('user_id').eq('status','active').in('user_id',ids);
    if(admins.error) throw new Error('Guruh a’zolarining ruxsatlarini tekshirish amalga oshmadi.');
    if((admins.data??[]).length) throw new BadRequestException('Guruhga faqat o‘quvchilarni qo‘shish mumkin.');
    const accepted=new Set((friends.data??[]).map((x:any)=>x.sender_id===user.id?x.receiver_id:x.sender_id));
    if(ids.some(id=>!accepted.has(id))) throw new ForbiddenException('Guruhga faqat tasdiqlangan do‘stlaringizni qo‘sha olasiz.');
    const blocked=new Set((blocks.data??[]).flatMap((x:any)=>[x.blocker_id,x.blocked_id]));
    if(ids.some(id=>blocked.has(id))) throw new ForbiddenException('Bloklangan foydalanuvchini guruhga qo‘shib bo‘lmaydi.');
    const room=await this.supabase.client.from('chat_rooms').insert({room_type:'group',group_name:groupName,created_by:user.id}).select('id').single();
    if(room.error||!room.data) throw new Error('Guruh chatini yaratib bo‘lmadi.');
    const added=await this.supabase.client.from('chat_members').insert([user.id,...ids].map(userId=>({room_id:room.data.id,user_id:userId})));
    if(added.error){await this.supabase.client.from('chat_rooms').delete().eq('id',room.data.id);throw new Error('Guruh a’zolarini qo‘shib bo‘lmadi.');}
    return {success:true,groupId:room.data.id,roomId:room.data.id};
  }

  async openSocialChat(initData:string,friendId:string) {
    const user=await this.requireStudent(initData);
    if(!friendId||friendId===user.id) throw new BadRequestException('Chat ishtirokchisi noto‘g‘ri.');
    const {data:target,error:targetError}=await this.supabase.client.from('app_users').select('id')
      .eq('id',friendId).eq('registration_status','profile_completed').maybeSingle();
    if(targetError||!target)throw new NotFoundException('O‘quvchi topilmadi.');
    const blocked=await this.supabase.client.from('user_blocks').select('blocker_id').or('and(blocker_id.eq.'+user.id+',blocked_id.eq.'+friendId+'),and(blocker_id.eq.'+friendId+',blocked_id.eq.'+user.id+')').maybeSingle();
    if(blocked.error||blocked.data)throw new ForbiddenException('Bu foydalanuvchi bilan chat ochish cheklangan.');
    const {data:roomId,error:roomError}=await this.supabase.client.rpc('open_direct_chat',{p_user_a:user.id,p_user_b:friendId});
    if(roomError||!roomId) throw new Error('Chat yaratilmadi.');
    return {roomId};
  }

  async chatMessages(initData:string,roomId:string) {
    const user=await this.requireStudent(initData);
    const [membership,room]=await Promise.all([
      this.supabase.client.from('chat_members').select('room_id').eq('room_id',roomId).eq('user_id',user.id).maybeSingle(),
      this.supabase.client.from('chat_rooms').select('id,room_type,team_id').eq('id',roomId).maybeSingle(),
    ]);
    if(membership.error||!membership.data||room.error||!room.data) throw new ForbiddenException('Bu chatga kirish huquqi yo‘q.');
    if(room.data.room_type==='direct'){
      const members=await this.supabase.client.from('chat_members').select('user_id').eq('room_id',roomId);
      const otherId=(members.data??[]).find((x:any)=>x.user_id!==user.id)?.user_id;
      if(members.error||!otherId)throw new ForbiddenException('Shaxsiy chat tarkibi noto‘g‘ri.');
        const blocked=await this.supabase.client.from('user_blocks').select('blocker_id').or('and(blocker_id.eq.'+user.id+',blocked_id.eq.'+otherId+'),and(blocker_id.eq.'+otherId+',blocked_id.eq.'+user.id+')').maybeSingle();
      if(blocked.error||blocked.data)throw new ForbiddenException('Bu foydalanuvchi bilan chat cheklangan.');
    }
    if(room.data.room_type==='team'){
      const [teamMember,team]=await Promise.all([
        this.supabase.client.from('zakovat_team_members').select('id').eq('team_id',room.data.team_id).eq('user_id',user.id).eq('status','active').maybeSingle(),
        this.supabase.client.from('zakovat_teams').select('status').eq('id',room.data.team_id).maybeSingle(),
      ]);
      if(teamMember.error||!teamMember.data||team.error||team.data?.status!=='approved') throw new ForbiddenException('Faqat tasdiqlangan Zakovat jamoasi a’zolari chatni ko‘ra oladi.');
    }
    const [messagesResult,otherMembersResult]=await Promise.all([
      this.supabase.client.from('chat_messages').select('id,sender_id,message_type,body,file_path,reply_to_id,forwarded_from_id,created_at,edited_at,deleted_at')
        .eq('room_id',roomId).order('created_at',{ascending:false}).limit(100),
      this.supabase.client.from('chat_members').select('user_id,last_read_at').eq('room_id',roomId).neq('user_id',user.id),
    ]);
    const data=messagesResult.data;
    if(messagesResult.error||otherMembersResult.error) throw new Error('Xabarlarni yuklash amalga oshmadi.');
    await this.supabase.client.from('chat_members').update({last_read_at:new Date().toISOString()}).eq('room_id',roomId).eq('user_id',user.id);
    const otherMembers=otherMembersResult.data??[];
    const senderIds=[...new Set((data??[]).map((x:any)=>x.sender_id))];
    const senders=senderIds.length?await this.supabase.client.from('app_users').select('id,first_name,last_name,nickname').in('id',senderIds):{data:[],error:null};
    if(senders.error) throw new Error('Xabar mualliflarini yuklash amalga oshmadi.');
    const senderMap=new Map((senders.data??[]).map((x:any)=>[x.id,{name:[x.first_name,x.last_name].filter(Boolean).join(' '),nickname:x.nickname}]));
    return await Promise.all((data??[]).reverse().map(async(x:any)=>{
      let mediaUrl:string|null=null;
      if(x.file_path){const signed=await this.supabase.client.storage.from('chat-media').createSignedUrl(x.file_path,3600);if(!signed.error)mediaUrl=signed.data.signedUrl;}
      const replied=(data??[]).find((candidate:any)=>candidate.id===x.reply_to_id);return {...x,mediaUrl,sender:senderMap.get(x.sender_id)??null,reply:replied?{id:replied.id,sender:senderMap.get(replied.sender_id)?.name??'O‘quvchi',body:replied.deleted_at?'Xabar o‘chirildi':replied.body,messageType:replied.message_type}:null,body:x.deleted_at?'Xabar o‘chirildi':x.body,isRead:x.sender_id===user.id&&otherMembers.length>0&&otherMembers.every((member:any)=>member.last_read_at&&new Date(member.last_read_at).getTime()>=new Date(x.created_at).getTime())};
    }));
  }

  async sendChatMedia(initData:string,roomId:string,fileBase64:string,_fileName:string,mimeType:string,messageType:'image'|'voice'|'file'){
    const user=await this.requireStudent(initData);
    if(!roomId||!['image','voice','file'].includes(messageType))throw new BadRequestException('Chat media ma’lumotlari noto‘g‘ri.');
    const allowed=messageType==='image'?['image/jpeg','image/png','image/webp']:messageType==='voice'?['audio/webm','audio/ogg','audio/mpeg']:['application/pdf','text/plain','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/msword'];
    if(!allowed.includes(mimeType))throw new BadRequestException('Bu fayl turi qo‘llab-quvvatlanmaydi.');
    if(typeof fileBase64!=='string'||!fileBase64||fileBase64.length>12*1024*1024||!/^[A-Za-z0-9+/]+={0,2}$/.test(fileBase64))throw new BadRequestException('Fayl hajmi yoki formati noto‘g‘ri.');
    const bytes=Buffer.from(fileBase64,'base64'),maxBytes=3*1024*1024;
    if(!bytes.length||bytes.length>maxBytes)throw new BadRequestException('Rasm, ovozli xabar yoki fayl 3 MB dan oshmasligi kerak.');
    const isJpeg=bytes.length>3&&bytes[0]===0xff&&bytes[1]===0xd8&&bytes[2]===0xff,isPng=bytes.length>8&&bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])),isWebp=bytes.length>12&&bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP';
    if(mimeType==='image/jpeg'&&!isJpeg||mimeType==='image/png'&&!isPng||mimeType==='image/webp'&&!isWebp)throw new BadRequestException('Rasm fayli haqiqiy formatga mos emas.');
    if(mimeType==='application/pdf'&&bytes.toString('ascii',0,5)!=='%PDF-')throw new BadRequestException('PDF fayl formati noto‘g‘ri.');
    if(mimeType==='audio/ogg'&&bytes.toString('ascii',0,4)!=='OggS')throw new BadRequestException('OGG audio formati noto‘g‘ri.');
    if(mimeType==='audio/webm'&&!(bytes[0]===0x1a&&bytes[1]===0x45&&bytes[2]===0xdf&&bytes[3]===0xa3))throw new BadRequestException('WebM audio formati noto‘g‘ri.');
    const [membership,room]=await Promise.all([
      this.supabase.client.from('chat_members').select('room_id').eq('room_id',roomId).eq('user_id',user.id).maybeSingle(),
      this.supabase.client.from('chat_rooms').select('id,room_type,team_id').eq('id',roomId).maybeSingle(),
    ]);
    if(membership.error||!membership.data||room.error||!room.data)throw new ForbiddenException('Bu chatga fayl yuborish huquqi yo‘q.');
    if(!['direct','team','group'].includes(room.data.room_type))throw new ForbiddenException('Bu chat turi media yuborishni qo‘llab-quvvatlamaydi.');
    if(room.data.room_type==='team'){
      const [teamMember,team]=await Promise.all([
        this.supabase.client.from('zakovat_team_members').select('id').eq('team_id',room.data.team_id).eq('user_id',user.id).eq('status','active').maybeSingle(),
        this.supabase.client.from('zakovat_teams').select('status').eq('id',room.data.team_id).maybeSingle(),
      ]);
      if(teamMember.error||!teamMember.data||team.error||team.data?.status!=='approved')throw new ForbiddenException('Faqat tasdiqlangan jamoa a’zolari media yubora oladi.');
    }
    else if(room.data.room_type==='direct'){
      const {data:members,error:membersError}=await this.supabase.client.from('chat_members').select('user_id').eq('room_id',roomId);
      if(membersError||!members||members.length!==2)throw new ForbiddenException('Shaxsiy chat tarkibi noto‘g‘ri.');
      const otherId=members.find((x:any)=>x.user_id!==user.id)?.user_id;
      if(!otherId)throw new ForbiddenException('Chat ishtirokchisi topilmadi.');
      const blocked=await this.supabase.client.from('user_blocks').select('blocker_id')
        .or('and(blocker_id.eq.'+user.id+',blocked_id.eq.'+otherId+'),and(blocker_id.eq.'+otherId+',blocked_id.eq.'+user.id+')').maybeSingle();
      if(blocked.error||blocked.data)throw new ForbiddenException('Bu foydalanuvchi bilan media almashish cheklangan.');
    }
    const ext=mimeType==='image/jpeg'?'jpg':mimeType==='image/png'?'png':mimeType==='image/webp'?'webp':mimeType==='audio/ogg'?'ogg':mimeType==='audio/mpeg'?'mp3':mimeType==='application/pdf'?'pdf':mimeType==='text/plain'?'txt':mimeType==='application/vnd.openxmlformats-officedocument.wordprocessingml.document'?'docx':mimeType==='application/msword'?'doc':'webm';
    const path=user.id+'/'+roomId+'/'+randomUUID()+'.'+ext;
    const uploaded=await this.supabase.client.storage.from('chat-media').upload(path,bytes,{contentType:mimeType,upsert:false});
    if(uploaded.error)throw new Error('Chat media faylini yuklash amalga oshmadi.');
    const inserted=await this.supabase.client.from('chat_messages').insert({room_id:roomId,sender_id:user.id,message_type:messageType,file_path:path,body:null}).select('id,room_id,sender_id,message_type,file_path,created_at').single();
    if(inserted.error||!inserted.data){await this.supabase.client.storage.from('chat-media').remove([path]);throw new Error('Chat media xabarini saqlash amalga oshmadi.');}
    const signed=await this.supabase.client.storage.from('chat-media').createSignedUrl(path,3600);
    if(signed.error)throw new Error('Yuklangan media havolasini yaratish amalga oshmadi.');
    return {...inserted.data,mediaUrl:signed.data.signedUrl};
  }

  async sendChatMessage(initData:string,roomId:string,body:string,replyToId?:string) {
    const user=await this.requireStudent(initData);
    const message=String(body??'').trim();
    if(!roomId||!message||message.length>2000) throw new BadRequestException('Xabar 1–2000 belgi oralig‘ida bo‘lishi kerak.');
    const [membership,room]=await Promise.all([
      this.supabase.client.from('chat_members').select('room_id').eq('room_id',roomId).eq('user_id',user.id).maybeSingle(),
      this.supabase.client.from('chat_rooms').select('id,room_type,team_id').eq('id',roomId).maybeSingle(),
    ]);
    if(membership.error||!membership.data||room.error||!room.data)
      throw new ForbiddenException('Bu chatga xabar yuborish huquqi yo‘q.');
    if(room.data.room_type==='team'){
      const [teamMembership,team]=await Promise.all([
        this.supabase.client.from('zakovat_team_members').select('id').eq('team_id',room.data.team_id).eq('user_id',user.id).eq('status','active').maybeSingle(),
        this.supabase.client.from('zakovat_teams').select('id,status').eq('id',room.data.team_id).maybeSingle(),
      ]);
      if(teamMembership.error||!teamMembership.data||team.error||team.data?.status!=='approved')
        throw new ForbiddenException('Faqat tasdiqlangan Zakovat jamoasi a’zolari chatga yozishi mumkin.');
    } else if(room.data.room_type==='direct'){
      const {data:members,error:membersError}=await this.supabase.client.from('chat_members').select('user_id').eq('room_id',roomId);
      if(membersError||!members||members.length!==2) throw new ForbiddenException('Shaxsiy chat tarkibi noto‘g‘ri.');
      const otherId=members.find((x:any)=>x.user_id!==user.id)?.user_id;
      const blocked=await this.supabase.client.from('user_blocks').select('blocker_id').or('and(blocker_id.eq.'+user.id+',blocked_id.eq.'+otherId+'),and(blocker_id.eq.'+otherId+',blocked_id.eq.'+user.id+')').maybeSingle();
      if(blocked.error||blocked.data)throw new ForbiddenException('Bu foydalanuvchi bilan yozishish cheklangan.');
    } else if(room.data.room_type!=='group') throw new ForbiddenException('Ushbu chat turi qo‘llab-quvvatlanmaydi.');
    if(replyToId){const reply=await this.supabase.client.from('chat_messages').select('id,room_id').eq('id',replyToId).maybeSingle();if(reply.error||!reply.data||reply.data.room_id!==roomId)throw new BadRequestException('Javob berilayotgan xabar ushbu chatda topilmadi.');}
    const {data,error}=await this.supabase.client.from('chat_messages').insert({room_id:roomId,sender_id:user.id,message_type:'text',body:message,reply_to_id:replyToId??null})
      .select('id,sender_id,message_type,body,created_at').single();
    if(error||!data) throw new Error('Xabar yuborilmadi.');
    await this.supabase.client.from('chat_members').update({last_read_at:new Date().toISOString()}).eq('room_id',roomId).eq('user_id',user.id);
    return data;
  }

  async homeSummary(initData:string) {
    const auth=await this.authenticate(initData);
    if(auth.user.role!=='student'||!auth.user.profileComplete)
      throw new ForbiddenException('Tasdiqlangan o‘quvchi hisobi talab qilinadi.');
    const userId=auth.user.id;
    const tashkentNow=new Date(Date.now()+5*60*60*1000);
    const daysSinceMonday=(tashkentNow.getUTCDay()+6)%7;
    tashkentNow.setUTCDate(tashkentNow.getUTCDate()-daysSinceMonday);
    tashkentNow.setUTCHours(0,0,0,0);
    const weekStart=new Date(tashkentNow.getTime()-5*60*60*1000).toISOString();
    const [starsResult,testsResult,studentsResult,adminsResult,weekStarsResult,levelsResult]=await Promise.all([
      this.supabase.client.from('star_transactions').select('amount').eq('user_id',userId).limit(10000),
      this.supabase.client.from('test_attempts').select('id',{count:'exact',head:true}).eq('user_id',userId).not('finished_at','is',null),
      this.supabase.client.from('app_users').select('id').eq('registration_status','profile_completed').limit(5000),
      this.supabase.client.from('admin_accounts').select('user_id').eq('status','active').limit(1000),
      this.supabase.client.from('star_transactions').select('user_id,amount').gte('created_at',weekStart).limit(10000),
      this.supabase.client.from('levels').select('name,required_stars,sort_order').eq('is_active',true).order('sort_order'),
    ]);
    if(starsResult.error||testsResult.error||studentsResult.error||adminsResult.error||weekStarsResult.error||levelsResult.error)
      throw new Error('Bosh sahifa statistikalarini yuklash amalga oshmadi.');
    const totalStars=(starsResult.data??[]).reduce((sum,row)=>sum+Number(row.amount||0),0);
    const adminIds=new Set((adminsResult.data??[]).map(row=>row.user_id));
    const studentIds=new Set((studentsResult.data??[]).map(row=>row.id).filter(id=>!adminIds.has(id)));
    studentIds.add(userId);
    const weeklyScores=new Map<string,number>();
    for(const row of weekStarsResult.data??[]){
      if(!studentIds.has(row.user_id)) continue;
      weeklyScores.set(row.user_id,(weeklyScores.get(row.user_id)??0)+Number(row.amount||0));
    }
    const ranked=[...weeklyScores.entries()].filter(([,score])=>score>0)
      .sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]));
    const rankIndex=ranked.findIndex(([id])=>id===userId);
    const levels=levelsResult.data??[];
    const currentLevel=[...levels].reverse().find((level:any)=>totalStars>=Number(level.required_stars))??levels[0]??{name:'Boshlovchi'};
    return {stars:totalStars,levelName:currentLevel.name,completedTests:testsResult.count??0,weeklyRank:rankIndex>=0?rankIndex+1:null,weeklyParticipants:ranked.length};
  }

  async listPublishedNews() {
    const {data,error}=await this.supabase.client.from('news_posts')
      .select('id,title,body,image_paths,media_items,published_at,visible_at')
      .eq('status','published').or('visible_at.is.null,visible_at.lte.'+new Date().toISOString()).order('published_at',{ascending:false}).limit(10);
    if(error) throw new Error('Yangiliklarni yuklash amalga oshmadi.');
    return data??[];
  }

  async studentNewsFeed(initData:string){
    const user=await this.requireStudent(initData);
    const news=await this.listPublishedNews();
    const ids=news.map((item:any)=>item.id);
    if(!ids.length)return [];
    const {data:likes,error}=await this.supabase.client.from('news_likes').select('post_id,user_id').in('post_id',ids);
    if(error)throw new Error('Yangiliklar yoqtirishlarini yuklash amalga oshmadi.');
    const byPost=new Map<string,{count:number;liked:boolean}>();
    for(const like of likes??[]){
      const current=byPost.get(like.post_id)??{count:0,liked:false};
      current.count++;if(like.user_id===user.id)current.liked=true;
      byPost.set(like.post_id,current);
    }
    return news.map((item:any)=>({...item,likesCount:byPost.get(item.id)?.count??0,likedByMe:byPost.get(item.id)?.liked??false}));
  }

  async toggleNewsLike(initData:string,newsId:string){
    const user=await this.requireStudent(initData);
    if(!newsId)throw new BadRequestException('Yangilik tanlanmagan.');
    const visible=await this.supabase.client.from('news_posts').select('id').eq('id',newsId).eq('status','published').or('visible_at.is.null,visible_at.lte.'+new Date().toISOString()).maybeSingle();
    if(visible.error||!visible.data)throw new NotFoundException('Yangilik topilmadi yoki hali ochilmagan.');
    const existing=await this.supabase.client.from('news_likes').select('post_id').eq('post_id',newsId).eq('user_id',user.id).maybeSingle();
    if(existing.error)throw new Error('Layk holatini tekshirish amalga oshmadi.');
    let liked:boolean;
    if(existing.data){
      const {error}=await this.supabase.client.from('news_likes').delete().eq('post_id',newsId).eq('user_id',user.id);
      if(error)throw new Error('Laykni bekor qilib bo‘lmadi.');
      liked=false;
    }else{
      const {error}=await this.supabase.client.from('news_likes').insert({post_id:newsId,user_id:user.id});
      if(error&&error.code!=='23505')throw new Error('Layk qo‘yib bo‘lmadi.');
      liked=true;
    }
    const count=await this.supabase.client.from('news_likes').select('post_id',{count:'exact',head:true}).eq('post_id',newsId);
    if(count.error)throw new Error('Layklar sonini hisoblash amalga oshmadi.');
    return {newsId,liked,likesCount:count.count??0};
  }

  async openStudentSupport(initData:string){
    const user=await this.requireStudent(initData);
    let {data:conversation,error}=await this.supabase.client.from('admin_support_conversations').select('id,student_id,room_id,status,subject,updated_at').eq('student_id',user.id).maybeSingle();
    if(error)throw new Error('Administrator bilan suhbatni tekshirish amalga oshmadi.');
    if(!conversation){
      const room=await this.supabase.client.from('chat_rooms').insert({room_type:'admin_support'}).select('id').single();
      if(room.error||!room.data)throw new Error('Murojaat chatini yaratib bo‘lmadi.');
      const created=await this.supabase.client.from('admin_support_conversations').insert({student_id:user.id,room_id:room.data.id}).select('id,student_id,room_id,status,subject,updated_at').single();
      if(created.error||!created.data){await this.supabase.client.from('chat_rooms').delete().eq('id',room.data.id);const retry=await this.supabase.client.from('admin_support_conversations').select('id,student_id,room_id,status,subject,updated_at').eq('student_id',user.id).maybeSingle();if(retry.error||!retry.data)throw new Error('Murojaat suhbatini yaratib bo‘lmadi.');conversation=retry.data;}else conversation=created.data;
    }
    if(conversation.status==='closed'){const reopened=await this.supabase.client.from('admin_support_conversations').update({status:'open',closed_at:null,updated_at:new Date().toISOString()}).eq('id',conversation.id).select('id,student_id,room_id,status,subject,updated_at').single();if(reopened.error||!reopened.data)throw new Error('Yopilgan murojaatni qayta ochib bo‘lmadi.');conversation=reopened.data;}
    const admins=await this.supabase.client.from('admin_accounts').select('user_id').eq('status','active');
    if(admins.error)throw new Error('Administratorlar ro‘yxatini yuklash amalga oshmadi.');
    const memberIds=[...new Set([user.id,...(admins.data??[]).map((x:any)=>x.user_id).filter(Boolean)])];
    const membership=await this.supabase.client.from('chat_members').upsert(memberIds.map(userId=>({room_id:conversation!.room_id,user_id:userId})),{onConflict:'room_id,user_id',ignoreDuplicates:true});
    if(membership.error)throw new Error('Murojaat chatiga a’zolarni qo‘shib bo‘lmadi.');
    return conversation;
  }

  async studentSupportMessages(initData:string){
    const user=await this.requireStudent(initData);
    const {data:conversation,error}=await this.supabase.client.from('admin_support_conversations').select('id,student_id,room_id,status,subject,updated_at').eq('student_id',user.id).maybeSingle();
    if(error)throw new Error('Murojaat suhbatini yuklash amalga oshmadi.');
    if(!conversation)return {conversation:null,messages:[]};
    const messages=await this.chatMessages(initData,conversation.room_id);
    return {conversation,messages};
  }

  async sendStudentSupportMessage(initData:string,body:string){
    const user=await this.requireStudent(initData),message=String(body??'').trim();
    if(!message||message.length>3000)throw new BadRequestException('Xabar 1–3000 belgi oralig‘ida bo‘lishi kerak.');
    const {data:conversation,error}=await this.supabase.client.from('admin_support_conversations').select('id,room_id,status').eq('student_id',user.id).maybeSingle();
    if(error||!conversation)throw new NotFoundException('Avval administratorga murojaat chatini oching.');
    if(conversation.status!=='open')throw new ForbiddenException('Murojaat yopilgan. Yangi murojaat ochish uchun administratorga murojaat qiling.');
    const inserted=await this.supabase.client.from('chat_messages').insert({room_id:conversation.room_id,sender_id:user.id,message_type:'text',body:message}).select('id,created_at').single();
    if(inserted.error||!inserted.data)throw new Error('Murojaat xabari yuborilmadi.');
    await this.supabase.client.from('admin_support_conversations').update({updated_at:new Date().toISOString()}).eq('id',conversation.id);
    const admins=await this.supabase.client.from('admin_accounts').select('user_id').eq('status','active');
    if(!admins.error&&admins.data?.length)await this.supabase.client.from('notifications').insert(admins.data.map((x:any)=>({user_id:x.user_id,type:'admin_support_message',title:'Yangi murojaat',body:'O‘quvchi administratorga yangi xabar yubordi.',payload:{conversationId:conversation.id}})));
    return {success:true,id:inserted.data.id,created_at:inserted.data.created_at};
  }

  async editChatMessage(initData:string,messageId:string,body:string){
    const user=await this.requireStudent(initData),message=String(body??'').trim();
    if(!messageId||!message||message.length>2000)throw new BadRequestException('Xabar matni noto‘g‘ri.');
    const existing=await this.supabase.client.from('chat_messages').select('room_id').eq('id',messageId).eq('sender_id',user.id).maybeSingle();
    if(existing.error||!existing.data)throw new NotFoundException('Xabar topilmadi.');
    const membership=await this.supabase.client.from('chat_members').select('room_id').eq('room_id',existing.data.room_id).eq('user_id',user.id).maybeSingle();
    if(membership.error||!membership.data)throw new ForbiddenException('Bu xabarni tahrirlash huquqi yo‘q.');
    const {data,error}=await this.supabase.client.from('chat_messages').update({body,edited_at:new Date().toISOString()})
      .eq('id',messageId).eq('sender_id',user.id).eq('message_type','text').is('deleted_at',null)
      .gte('created_at',new Date(Date.now()-15*60*1000).toISOString()).select('id,body,edited_at').maybeSingle();
    if(error||!data)throw new NotFoundException('Xabarni tahrirlash mumkin emas yoki 15 daqiqalik muddat o‘tgan.');
    return data;
  }

  async deleteChatMessage(initData:string,messageId:string){
    const user=await this.requireStudent(initData);
    if(!messageId)throw new BadRequestException('Xabar tanlanmagan.');
    const existing=await this.supabase.client.from('chat_messages').select('room_id,file_path').eq('id',messageId).eq('sender_id',user.id).maybeSingle();
    if(existing.error||!existing.data)throw new NotFoundException('Xabar topilmadi.');
    const membership=await this.supabase.client.from('chat_members').select('room_id').eq('room_id',existing.data.room_id).eq('user_id',user.id).maybeSingle();
    if(membership.error||!membership.data)throw new ForbiddenException('Bu xabarni o‘chirish huquqi yo‘q.');
    const {data,error}=await this.supabase.client.from('chat_messages').update({deleted_at:new Date().toISOString(),body:null,file_path:null})
      .eq('id',messageId).eq('sender_id',user.id).is('deleted_at',null).select('id').maybeSingle();
    if(error||!data)throw new NotFoundException('Xabarni o‘chirish amalga oshmadi.');
    if(existing.data.file_path)await this.supabase.client.storage.from('chat-media').remove([existing.data.file_path]);
    return {success:true,id:data.id};
  }

  async forwardChatMessage(initData:string,sourceRoomId:string,targetRoomId:string,messageId:string){
    const user=await this.requireStudent(initData);
    const [sourceMembership,targetMembership,source,target]=await Promise.all([
      this.supabase.client.from('chat_members').select('room_id').eq('room_id',sourceRoomId).eq('user_id',user.id).maybeSingle(),
      this.supabase.client.from('chat_members').select('room_id').eq('room_id',targetRoomId).eq('user_id',user.id).maybeSingle(),
      this.supabase.client.from('chat_messages').select('id,room_id,message_type,body,file_path,deleted_at').eq('id',messageId).maybeSingle(),
      this.supabase.client.from('chat_rooms').select('id,room_type,team_id').eq('id',targetRoomId).maybeSingle(),
    ]);
    if(sourceMembership.error||!sourceMembership.data||targetMembership.error||!targetMembership.data||source.error||!source.data||source.data.room_id!==sourceRoomId||source.data.deleted_at||target.error||!target.data)throw new ForbiddenException('Xabarni yo‘naltirishga ruxsat yo‘q.');
    const sourceRoom=await this.supabase.client.from('chat_rooms').select('id,room_type,team_id').eq('id',sourceRoomId).maybeSingle();
    if(sourceRoom.error||!sourceRoom.data||sourceRoom.data.room_type!==target.data.room_type)throw new ForbiddenException('Xabar faqat shu turdagi ruxsatli chatga yo‘naltiriladi.');
    if(sourceRoom.data.room_type==='direct'){
      const [sourceMembers,targetMembers]=await Promise.all([
        this.supabase.client.from('chat_members').select('user_id').eq('room_id',sourceRoomId),
        this.supabase.client.from('chat_members').select('user_id').eq('room_id',targetRoomId),
      ]);
      const sourceFriend=sourceMembers.data?.find((x:any)=>x.user_id!==user.id)?.user_id,targetFriend=targetMembers.data?.find((x:any)=>x.user_id!==user.id)?.user_id;
      const blocked=await this.supabase.client.from('user_blocks').select('blocker_id').or('and(blocker_id.eq.'+user.id+',blocked_id.in.('+[sourceFriend,targetFriend].join(',')+')),and(blocked_id.eq.'+user.id+',blocker_id.in.('+[sourceFriend,targetFriend].join(',')+'))').limit(1);
      if(sourceMembers.error||targetMembers.error||!sourceFriend||!targetFriend||blocked.error||blocked.data?.length)throw new ForbiddenException('Xabarni bloklanmagan chatga yo‘naltirish mumkin.');
    }else if(sourceRoom.data.room_type==='team'){
      const teamIds=[sourceRoom.data.team_id,target.data.team_id].filter(Boolean);
      const teams=await this.supabase.client.from('zakovat_team_members').select('team_id').eq('user_id',user.id).eq('status','active').in('team_id',teamIds);
      if(teams.error||new Set((teams.data??[]).map((x:any)=>x.team_id)).size!==2)throw new ForbiddenException('Xabarni faqat o‘zingiz a’zo bo‘lgan Zakovat jamoasiga yo‘naltira olasiz.');
    }else if(sourceRoom.data.room_type==='group'){
      if(sourceRoomId===targetRoomId)throw new BadRequestException('Xabarni shu guruhning o‘ziga yo‘naltirib bo‘lmaydi.');
    }else if(sourceRoom.data.room_type==='group'){
      if(sourceRoom.data.team_id||target.data.team_id)throw new ForbiddenException('Guruh chatlari faqat guruhlar o‘rtasida yo‘naltiriladi.');
    }else throw new ForbiddenException('Ushbu chatga xabar yo‘naltirish mumkin emas.');
    let forwardedPath:string|null=source.data.file_path??null;
    if(forwardedPath){const extension=forwardedPath.split('.').pop()??'bin',copyPath=user.id+'/'+targetRoomId+'/'+randomUUID()+'.'+extension;const copied=await this.supabase.client.storage.from('chat-media').copy(forwardedPath,copyPath);if(copied.error)throw new Error('Media faylini yo‘naltirish amalga oshmadi.');forwardedPath=copyPath;}
    const inserted=await this.supabase.client.from('chat_messages').insert({room_id:targetRoomId,sender_id:user.id,message_type:source.data.message_type,body:source.data.body,file_path:forwardedPath,forwarded_from_id:source.data.id}).select('id').single();
    if(inserted.error||!inserted.data){if(forwardedPath&&forwardedPath!==source.data.file_path)await this.supabase.client.storage.from('chat-media').remove([forwardedPath]);throw new Error('Xabarni yo‘naltirib bo‘lmadi.');}
    return {success:true,id:inserted.data.id};
  }

  async reportChatMessage(initData:string,messageId:string,reason:string,details=''){
    const user=await this.requireStudent(initData);
    if(!messageId||!reason.trim())throw new BadRequestException('Shikoyat sababini tanlang.');
    const {data:message,error}=await this.supabase.client.from('chat_messages').select('id,room_id,sender_id').eq('id',messageId).maybeSingle();
    if(error||!message)throw new NotFoundException('Xabar topilmadi.');
    const membership=await this.supabase.client.from('chat_members').select('room_id').eq('room_id',message.room_id).eq('user_id',user.id).maybeSingle();
    if(membership.error||!membership.data)throw new ForbiddenException('Bu xabar ustidan shikoyat qilish huquqi yo‘q.');
    const {data,error:insertError}=await this.supabase.client.from('reports').insert({reporter_id:user.id,reported_user_id:message.sender_id,message_id:message.id,reason:reason.trim().slice(0,120),details:String(details).trim().slice(0,1000)||null}).select('id').single();
    if(insertError||!data)throw new Error('Shikoyat yuborilmadi.');
    const admins=await this.supabase.client.from('admin_accounts').select('user_id').eq('status','active');
    if(!admins.error&&admins.data?.length)await this.supabase.client.from('notifications').insert(admins.data.map((x:any)=>({user_id:x.user_id,type:'moderation_report',title:'Yangi chat shikoyati',body:'O‘quvchi chat xabari ustidan shikoyat yubordi.',payload:{reportId:data.id}})));
    return {success:true,id:data.id};
  }

  async blockSocialUser(initData:string,blockedUserId:string){
    const user=await this.requireStudent(initData);
    if(!blockedUserId||blockedUserId===user.id)throw new BadRequestException('Foydalanuvchi tanlanmagan.');
    const target=await this.supabase.client.from('app_users').select('id').eq('id',blockedUserId).eq('registration_status','profile_completed').maybeSingle();
    if(target.error||!target.data)throw new NotFoundException('O‘quvchi topilmadi.');
    const {error}=await this.supabase.client.from('user_blocks').upsert({blocker_id:user.id,blocked_id:blockedUserId},{onConflict:'blocker_id,blocked_id',ignoreDuplicates:true});
    if(error)throw new Error('Foydalanuvchini bloklab bo‘lmadi.');
    return {success:true};
  }

  async unblockSocialUser(initData:string,blockedUserId:string){
    const user=await this.requireStudent(initData);
    const {error}=await this.supabase.client.from('user_blocks').delete().eq('blocker_id',user.id).eq('blocked_id',blockedUserId);
    if(error)throw new Error('Blokdan chiqarish amalga oshmadi.');
    return {success:true};
  }

  async studentPosts(initData:string){
    const user=await this.requireStudent(initData);
    const [postsResult,blocksResult]=await Promise.all([
      this.supabase.client.from('student_posts').select('id,author_id,caption,image_path,created_at').eq('status','published').order('created_at',{ascending:false}).limit(60),
      this.supabase.client.from('user_blocks').select('blocker_id,blocked_id').or('blocker_id.eq.'+user.id+',blocked_id.eq.'+user.id),
    ]);
    if(postsResult.error||blocksResult.error)throw new Error('O‘quvchilar postlarini yuklash amalga oshmadi.');
    const blockedIds=new Set((blocksResult.data??[]).flatMap((x:any)=>[x.blocker_id,x.blocked_id]));blockedIds.delete(user.id);
    const posts=(postsResult.data??[]).filter((x:any)=>!blockedIds.has(x.author_id));
    const authorIds=[...new Set(posts.map((x:any)=>x.author_id))];
    if(!authorIds.length)return [];
    const [usersResult,likesResult,myLikesResult,commentsResult]=await Promise.all([
      this.supabase.client.from('app_users').select('id,first_name,last_name,nickname,class_id').in('id',authorIds),
      this.supabase.client.from('student_post_likes').select('post_id').in('post_id',posts.map((x:any)=>x.id)),
      this.supabase.client.from('student_post_likes').select('post_id').eq('user_id',user.id).in('post_id',posts.map((x:any)=>x.id)),
      this.supabase.client.from('student_post_comments').select('post_id').in('post_id',posts.map((x:any)=>x.id)).is('deleted_at',null),
    ]);
    if(usersResult.error||likesResult.error||myLikesResult.error||commentsResult.error)throw new Error('Postlar statistikalarini yuklash amalga oshmadi.');
    const classIds=[...new Set((usersResult.data??[]).map((x:any)=>x.class_id).filter(Boolean))];
    const classes=classIds.length?await this.supabase.client.from('classes').select('id,name').in('id',classIds):{data:[],error:null};
    if(classes.error)throw new Error('Post mualliflari sinfini yuklash amalga oshmadi.');
    const classMap=new Map((classes.data??[]).map((x:any)=>[x.id,x.name]));
    const userMap=new Map((usersResult.data??[]).map((x:any)=>[x.id,x]));
    const likesMap=new Map<string,number>(),commentsMap=new Map<string,number>();
    for(const x of likesResult.data??[])likesMap.set(x.post_id,(likesMap.get(x.post_id)??0)+1);
    for(const x of commentsResult.data??[])commentsMap.set(x.post_id,(commentsMap.get(x.post_id)??0)+1);
    const liked=new Set((myLikesResult.data??[]).map((x:any)=>x.post_id));
    return await Promise.all(posts.map(async(post:any)=>{
      const author:any=userMap.get(post.author_id),signed=await this.supabase.client.storage.from('student-posts').createSignedUrl(post.image_path,3600);
      return {...post,imageUrl:signed.error?null:signed.data.signedUrl,likedByMe:liked.has(post.id),likesCount:likesMap.get(post.id)??0,commentsCount:commentsMap.get(post.id)??0,
        author:author?{id:author.id,firstName:author.first_name,lastName:author.last_name,nickname:author.nickname,className:classMap.get(author.class_id)??null}:null};
    }));
  }

  async createStudentPost(initData:string,input:{caption?:string;fileBase64?:string;fileName?:string;mimeType?:string}){
    const user=await this.requireStudent(initData),caption=String(input.caption??'').trim();
    const mimeType=String(input.mimeType??''),allowed=['image/jpeg','image/png','image/webp'];
    if(caption.length>500)throw new BadRequestException('Post matni 500 belgidan oshmasligi kerak.');
    if(!allowed.includes(mimeType)||typeof input.fileBase64!=='string'||!input.fileBase64||input.fileBase64.length>12*1024*1024||!/^[A-Za-z0-9+/]+={0,2}$/.test(input.fileBase64))throw new BadRequestException('JPEG, PNG yoki WebP formatidagi rasm tanlang.');
    const bytes=Buffer.from(input.fileBase64,'base64');
    if(!bytes.length||bytes.length>3*1024*1024)throw new BadRequestException('Rasm hajmi 3 MB dan oshmasligi kerak.');
    const isJpeg=bytes.length>3&&bytes[0]===0xff&&bytes[1]===0xd8&&bytes[2]===0xff;
    const isPng=bytes.length>8&&bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
    const isWebp=bytes.length>12&&bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP';
    if((mimeType==='image/jpeg'&&!isJpeg)||(mimeType==='image/png'&&!isPng)||(mimeType==='image/webp'&&!isWebp))throw new BadRequestException('Rasm faylining haqiqiy formati MIME turiga mos emas.');
    const ext=mimeType==='image/jpeg'?'jpg':mimeType==='image/png'?'png':'webp',path=user.id+'/'+randomUUID()+'.'+ext;
    const upload=await this.supabase.client.storage.from('student-posts').upload(path,bytes,{contentType:mimeType,upsert:false});
    if(upload.error)throw new Error('Post rasmini yuklash amalga oshmadi.');
    const inserted=await this.supabase.client.from('student_posts').insert({author_id:user.id,caption,image_path:path}).select('id').single();
    if(inserted.error||!inserted.data){await this.supabase.client.storage.from('student-posts').remove([path]);throw new Error('Postni saqlash amalga oshmadi.');}
    const followers=await this.supabase.client.from('user_follows').select('follower_id').eq('followed_id',user.id);
    if(!followers.error&&followers.data?.length)await this.supabase.client.from('notifications').insert(followers.data.map((x:any)=>({user_id:x.follower_id,type:'student_new_post',title:'Yangi post',body:'Siz kuzatadigan o‘quvchi yangi rasm joyladi.',payload:{postId:inserted.data.id}})));
    return {success:true,id:inserted.data.id};
  }

  async deleteStudentPost(initData:string,postId:string){
    const user=await this.requireStudent(initData);
    const {data,error}=await this.supabase.client.from('student_posts').update({status:'removed',updated_at:new Date().toISOString()}).eq('id',postId).eq('author_id',user.id).select('id').maybeSingle();
    if(error||!data)throw new NotFoundException('Post topilmadi yoki uni o‘chirish mumkin emas.');
    return {success:true,id:data.id};
  }

  async toggleStudentPostLike(initData:string,postId:string){
    const user=await this.requireStudent(initData);
    const {data:post,error:postError}=await this.supabase.client.from('student_posts').select('id,author_id,status').eq('id',postId).eq('status','published').maybeSingle();
    if(postError||!post)throw new NotFoundException('Post topilmadi.');
    const block=await this.supabase.client.from('user_blocks').select('blocker_id').or('and(blocker_id.eq.'+user.id+',blocked_id.eq.'+post.author_id+'),and(blocker_id.eq.'+post.author_id+',blocked_id.eq.'+user.id+')').maybeSingle();
    if(block.error||block.data)throw new ForbiddenException('Bu post bilan o‘zaro aloqa cheklangan.');
    const existing=await this.supabase.client.from('student_post_likes').select('post_id').eq('post_id',postId).eq('user_id',user.id).maybeSingle();
    if(existing.error)throw new Error('Layk holatini tekshirish amalga oshmadi.');
    let liked=false;
    if(existing.data){const removed=await this.supabase.client.from('student_post_likes').delete().eq('post_id',postId).eq('user_id',user.id);if(removed.error)throw new Error('Laykni bekor qilib bo‘lmadi.');}
    else{const added=await this.supabase.client.from('student_post_likes').insert({post_id:postId,user_id:user.id});if(added.error)throw new Error('Layk qo‘yilmadi.');liked=true;if(post.author_id!==user.id){void this.supabase.client.from('notifications').insert({user_id:post.author_id,type:'student_post_like',title:'Postingizga layk bosildi',body:'Bir o‘quvchi postingizga layk bosdi.',payload:{postId}}).then(({error}:any)=>{if(error)console.error('Post like notification failed:',error.message);});}}
    const count=await this.supabase.client.from('student_post_likes').select('post_id',{count:'exact',head:true}).eq('post_id',postId);
    if(count.error)throw new Error('Layklar sonini hisoblash amalga oshmadi.');
    return {postId,liked,likesCount:count.count??0};
  }

  async reportStudentPost(initData:string,postId:string,reason:string,details=''){
    const user=await this.requireStudent(initData);
    if(!postId||!reason.trim())throw new BadRequestException('Shikoyat sababini kiriting.');
    const {data:post,error}=await this.supabase.client.from('student_posts').select('id,author_id').eq('id',postId).eq('status','published').maybeSingle();
    if(error||!post)throw new NotFoundException('Post topilmadi.');
    if(post.author_id===user.id)throw new BadRequestException('O‘z postingiz ustidan shikoyat yuborib bo‘lmaydi.');
    const {data,error:insertError}=await this.supabase.client.from('reports').insert({reporter_id:user.id,reported_user_id:post.author_id,post_id:post.id,reason:reason.trim().slice(0,120),details:String(details).trim().slice(0,1000)||null}).select('id').single();
    if(insertError||!data)throw new Error('Post ustidan shikoyat yuborilmadi.');
    const admins=await this.supabase.client.from('admin_accounts').select('user_id').eq('status','active');
    if(!admins.error&&admins.data?.length)await this.supabase.client.from('notifications').insert(admins.data.map((x:any)=>({user_id:x.user_id,type:'moderation_report',title:'Yangi post shikoyati',body:'O‘quvchi ijtimoiy post ustidan shikoyat yubordi.',payload:{reportId:data.id}})));
    return {success:true,id:data.id};
  }

  async studentPostComments(initData:string,postId:string){
    const user=await this.requireStudent(initData);
    const {data:post,error:postError}=await this.supabase.client.from('student_posts').select('id').eq('id',postId).eq('status','published').maybeSingle();
    if(postError||!post)throw new NotFoundException('Post topilmadi.');
    const postOwner=await this.supabase.client.from('student_posts').select('author_id').eq('id',postId).maybeSingle();
    if(postOwner.error||!postOwner.data)throw new Error('Post ruxsatlarini tekshirish amalga oshmadi.');
    const relationship=await this.supabase.client.from('user_blocks').select('blocker_id').or('and(blocker_id.eq.'+user.id+',blocked_id.eq.'+postOwner.data.author_id+'),and(blocker_id.eq.'+postOwner.data.author_id+',blocked_id.eq.'+user.id+')').maybeSingle();
    if(relationship.error||relationship.data)throw new ForbiddenException('Bu post izohlarini ko‘rish cheklangan.');
    const {data,error}=await this.supabase.client.from('student_post_comments').select('id,user_id,body,created_at').eq('post_id',postId).is('deleted_at',null).order('created_at',{ascending:true}).limit(100);
    if(error)throw new Error('Izohlarni yuklash amalga oshmadi.');
    const ids=[...new Set((data??[]).map((x:any)=>x.user_id))];
    const users=ids.length?await this.supabase.client.from('app_users').select('id,first_name,last_name,nickname').in('id',ids):{data:[],error:null};
    if(users.error)throw new Error('Izoh mualliflarini yuklash amalga oshmadi.');
    const map=new Map((users.data??[]).map((x:any)=>[x.id,x]));
    return (data??[]).map((x:any)=>{const author:any=map.get(x.user_id);return {...x,author:{id:x.user_id,name:[author?.first_name,author?.last_name].filter(Boolean).join(' ')||author?.nickname||'O‘quvchi',nickname:author?.nickname??null},mine:x.user_id===user.id};});
  }

  async addStudentPostComment(initData:string,postId:string,body:string){
    const user=await this.requireStudent(initData),message=String(body??'').trim();
    if(!message||message.length>1000)throw new BadRequestException('Izoh 1–1000 belgi oralig‘ida bo‘lishi kerak.');
    const {data:post,error}=await this.supabase.client.from('student_posts').select('id,author_id').eq('id',postId).eq('status','published').maybeSingle();
    if(error||!post)throw new NotFoundException('Post topilmadi.');
    const block=await this.supabase.client.from('user_blocks').select('blocker_id').or('and(blocker_id.eq.'+user.id+',blocked_id.eq.'+post.author_id+'),and(blocker_id.eq.'+post.author_id+',blocked_id.eq.'+user.id+')').maybeSingle();
    if(block.error||block.data)throw new ForbiddenException('Bu postga izoh yozish cheklangan.');
    const inserted=await this.supabase.client.from('student_post_comments').insert({post_id:postId,user_id:user.id,body:message}).select('id').single();
    if(inserted.error||!inserted.data)throw new Error('Izohni saqlash amalga oshmadi.');
    if(post.author_id!==user.id)await this.supabase.client.from('notifications').insert({user_id:post.author_id,type:'student_post_comment',title:'Postingizga izoh yozildi',body:'Bir o‘quvchi postingizga izoh yozdi.',payload:{postId,commentId:inserted.data.id}});
    return {success:true,id:inserted.data.id};
  }

  async studentNotifications(initData:string){
    const user=await this.requireStudent(initData);
    const {data,error}=await this.supabase.client.from('notifications').select('id,type,title,body,payload,created_at').eq('user_id',user.id).is('read_at',null).order('created_at',{ascending:false}).limit(20);
    if(error)throw new Error('Bildirishnomalarni yuklash amalga oshmadi.');return data??[];
  }
  async markAllStudentNotificationsRead(initData:string){
    const user=await this.requireStudent(initData);
    const {data,error}=await this.supabase.client.from('notifications').update({read_at:new Date().toISOString()}).eq('user_id',user.id).is('read_at',null).select('id');
    if(error)throw new Error('Barcha bildirishnomalarni o‘qilgan deb belgilash amalga oshmadi.');
    return {success:true,markedCount:data?.length??0};
  }

  async markStudentNotificationRead(initData:string,notificationId:string){
    const user=await this.requireStudent(initData);if(!notificationId)throw new BadRequestException('Bildirishnoma tanlanmagan.');
    const {data,error}=await this.supabase.client.from('notifications').update({read_at:new Date().toISOString()}).eq('id',notificationId).eq('user_id',user.id).select('id').maybeSingle();
    if(error||!data)throw new NotFoundException('Bildirishnoma topilmadi.');return{success:true,id:data.id};
  }

  async zakovatOverview(initData:string) {
    const user=await this.requireStudent(initData);
    const enabled=await this.platformFeatureEnabled('zakovat_enabled',true);
    const [optResult,membersResult,invitesResult,competitionsResult]=await Promise.all([
      this.supabase.client.from('zakovat_opt_ins').select('is_active').eq('user_id',user.id).maybeSingle(),
      this.supabase.client.from('zakovat_team_members').select('team_id,member_role,status,joined_at').eq('user_id',user.id).order('joined_at',{ascending:false}),
      this.supabase.client.from('zakovat_team_invitations').select('id,team_id,invited_by,status,created_at').eq('invited_user_id',user.id).eq('status','pending').order('created_at',{ascending:false}),
      this.supabase.client.from('zakovat_competitions').select('id,title,description,status,starts_at,question_count,created_at').in('status',['registration','ready','live','completed']).order('starts_at',{ascending:true}).limit(20),
    ]);
    if(optResult.error||membersResult.error||invitesResult.error||competitionsResult.error) throw new Error('Zakovat ma’lumotlarini yuklash amalga oshmadi.');
    const teamIds=[...new Set((membersResult.data??[]).map((x:any)=>x.team_id))];
    const invitationTeamIds=[...new Set((invitesResult.data??[]).map((x:any)=>x.team_id))];
    const allTeamIds=[...new Set([...teamIds,...invitationTeamIds])];
    const [teamsResult,teamMembersResult,chatRoomsResult]=await Promise.all([
      allTeamIds.length?this.supabase.client.from('zakovat_teams').select('id,name,description,logo_path,captain_user_id,status,admin_note,created_at').in('id',allTeamIds):Promise.resolve({data:[],error:null}),
      allTeamIds.length?this.supabase.client.from('zakovat_team_members').select('team_id,user_id,member_role,status').in('team_id',allTeamIds).eq('status','active'):Promise.resolve({data:[],error:null}),
      allTeamIds.length?this.supabase.client.from('chat_rooms').select('id,team_id').eq('room_type','team').in('team_id',allTeamIds):Promise.resolve({data:[],error:null}),
    ]);
    if(teamsResult.error||teamMembersResult.error||chatRoomsResult.error) throw new Error('Zakovat jamoalari ma’lumotlari yuklanmadi.');
    const memberUserIds=[...new Set((teamMembersResult.data??[]).map((x:any)=>x.user_id))];
    const users=memberUserIds.length?await this.supabase.client.from('app_users').select('id,first_name,last_name,nickname,class_id,last_seen_at').in('id',memberUserIds):{data:[],error:null};
    if(users.error) throw new Error('Jamoa a’zolarini yuklash amalga oshmadi.');
    const classIds=[...new Set((users.data??[]).map((x:any)=>x.class_id).filter(Boolean))];
    const classes=classIds.length?await this.supabase.client.from('classes').select('id,name').in('id',classIds):{data:[],error:null};
    if(classes.error) throw new Error('Jamoa sinflarini yuklash amalga oshmadi.');
    const userMap=new Map((users.data??[]).map((x:any)=>[x.id,x]));
    const classMap=new Map((classes.data??[]).map((x:any)=>[x.id,x.name]));
    const teamMap=new Map((teamsResult.data??[]).map((x:any)=>[x.id,x]));
    const memberMap=new Map<string,any[]>();
    for(const member of teamMembersResult.data??[]){
      const person:any=userMap.get(member.user_id);
      memberMap.set(member.team_id,[...(memberMap.get(member.team_id)??[]),{
        id:member.user_id,role:member.member_role,firstName:person?.first_name??null,
        lastName:person?.last_name??null,nickname:person?.nickname??null,
        className:person?.class_id?classMap.get(person.class_id)??null:null,lastSeenAt:person?.last_seen_at??null,
        name:[person?.first_name,person?.last_name].filter(Boolean).join(' ')||person?.nickname||'O‘quvchi'
      }]);
    }
    const roomMap=new Map((chatRoomsResult.data??[]).map((x:any)=>[x.team_id,x.id]));
    const myTeams=(membersResult.data??[]).map((membership:any)=>{
      const team:any=teamMap.get(membership.team_id);const teamMembers=memberMap.get(membership.team_id)??[];
      return team?{...team,myRole:membership.member_role,memberCount:teamMembers.length,members:teamMembers,chatRoomId:roomMap.get(team.id)??null}:null;
    }).filter(Boolean);
    const pendingInvitations=(invitesResult.data??[]).map((invite:any)=>({id:invite.id,createdAt:invite.created_at,team:teamMap.get(invite.team_id)??null})).filter((x:any)=>x.team);
    const activeTeamIds=myTeams.filter((t:any)=>t.status==='approved').map((t:any)=>t.id);
    const [historyResult,historyCompetitions]=await Promise.all([
      teamIds.length?this.supabase.client.from('zakovat_results').select('competition_id,team_id,place,total_points,stars_per_member,awarded_at').in('team_id',teamIds).order('awarded_at',{ascending:false}).limit(30):Promise.resolve({data:[],error:null}),
      this.supabase.client.from('zakovat_competitions').select('id,title').eq('status','completed').order('finished_at',{ascending:false}).limit(50),
    ]);
    if(historyResult.error||historyCompetitions.error) throw new Error('Zakovat tarixini yuklash amalga oshmadi.');
    const historyTitleMap=new Map((historyCompetitions.data??[]).map((x:any)=>[x.id,x.title]));
    const history=(historyResult.data??[]).map((x:any)=>({...x,competition_title:historyTitleMap.get(x.competition_id)??'Zakovat musobaqasi',team_name:teamMap.get(x.team_id)?.name??'Jamoa'}));
    let live:any=null;
    const liveCompetition=(competitionsResult.data??[]).find((x:any)=>x.status==='live');
    if(liveCompetition&&activeTeamIds.length){
      const {data:participant,error:participantError}=await this.supabase.client.from('zakovat_competition_teams')
        .select('team_id').eq('competition_id',liveCompetition.id).eq('status','joined').in('team_id',activeTeamIds).maybeSingle();
      if(participantError) throw new Error('Jamoangiz musobaqa tarkibini tekshirish amalga oshmadi.');
      if(participant){
        const {data:round,error:roundError}=await this.supabase.client.from('zakovat_question_rounds').select('id,question_id,status,opened_at,deadline_at').eq('competition_id',liveCompetition.id).eq('status','open').maybeSingle();
        if(roundError) throw new Error('Zakovat savolining vaqtini tekshirish amalga oshmadi.');
        if(round){
          const [questionResult,answerResult]=await Promise.all([
            this.supabase.client.from('zakovat_questions').select('id,sort_order,question_text,image_path,time_limit_seconds,points').eq('id',round.question_id).maybeSingle(),
            this.supabase.client.from('zakovat_answers').select('id,submitted_at').eq('question_id',round.question_id).eq('team_id',participant.team_id).maybeSingle(),
          ]);
          if(questionResult.error||answerResult.error) throw new Error('Zakovat savolini yuklash amalga oshmadi.');
          const imagePath=questionResult.data?.image_path??null;
          const imageUrl=imagePath?this.supabase.client.storage.from('zakovat-question-images').getPublicUrl(imagePath).data.publicUrl:null;
          live={competition:liveCompetition,teamId:participant.team_id,round,question:questionResult.data?{...questionResult.data,imageUrl}:null,
            myAnswer:answerResult.data?{id:answerResult.data.id,submittedAt:answerResult.data.submitted_at}:null,
            isCaptain:myTeams.some((t:any)=>t.id===participant.team_id&&t.myRole==='captain')};
        } else live={competition:liveCompetition,teamId:participant.team_id,round:null,question:null,myAnswer:null,isCaptain:myTeams.some((t:any)=>t.id===participant.team_id&&t.myRole==='captain')};
      }
    }
    return {enabled,optedIn:Boolean(optResult.data?.is_active),teams:myTeams,pendingInvitations,
      competitions:competitionsResult.data??[],liveCompetition:live,history};
  }

  async setZakovatOptIn(initData:string,enabled:boolean) {
    const [user,featureEnabled]=await Promise.all([
      this.requireStudent(initData),
      enabled?this.platformFeatureEnabled('zakovat_enabled',true):Promise.resolve(true),
    ]);
    if(!featureEnabled)throw new ForbiddenException('Zakovat qatnashuvi administrator tomonidan vaqtincha to‘xtatilgan.');
    const {error}=await this.supabase.client.from('zakovat_opt_ins').upsert({user_id:user.id,is_active:Boolean(enabled),updated_at:new Date().toISOString()},{onConflict:'user_id'});
    if(error) throw new Error('Zakovat qatnashish holatini saqlab bo‘lmadi.');
    return {success:true,optedIn:Boolean(enabled)};
  }

  async searchZakovatStudents(initData:string,search:string) {
    const user=await this.requireStudent(initData);
    await this.requirePlatformFeature('zakovat_enabled','Zakovat qatnashuvi administrator tomonidan vaqtincha to‘xtatilgan.');
    const term=String(search??'').trim().replace(/[^\p{L}\p{N}_ -]/gu,' ').replace(/\s+/g,' ').slice(0,50);
    if(term.length<2) return [];
    const [optIns,admins]=await Promise.all([
      this.supabase.client.from('zakovat_opt_ins').select('user_id').eq('is_active',true).neq('user_id',user.id).limit(2000),
      this.supabase.client.from('admin_accounts').select('user_id').eq('status','active'),
    ]);
    if(optIns.error||admins.error) throw new Error('Zakovat qatnashchilarini qidirish amalga oshmadi.');
    const optedIds=(optIns.data??[]).map((x:any)=>x.user_id).filter((id:string)=>!(admins.data??[]).some((a:any)=>a.user_id===id));
    if(!optedIds.length) return [];
    const [people,members]=await Promise.all([
      this.supabase.client.from('app_users').select('id,first_name,last_name,nickname,class_id,last_seen_at').in('id',optedIds)
        .eq('registration_status','profile_completed').or('first_name.ilike.%'+term+'%,last_name.ilike.%'+term+'%,nickname.ilike.%'+term+'%').limit(30),
      this.supabase.client.from('zakovat_team_members').select('user_id').eq('status','active').in('user_id',optedIds),
    ]);
    if(people.error||members.error) throw new Error('Qidiruv natijalarini yuklash amalga oshmadi.');
    const busyIds=new Set((members.data??[]).map((x:any)=>x.user_id));
    const classIds=[...new Set((people.data??[]).map((x:any)=>x.class_id).filter(Boolean))];
    const classes=classIds.length?await this.supabase.client.from('classes').select('id,name').in('id',classIds):{data:[],error:null};
    if(classes.error) throw new Error('Sinflarni yuklash amalga oshmadi.');
    const classMap=new Map((classes.data??[]).map((x:any)=>[x.id,x.name]));
    return (people.data??[]).filter((x:any)=>!busyIds.has(x.id)).map((x:any)=>({id:x.id,firstName:x.first_name,lastName:x.last_name,nickname:x.nickname,className:classMap.get(x.class_id)??null,lastSeenAt:x.last_seen_at??null}));
  }

  async createZakovatTeam(initData:string,input:{name?:string;description?:string}) {
    const [user,featureEnabled]=await Promise.all([
      this.requireStudent(initData),
      this.platformFeatureEnabled('zakovat_enabled',true),
    ]);
    if(!featureEnabled)throw new ForbiddenException('Zakovat qatnashuvi administrator tomonidan vaqtincha to‘xtatilgan.');
    const name=String(input.name??'').trim();
    const description=String(input.description??'').trim().slice(0,300);
    if(name.length<3||name.length>40) throw new BadRequestException('Jamoa nomi 3–40 belgi bo‘lishi kerak.');
    const {data,error}=await this.supabase.client.rpc('create_zakovat_team',{
      p_user_id:user.id,
      p_name:name,
      p_description:description||null,
    });
    if(error) {
      const message=String(error.message??'');
      if(message.includes('Avval Zakovat'))throw new BadRequestException(message);
      if(message.includes('boshqa jamoa')||message.includes('band'))throw new ConflictException(message);
      throw new Error(message||'Jamoa yaratilmadi.');
    }
    return data;
  }

  async inviteZakovatMember(initData:string,teamId:string,invitedUserId:string) {
    const user=await this.requireStudent(initData);
    await this.requirePlatformFeature('zakovat_enabled','Zakovat qatnashuvi administrator tomonidan vaqtincha to‘xtatilgan.');
    if(!teamId||!invitedUserId||invitedUserId===user.id) throw new BadRequestException('Taklif ma’lumotlari noto‘g‘ri.');
    const {data:team,error}=await this.supabase.client.from('zakovat_teams').select('id,status,captain_user_id').eq('id',teamId).maybeSingle();
    if(error||!team) throw new NotFoundException('Jamoa topilmadi.');
    if(team.captain_user_id!==user.id||team.status!=='draft') throw new ForbiddenException('Faqat jamoa sardori qoralamadagi jamoaga a’zo taklif qila oladi.');
    const [opt,members,existing,captainOpt]=await Promise.all([
      this.supabase.client.from('zakovat_opt_ins').select('is_active').eq('user_id',invitedUserId).maybeSingle(),
      this.supabase.client.from('zakovat_team_members').select('id').eq('team_id',teamId).eq('status','active'),
      this.supabase.client.from('zakovat_team_members').select('id').eq('user_id',invitedUserId).eq('status','active').maybeSingle(),
      this.supabase.client.from('zakovat_opt_ins').select('is_active').eq('user_id',user.id).maybeSingle(),
    ]);
    if(opt.error||members.error||existing.error||captainOpt.error) throw new Error('Taklif shartlarini tekshirish amalga oshmadi.');
    if(!captainOpt.data?.is_active) throw new BadRequestException('Taklif yuborish uchun Zakovat qatnashish holatini yoqing.');
    if(!opt.data?.is_active) throw new BadRequestException('Bu o‘quvchi Zakovatga qatnashish uchun “+” tugmasini bosmagan.');
    if(existing.data) throw new ConflictException('Bu o‘quvchi boshqa jamoa tarkibida.');
    if((members.data??[]).length>=6) throw new BadRequestException('Jamoada ko‘pi bilan 6 nafar o‘quvchi bo‘lishi mumkin.');
    const {data,error:inviteError}=await this.supabase.client.from('zakovat_team_invitations').insert({team_id:teamId,invited_user_id:invitedUserId,invited_by:user.id,status:'pending'}).select('id,status').single();
    if(inviteError?.code==='23505') throw new ConflictException('Bu o‘quvchiga taklif avval yuborilgan.');
    if(inviteError||!data) throw new Error('Jamoaga taklif yuborilmadi.');
    return {success:true,invitation:data};
  }

  async respondZakovatInvitation(initData:string,invitationId:string,decision:'accept'|'decline') {
    const user=await this.requireStudent(initData);
    if(decision==='accept')await this.requirePlatformFeature('zakovat_enabled','Zakovat qatnashuvi administrator tomonidan vaqtincha to‘xtatilgan.');
    if(!invitationId||!['accept','decline'].includes(decision)) throw new BadRequestException('Taklif javobi noto‘g‘ri.');
    const {data:invite,error}=await this.supabase.client.from('zakovat_team_invitations').select('id,team_id,status').eq('id',invitationId).eq('invited_user_id',user.id).eq('status','pending').maybeSingle();
    if(error||!invite) throw new NotFoundException('Faol taklif topilmadi.');
    if(decision==='decline') {
      const {error:updateError}=await this.supabase.client.from('zakovat_team_invitations').update({status:'declined',responded_at:new Date().toISOString()}).eq('id',invitationId);
      if(updateError) throw new Error('Taklifni rad etib bo‘lmadi.');
      return {success:true,status:'declined'};
    }
    const [team,membership,members,opt]=await Promise.all([
      this.supabase.client.from('zakovat_teams').select('id,status').eq('id',invite.team_id).maybeSingle(),
      this.supabase.client.from('zakovat_team_members').select('id').eq('user_id',user.id).eq('status','active').maybeSingle(),
      this.supabase.client.from('zakovat_team_members').select('id').eq('team_id',invite.team_id).eq('status','active'),
      this.supabase.client.from('zakovat_opt_ins').select('is_active').eq('user_id',user.id).maybeSingle(),
    ]);
    if(team.error||membership.error||members.error||opt.error) throw new Error('Jamoaga qo‘shilish holatini tekshirish amalga oshmadi.');
    if(!opt.data?.is_active) throw new BadRequestException('Taklifni qabul qilish uchun avval Zakovatga qatnashish holatini yoqing.');
    if(!team.data||team.data.status!=='draft') throw new ConflictException('Bu jamoa takliflari yopilgan.');
    if(membership.data) throw new ConflictException('Siz allaqachon boshqa jamoaga a’zosiz.');
    if((members.data??[]).length>=6) throw new ConflictException('Jamoada bo‘sh joy qolmagan.');
    const {error:memberError}=await this.supabase.client.from('zakovat_team_members').insert({team_id:invite.team_id,user_id:user.id,member_role:'member',status:'active'});
    if(memberError?.code==='23505') throw new ConflictException('Siz allaqachon ushbu jamoaga qo‘shilgansiz yoki boshqa jamoaga a’zosiz.');
    if(memberError) throw new Error('Jamoaga qo‘shilish amalga oshmadi.');
    const {error:updateError}=await this.supabase.client.from('zakovat_team_invitations').update({status:'accepted',responded_at:new Date().toISOString()}).eq('id',invitationId).eq('status','pending');
    if(updateError) throw new Error('Taklif holatini yangilash amalga oshmadi.');
    return {success:true,status:'accepted'};
  }

  async submitZakovatTeam(initData:string,teamId:string) {
    const user=await this.requireStudent(initData);
    await this.requirePlatformFeature('zakovat_enabled','Zakovat qatnashuvi administrator tomonidan vaqtincha to‘xtatilgan.');
    const {data:team,error}=await this.supabase.client.from('zakovat_teams').select('id,status,captain_user_id').eq('id',teamId).maybeSingle();
    if(error||!team) throw new NotFoundException('Jamoa topilmadi.');
    if(team.captain_user_id!==user.id||team.status!=='draft') throw new ForbiddenException('Faqat sardor jamoani adminga yubora oladi.');
    const [members,opt]=await Promise.all([
      this.supabase.client.from('zakovat_team_members').select('user_id').eq('team_id',teamId).eq('status','active'),
      this.supabase.client.from('zakovat_opt_ins').select('is_active').eq('user_id',user.id).maybeSingle(),
    ]);
    if(members.error||opt.error) throw new Error('Jamoa tarkibini tekshirish amalga oshmadi.');
    if(!opt.data?.is_active) throw new BadRequestException('Jamoani yuborish uchun Zakovat qatnashish holatini yoqing.');
    if((members.data??[]).length<3||(members.data??[]).length>6) throw new BadRequestException('Jamoa tarkibida 3–6 nafar tasdiqlagan o‘quvchi bo‘lishi kerak.');
    const {data,error:updateError}=await this.supabase.client.from('zakovat_teams').update({status:'pending',updated_at:new Date().toISOString()}).eq('id',teamId).eq('status','draft').select('id,name,status').single();
    if(updateError||!data) throw new Error('Jamoani adminga yuborib bo‘lmadi.');
    return {success:true,team:data};
  }

  async submitZakovatAnswer(initData:string,questionId:string,answerText:string) {
    const user=await this.requireStudent(initData);
    await this.requirePlatformFeature('zakovat_enabled','Zakovat qatnashuvi administrator tomonidan vaqtincha to‘xtatilgan.');
    const {data,error}=await this.supabase.client.rpc('zakovat_submit_answer',{p_user_id:user.id,p_question_id:questionId,p_answer_text:answerText});
    if(error) throw new BadRequestException(error.message||'Javob qabul qilinmadi.');
    return data;
  }

}
