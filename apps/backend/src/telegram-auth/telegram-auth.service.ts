import {BadRequestException,ConflictException,ForbiddenException,Injectable,NotFoundException,UnauthorizedException} from '@nestjs/common';
import {createHmac,timingSafeEqual} from 'node:crypto';
import {SupabaseService} from '../supabase/supabase.service';

type TgUser={id:number;username?:string;language_code?:string};

@Injectable()
export class TelegramAuthService {
  constructor(private readonly supabase:SupabaseService) {}

  private verify(initData:string):TgUser {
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
    return user;
  }

  private async getPrimaryRole(userId:string):Promise<string> {
    const {data:accounts,error:accountsError}=await this.supabase.client.from('admin_accounts')
      .select('role_id').eq('user_id',userId).eq('status','active');
    if(accountsError) throw new Error('Administrator ruxsatlarini tekshirish amalga oshmadi.');
    const roleIds=(accounts??[]).map(account=>account.role_id);
    if(roleIds.length===0) return 'student';
    const {data:roles,error:rolesError}=await this.supabase.client.from('admin_roles')
      .select('code').in('id',roleIds).eq('is_active',true);
    if(rolesError) throw new Error('Administrator rollarini tekshirish amalga oshmadi.');
    const priority=['super_admin','student_manager','content_manager','test_manager','game_manager','moderator'];
    return priority.find(code=>(roles??[]).some(role=>role.code===code))??'student';
  }

  async authenticate(initData:string) {
    const tg=this.verify(initData);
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
    const initialAdminId=process.env.INITIAL_SUPER_ADMIN_TELEGRAM_ID;
    if(initialAdminId && /^\d+$/.test(initialAdminId) && Number(initialAdminId)===tg.id) {
      const {data:superRole,error:roleError}=await this.supabase.client.from('admin_roles')
        .select('id').eq('code','super_admin').eq('is_active',true).maybeSingle();
      if(roleError||!superRole?.id) throw new Error('Boshlang‘ich super admin roli topilmadi.');
      const {error:grantError}=await this.supabase.client.from('admin_accounts').upsert({
        user_id:data.id,role_id:superRole.id,status:'active',approved_at:new Date().toISOString(),
      },{onConflict:'user_id,role_id'});
      if(grantError) throw new Error('Super admin ruxsatini berish amalga oshmadi.');
    }
    const role=await this.getPrimaryRole(data.id);
    return {authenticated:true,user:{id:data.id,firstName:data.first_name,lastName:data.last_name,nickname:data.nickname,classId:data.class_id,registrationStatus:data.registration_status,registrationRejectionReason:data.registration_rejection_reason??null,profileComplete:data.registration_status==='profile_completed',role}};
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
    const tg=this.verify(initData);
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
    if(tgUser.registration_status==='registration_pending') throw new ConflictException('Ro‘yxatdan o‘tish arizangiz administrator tomonidan ko‘rib chiqilmoqda.');
    if(tgUser.registration_status==='restricted'||tgUser.registration_status==='blocked') throw new ForbiddenException('Hisobingizda ro‘yxatdan o‘tish cheklangan. Administrator bilan bog‘laning.');
    const {data:schoolClass}=await this.supabase.client.from('classes').select('id')
      .eq('id',classId).eq('is_active',true).maybeSingle();
    if(!schoolClass) throw new NotFoundException('Tanlangan sinf topilmadi yoki faol emas.');
    const {data,error}=await this.supabase.client.from('app_users').update({
      first_name:firstName,last_name:lastName,nickname,class_id:classId,
      registration_status:'registration_pending',registration_rejection_reason:null,profile_completed_at:null
    }).eq('id',tgUser.id).select('id,first_name,last_name,nickname,class_id,registration_status').single();
    if(error?.code==='23505') throw new ConflictException('Bu nickname band. Boshqasini tanlang.');
    if(error||!data) throw new Error('Profilni saqlash amalga oshmadi.');
    const role=await this.getPrimaryRole(data.id);
    return {success:true,user:{id:data.id,firstName:data.first_name,lastName:data.last_name,nickname:data.nickname,classId:data.class_id,registrationStatus:data.registration_status,profileComplete:false,role}};
  }

  async adminAccessStatus(initData:string) {
    const tg=this.verify(initData);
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
    const tg=this.verify(initData);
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
    const {data:books,error}=await this.supabase.client.from('books')
      .select('id,title,author,description,cover_path,pdf_path,published_at,subjects(name)')
      .eq('status','published').order('published_at',{ascending:false}).limit(100);
    if(error) throw new Error('Kutubxonani yuklash amalga oshmadi.');
    const result=await Promise.all((books??[]).map(async book=>{
      const {data:signed,error:signedError}=await this.supabase.client.storage
        .from('school-books').createSignedUrl(book.pdf_path,3600);
      return {id:book.id,title:book.title,author:book.author,description:book.description,
        coverPath:book.cover_path,subject:book.subjects,pdfUrl:signedError?null:signed?.signedUrl??null};
    }));
    return result;
  }

  async listPublishedTests(initData:string) {
    const auth=await this.authenticate(initData);
    if(auth.user.role==='student'&&!auth.user.profileComplete) throw new ForbiddenException('Avval o‘quvchi arizangiz tasdiqlanishi kerak.');
    let query=this.supabase.client.from('tests')
      .select('id,title,description,difficulty,duration_seconds,reward_stars,subject_id,class_id,available_from,available_until,allow_retry,show_answers_after_finish,subjects(name)')
      .eq('status','published').order('created_at',{ascending:false}).limit(50);
    if(auth.user.classId) query=query.or('class_id.is.null,class_id.eq.'+auth.user.classId);
    else query=query.is('class_id',null);
    const {data,error}=await query;
    if(error) throw new Error('Faol testlarni yuklash amalga oshmadi.');
    const now=Date.now();
    return (data??[]).filter(test=>
      (!test.available_from||new Date(test.available_from).getTime()<=now)&&
      (!test.available_until||new Date(test.available_until).getTime()>=now)
    );
  }

  async startTest(initData:string,testId:string) {
    const auth=await this.authenticate(initData);
    if(auth.user.role!=='student'||!auth.user.profileComplete) throw new ForbiddenException('Tasdiqlangan o‘quvchi hisobi talab qilinadi.');
    if(!testId) throw new BadRequestException('Test tanlanmagan.');
    const {data:test,error:testError}=await this.supabase.client.from('tests')
      .select('id,class_id,allow_retry,available_from,available_until,status')
      .eq('id',testId).eq('status','published').maybeSingle();
    if(testError||!test) throw new NotFoundException('Faol test topilmadi.');
    if(test.class_id&&test.class_id!==auth.user.classId) throw new ForbiddenException('Bu test sizning sinfingiz uchun emas.');
    const now=Date.now();
    if(test.available_from&&new Date(test.available_from).getTime()>now) throw new ForbiddenException('Test hali boshlanmagan.');
    if(test.available_until&&new Date(test.available_until).getTime()<now) throw new ForbiddenException('Test muddati tugagan.');
    const {data:existing,error:existingError}=await this.supabase.client.from('test_attempts')
      .select('id,attempt_number,status').eq('test_id',testId).eq('user_id',auth.user.id)
      .order('attempt_number',{ascending:false}).limit(1).maybeSingle();
    if(existingError) throw new Error('Test urinishlarini tekshirish amalga oshmadi.');
    if(existing?.status==='in_progress') return {attemptId:existing.id,attemptNumber:existing.attempt_number};
    if(existing&& !test.allow_retry) throw new ConflictException('Bu testni avval topshirgansiz. Qayta ishlashga ruxsat berilmagan.');
    const attemptNumber=(existing?.attempt_number??0)+1;
    const {data:attempt,error:insertError}=await this.supabase.client.from('test_attempts')
      .insert({test_id:testId,user_id:auth.user.id,attempt_number:attemptNumber,status:'in_progress'})
      .select('id,attempt_number').single();
    if(insertError||!attempt) throw new Error('Test urinishini boshlash amalga oshmadi.');
    const {data:questions,error:questionsError}=await this.supabase.client.from('test_questions')
      .select('id,question_text,image_path,options,explanation,sort_order')
      .eq('test_id',testId).order('sort_order',{ascending:true});
    if(questionsError||!questions?.length) {
      await this.supabase.client.from('test_attempts').update({status:'abandoned'}).eq('id',attempt.id);
      throw new Error('Test savollarini yuklash amalga oshmadi yoki testda savol yo‘q.');
    }
    return {attemptId:attempt.id,attemptNumber:attempt.attempt_number,questions};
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
    return data;
  }

  async listPublishedNews() {
    const {data,error}=await this.supabase.client.from('news_posts')
      .select('id,title,body,image_paths,published_at')
      .eq('status','published').order('published_at',{ascending:false}).limit(10);
    if(error) throw new Error('Yangiliklarni yuklash amalga oshmadi.');
    return data??[];
  }
}
