import {BadRequestException,ConflictException,ForbiddenException,Injectable,NotFoundException,UnauthorizedException} from '@nestjs/common';
import {createHmac,timingSafeEqual} from 'node:crypto';
import {SupabaseService} from '../supabase/supabase.service';

type TgUser={id:number;username?:string;language_code?:string};

@Injectable()
export class TelegramAuthService {
  constructor(private readonly supabase:SupabaseService) {}

  private getAdminSessionSecret():Buffer {
    const botToken=process.env.TELEGRAM_BOT_TOKEN;
    if(!botToken) throw new Error('TELEGRAM_BOT_TOKEN backend muhitida sozlanmagan.');
    return createHmac('sha256',botToken).update('Paxtaobod Admin Session v1').digest();
  }

  async adminLogin(initData:string,login:string) {
    const configuredLogin=process.env.ADMIN_LOGIN;
    const sessionSecret=this.getAdminSessionSecret();
    if(!configuredLogin) throw new Error('ADMIN_LOGIN backend muhitida sozlanmagan.');
    const supplied=Buffer.from(typeof login==='string'?login:'','utf8');
    const expected=Buffer.from(configuredLogin,'utf8');
    if(supplied.length!==expected.length||!timingSafeEqual(supplied,expected))
      throw new UnauthorizedException('Login noto‘g‘ri.');
    const auth=await this.authenticate(initData);
    if(auth.user.role==='student') throw new ForbiddenException('Administrator hisobi talab qilinadi.');
    const payload=Buffer.from(JSON.stringify({sub:auth.user.id,exp:Math.floor(Date.now()/1000)+7200})).toString('base64url');
    const signature=createHmac('sha256',sessionSecret).update(payload).digest('base64url');
    return {success:true,token:'adm.'+payload+'.'+signature,expiresIn:7200};
  }

  async verifyAdminSession(token:string) {
    const sessionSecret=this.getAdminSessionSecret();
    const parts=typeof token==='string'?token.split('.'):[];
    if(parts.length!==3||parts[0]!=='adm') throw new UnauthorizedException('Administrator sessiyasi noto‘g‘ri.');
    const expected=createHmac('sha256',sessionSecret).update(parts[1]).digest();
    const supplied=Buffer.from(parts[2],'base64url');
    if(supplied.length!==expected.length||!timingSafeEqual(supplied,expected)) throw new UnauthorizedException('Administrator sessiyasi tasdiqlanmadi.');
    let payload:{sub?:string;exp?:number};
    try { payload=JSON.parse(Buffer.from(parts[1],'base64url').toString('utf8')) as {sub?:string;exp?:number}; }
    catch { throw new UnauthorizedException('Administrator sessiyasi noto‘g‘ri formatda.'); }
    if(typeof payload.sub!=='string'||!payload.sub||typeof payload.exp!=='number'||payload.exp<Math.floor(Date.now()/1000))
      throw new UnauthorizedException('Administrator sessiyasi muddati tugagan. Qayta kiring.');
    const {data:user,error}=await this.supabase.client.from('app_users').select('id').eq('id',payload.sub).maybeSingle();
    if(error||!user) throw new UnauthorizedException('Administrator foydalanuvchisi topilmadi.');
    return {id:user.id,role:'super_admin'};
  }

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
    if(existing?.status==='in_progress') {
      const {data:questions,error:questionsError}=await this.supabase.client.from('test_questions')
        .select('id,question_text,image_path,options,explanation,sort_order')
        .eq('test_id',testId).order('sort_order',{ascending:true});
      if(questionsError||!questions?.length)
        throw new Error('Davom etayotgan test savollarini yuklash amalga oshmadi.');
      return {attemptId:existing.id,attemptNumber:existing.attempt_number,questions};
    }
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


  async listGames(initData:string) {
    const auth=await this.authenticate(initData);
    if(auth.user.role!=='student'||!auth.user.profileComplete) throw new ForbiddenException('Tasdiqlangan o‘quvchi hisobi talab qilinadi.');
    const {data,error}=await this.supabase.client.from('games').select('id,code,title,description,icon_path,reward_config').eq('is_enabled',true).order('title',{ascending:true});
    if(error) throw new Error('O‘yinlar ro‘yxatini yuklash amalga oshmadi.');
    return (data??[]).map(game=>({id:game.id,code:game.code,title:game.title,description:game.description,iconPath:game.icon_path,rewardStars:Number((game.reward_config as any)?.base_stars??10)}));
  }
  async startGame(initData:string,gameId:string) {
    const auth=await this.authenticate(initData);
    if(auth.user.role!=='student'||!auth.user.profileComplete) throw new ForbiddenException('Tasdiqlangan o‘quvchi hisobi talab qilinadi.');
    if(!gameId) throw new BadRequestException('O‘yin tanlanmagan.');
    const {data:game,error}=await this.supabase.client.from('games').select('id,code,title,config').eq('id',gameId).eq('is_enabled',true).maybeSingle();
    if(error||!game) throw new NotFoundException('Faol o‘yin topilmadi.');
    const {data:existingSession,error:existingError}=await this.supabase.client.from('game_sessions')
      .select('id,result').eq('game_id',game.id).eq('created_by',auth.user.id).eq('status','active').maybeSingle();
    if(existingError) throw new Error('Davom etayotgan o‘yin sessiyasini tekshirish amalga oshmadi.');
    if(existingSession?.result?.challenge)
      return {sessionId:existingSession.id,game:{id:game.id,code:game.code,title:game.title},challenge:existingSession.result.challenge};
    const config=game.config as Record<string,any>;
    const challenge:Record<string,any>={type:config.type,instructions:config.instructions??''};
    const answerKey:Record<string,any>={};
    if(config.type==='quiz'||config.type==='math') {
      const questions=Array.isArray(config.questions)?config.questions:[];
      if(questions.length<5) throw new BadRequestException('Bu o‘yin savollari hali tayyor emas.');
      challenge.questions=questions.map((q:any)=>({id:q.id,question:q.question,options:q.options}));
      answerKey.answers=Object.fromEntries(questions.map((q:any)=>[q.id,q.correctIndex]));
      answerKey.explanations=Object.fromEntries(questions.map((q:any)=>[q.id,q.explanation??'']));
    } else if(config.type==='sudoku') {
      if(!Array.isArray(config.puzzle)||!Array.isArray(config.solution)) throw new BadRequestException('Sudoku topshirig‘i sozlanmagan.');
      challenge.puzzle=config.puzzle;answerKey.solution=config.solution;
    } else if(config.type==='word_search') {
      if(!Array.isArray(config.grid)||!Array.isArray(config.words)) throw new BadRequestException('So‘z qidirish topshirig‘i sozlanmagan.');
      challenge.grid=config.grid;challenge.words=config.words;answerKey.words=config.words;
    } else if(config.type==='board_puzzle') {
      if(!Array.isArray(config.board)||!config.answer) throw new BadRequestException('Doskali topshiriq sozlanmagan.');
      challenge.board=config.board;challenge.prompt=config.prompt??'To‘g‘ri katakni tanlang.';answerKey.answer=config.answer;
    } else throw new BadRequestException('O‘yin turi qo‘llab-quvvatlanmaydi.');
    const startedAt=new Date().toISOString();
    const {data:session,error:sessionError}=await this.supabase.client.from('game_sessions').insert({game_id:game.id,created_by:auth.user.id,mode:'solo',status:'active',result:{challenge,answerKey},started_at:startedAt}).select('id').single();
    if(sessionError||!session) throw new Error('O‘yin sessiyasini boshlash amalga oshmadi.');
    const {error:playerError}=await this.supabase.client.from('game_session_players').insert({session_id:session.id,user_id:auth.user.id,player_role:'player',score:0});
    if(playerError){await this.supabase.client.from('game_sessions').delete().eq('id',session.id);throw new Error('O‘yin ishtirokchisini ro‘yxatga olish amalga oshmadi.');}
    return {sessionId:session.id,game:{id:game.id,code:game.code,title:game.title},challenge};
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
    let correct=0,total=1;const review:Record<string,any>={};
    if(challenge.type==='quiz'||challenge.type==='math'){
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
      if(!/^[a-h][1-8]$/.test(chosen))throw new BadRequestException('Doskadagi katak noto‘g‘ri.');
      correct=chosen===key.answer?1:0;total=1;review.correctSquare=key.answer;review.selectedSquare=chosen;
    } else throw new BadRequestException('O‘yin natijasi turi noto‘g‘ri.');
    const score=Math.round(correct/total*100),baseStars=Math.max(0,Math.min(20,Number((game.reward_config as any)?.base_stars??10))),minimumScore=Math.max(0,Math.min(100,Number((game.reward_config as any)?.minimum_score??0))),reward=score>=minimumScore?Math.floor(baseStars*correct/total):0;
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

  async studentProfile(initData:string) {
    const user=await this.requireStudent(initData);
    const userId=user.id;
    const [profileResult,starsResult,attemptsResult,gamesResult,levelsResult,studentsResult,adminResult,allStarsResult,followersResult,followingResult,friendsResult]=await Promise.all([
      this.supabase.client.from('app_users').select('id,first_name,last_name,nickname,class_id,avatar_path,created_at').eq('id',userId).single(),
      this.supabase.client.from('star_transactions').select('id,amount,activity_type,reason,created_at').eq('user_id',userId).order('created_at',{ascending:false}).limit(10000),
      this.supabase.client.from('test_attempts').select('id,test_id,status,score,started_at,finished_at').eq('user_id',userId).order('started_at',{ascending:false}).limit(100),
      this.supabase.client.from('game_sessions').select('id,game_id,status,score,started_at,finished_at').eq('created_by',userId).order('started_at',{ascending:false}).limit(100),
      this.supabase.client.from('levels').select('name,required_stars,sort_order').eq('is_active',true).order('sort_order'),
      this.supabase.client.from('app_users').select('id').eq('registration_status','profile_completed').limit(10000),
      this.supabase.client.from('admin_accounts').select('user_id').eq('status','active').limit(1000),
      this.supabase.client.from('star_transactions').select('user_id,amount').limit(50000),
      this.supabase.client.from('user_follows').select('follower_id',{count:'exact',head:true}).eq('followed_id',userId),
      this.supabase.client.from('user_follows').select('followed_id',{count:'exact',head:true}).eq('follower_id',userId),
      this.supabase.client.from('friend_requests').select('id',{count:'exact',head:true}).eq('status','accepted').or('sender_id.eq.'+userId+',receiver_id.eq.'+userId),
    ]);
    if(profileResult.error||!profileResult.data||starsResult.error||attemptsResult.error||gamesResult.error||levelsResult.error||studentsResult.error||adminResult.error||allStarsResult.error||followersResult.error||followingResult.error||friendsResult.error)
      throw new Error('Profil statistikalarini yuklash amalga oshmadi.');
    const profile=profileResult.data;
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
    const adminIds=new Set((adminResult.data??[]).map((x:any)=>x.user_id));
    const studentIds=new Set((studentsResult.data??[]).map((x:any)=>x.id).filter((id:string)=>!adminIds.has(id)));
    studentIds.add(userId);
    const totals=new Map<string,number>();
    for(const row of allStarsResult.data??[]) if(studentIds.has(row.user_id)) totals.set(row.user_id,(totals.get(row.user_id)??0)+Number(row.amount||0));
    const totalStars=totals.get(userId)??0;
    const schoolRank=1+[...totals.entries()].filter(([id,score])=>id!==userId&&score>totalStars).length;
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
      profile:{id:profile.id,firstName:profile.first_name,lastName:profile.last_name,nickname:profile.nickname,className:classResult.data?.name??null,avatarPath:profile.avatar_path,joinedAt:profile.created_at},
      totalStars,schoolRank,totalStudents:studentIds.size,
      level:{name:currentLevel.name,requiredStars:Number(currentLevel.required_stars),nextName:nextLevel?.name??null,nextStars:nextLevel?Number(nextLevel.required_stars):null,progress:levelProgress,starsRemaining:nextLevel?Math.max(0,Number(nextLevel.required_stars)-totalStars):0},
      levelPath:levels.map((level:any)=>({name:level.name,requiredStars:Number(level.required_stars),unlocked:totalStars>=Number(level.required_stars)})),
      followers:followersResult.count??0,following:followingResult.count??0,friends:friendsResult.count??0,
      tests:{completed:attempts.filter((x:any)=>x.finished_at||x.status==='completed').length,inProgress:attempts.filter((x:any)=>x.status==='in_progress'&&!x.finished_at).map((x:any)=>({id:x.id,title:testNames.get(x.test_id)??'Test',startedAt:x.started_at,score:Number(x.score||0)}))},
      games:{completed:games.filter((x:any)=>x.status==='completed').length,inProgress:games.filter((x:any)=>x.status==='active'||x.status==='waiting').map((x:any)=>({id:x.id,title:gameNames.get(x.game_id)??'O‘yin',startedAt:x.started_at,score:Number(x.score||0)}))},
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
    const [usersResult,membersResult]=await Promise.all([
      relatedIds.length?this.supabase.client.from('app_users').select('id,first_name,last_name,nickname,class_id,last_seen_at').in('id',relatedIds):Promise.resolve({data:[],error:null}),
      this.supabase.client.from('chat_members').select('room_id,last_read_at').eq('user_id',userId),
    ]);
    if(usersResult.error||membersResult.error) throw new Error('Ijtimoiy profil ma’lumotlarini yuklash amalga oshmadi.');
    const users=usersResult.data??[];
    const classIds=[...new Set(users.map((x:any)=>x.class_id).filter(Boolean))];
    const classesResult=classIds.length?await this.supabase.client.from('classes').select('id,name').in('id',classIds):{data:[],error:null};
    if(classesResult.error) throw new Error('Sinflar ro‘yxatini yuklash amalga oshmadi.');
    const classMap=new Map((classesResult.data??[]).map((x:any)=>[x.id,x.name]));
    const userMap=new Map(users.map((x:any)=>[x.id,{id:x.id,firstName:x.first_name,lastName:x.last_name,nickname:x.nickname,className:classMap.get(x.class_id)??null,lastSeenAt:x.last_seen_at}]));
    const publicUser=(id:string)=>userMap.get(id)??{id,firstName:null,lastName:null,nickname:null,className:null,lastSeenAt:null};
    const friends=(requests??[]).filter((x:any)=>x.status==='accepted').map((x:any)=>publicUser(x.sender_id===userId?x.receiver_id:x.sender_id));
    const incoming=(requests??[]).filter((x:any)=>x.status==='pending'&&x.receiver_id===userId).map((x:any)=>({...x,user:publicUser(x.sender_id)}));
    const outgoing=(requests??[]).filter((x:any)=>x.status==='pending'&&x.sender_id===userId).map((x:any)=>({...x,user:publicUser(x.receiver_id)}));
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
        return {id:room.id,user:other?userMap.get(other.user_id)??publicUser(other.user_id):null,lastMessage:last?{body:last.body,messageType:last.message_type,createdAt:last.created_at,senderId:last.sender_id}:null,unread};
      }).sort((a:any,b:any)=>new Date(b.lastMessage?.createdAt??0).getTime()-new Date(a.lastMessage?.createdAt??0).getTime());
    }
    return {friends,incoming,outgoing,chats};
  }

  async searchSocialStudents(initData:string,search:string) {
    const user=await this.requireStudent(initData);
    const term=String(search??'').trim().replace(/[^a-zA-Z0-9_ -]/g,' ').replace(/\s+/g,' ').slice(0,50);
    if(term.length<2) return [];
    const {data:adminAccounts,error:adminError}=await this.supabase.client.from('admin_accounts').select('user_id').eq('status','active');
    if(adminError) throw new Error('Foydalanuvchi qidiruvi amalga oshmadi.');
    const adminIds=(adminAccounts??[]).map((x:any)=>x.user_id);
    let query=this.supabase.client.from('app_users').select('id,first_name,last_name,nickname,class_id')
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
    const [friendsResult,incomingResult,outgoingResult]=ids.length?await Promise.all([
      this.supabase.client.from('friend_requests').select('sender_id,receiver_id,status').eq('status','accepted').or('sender_id.in.('+ids.join(',')+'),receiver_id.in.('+ids.join(',')+')'),
      this.supabase.client.from('friend_requests').select('sender_id,receiver_id,status').eq('status','pending').eq('receiver_id',user.id).in('sender_id',ids),
      this.supabase.client.from('friend_requests').select('sender_id,receiver_id,status').eq('status','pending').eq('sender_id',user.id).in('receiver_id',ids),
    ]):[{data:[],error:null},{data:[],error:null},{data:[],error:null}];
    const statusFor=(id:string)=>{
      if((friendsResult.data??[]).some((x:any)=>(x.sender_id===user.id&&x.receiver_id===id)||(x.sender_id===id&&x.receiver_id===user.id))) return 'friend';
      if((incomingResult.data??[]).some((x:any)=>x.sender_id===id)) return 'incoming';
      if((outgoingResult.data??[]).some((x:any)=>x.receiver_id===id)) return 'sent';
      return 'none';
    };
    return (data??[]).map((x:any)=>({id:x.id,firstName:x.first_name,lastName:x.last_name,nickname:x.nickname,className:classMap.get(x.class_id)??null,relationship:statusFor(x.id)}));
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
    if(outgoing.data?.status==='accepted'||incoming.data?.status==='accepted') return {success:true,status:'accepted'};
    if(incoming.data?.status==='pending'){
      const {error}=await this.supabase.client.from('friend_requests').update({status:'accepted',responded_at:new Date().toISOString()}).eq('id',incoming.data.id);
      if(error) throw new Error('Qarshi taklifni tasdiqlash amalga oshmadi.');
      const {error:chatError}=await this.supabase.client.rpc('open_direct_chat',{p_user_a:user.id,p_user_b:receiverId});
      if(chatError) throw new Error('Do‘stlik tasdiqlandi, lekin chat yaratilmadi.');
      return {success:true,status:'accepted'};
    }
    if(outgoing.data?.status==='pending') return {success:true,status:'pending'};
    const {error}=await this.supabase.client.from('friend_requests').insert({sender_id:user.id,receiver_id:receiverId,status:'pending'});
    if(error?.code==='23505') throw new ConflictException('Do‘stlik so‘rovi allaqachon yuborilgan.');
    if(error) throw new Error('Do‘stlik so‘rovini yuborish amalga oshmadi.');
    return {success:true,status:'pending'};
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

  async openSocialChat(initData:string,friendId:string) {
    const user=await this.requireStudent(initData);
    if(!friendId||friendId===user.id) throw new BadRequestException('Chat ishtirokchisi noto‘g‘ri.');
    const {data,error}=await this.supabase.client.from('friend_requests').select('id')
      .eq('status','accepted').or('and(sender_id.eq.'+user.id+',receiver_id.eq.'+friendId+'),and(sender_id.eq.'+friendId+',receiver_id.eq.'+user.id+')').maybeSingle();
    if(error||!data) throw new ForbiddenException('Chat ochish uchun avval do‘stlikni tasdiqlang.');
    const {data:roomId,error:roomError}=await this.supabase.client.rpc('open_direct_chat',{p_user_a:user.id,p_user_b:friendId});
    if(roomError||!roomId) throw new Error('Chat yaratilmadi.');
    return {roomId};
  }

  async chatMessages(initData:string,roomId:string) {
    const user=await this.requireStudent(initData);
    const {data:membership,error:memberError}=await this.supabase.client.from('chat_members').select('room_id')
      .eq('room_id',roomId).eq('user_id',user.id).maybeSingle();
    if(memberError||!membership) throw new ForbiddenException('Bu chatga kirish huquqi yo‘q.');
    const {data,error}=await this.supabase.client.from('chat_messages')
      .select('id,sender_id,message_type,body,created_at,edited_at,deleted_at')
      .eq('room_id',roomId).order('created_at',{ascending:false}).limit(100);
    if(error) throw new Error('Xabarlarni yuklash amalga oshmadi.');
    await this.supabase.client.from('chat_members').update({last_read_at:new Date().toISOString()}).eq('room_id',roomId).eq('user_id',user.id);
    const senderIds=[...new Set((data??[]).map((x:any)=>x.sender_id))];
    const senders=senderIds.length?await this.supabase.client.from('app_users').select('id,first_name,last_name,nickname').in('id',senderIds):{data:[],error:null};
    if(senders.error) throw new Error('Xabar mualliflarini yuklash amalga oshmadi.');
    const senderMap=new Map((senders.data??[]).map((x:any)=>[x.id,{name:[x.first_name,x.last_name].filter(Boolean).join(' '),nickname:x.nickname}]));
    return (data??[]).reverse().map((x:any)=>({...x,sender:senderMap.get(x.sender_id)??null,body:x.deleted_at?'Xabar o‘chirildi':x.body}));
  }

  async sendChatMessage(initData:string,roomId:string,body:string) {
    const user=await this.requireStudent(initData);
    const message=String(body??'').trim();
    if(!roomId||!message||message.length>2000) throw new BadRequestException('Xabar 1–2000 belgi oralig‘ida bo‘lishi kerak.');
    const [membership,room]=await Promise.all([
      this.supabase.client.from('chat_members').select('room_id').eq('room_id',roomId).eq('user_id',user.id).maybeSingle(),
      this.supabase.client.from('chat_rooms').select('id,room_type').eq('id',roomId).maybeSingle(),
    ]);
    if(membership.error||!membership.data||room.error||!room.data||room.data.room_type!=='direct')
      throw new ForbiddenException('Bu chatga xabar yuborish huquqi yo‘q.');
    const {data:members,error:membersError}=await this.supabase.client.from('chat_members').select('user_id').eq('room_id',roomId);
    if(membersError||!members||members.length!==2) throw new ForbiddenException('Shaxsiy chat tarkibi noto‘g‘ri.');
    const otherId=members.find((x:any)=>x.user_id!==user.id)?.user_id;
    const {data:friend,error:friendError}=await this.supabase.client.from('friend_requests').select('id')
      .eq('status','accepted').or('and(sender_id.eq.'+user.id+',receiver_id.eq.'+otherId+'),and(sender_id.eq.'+otherId+',receiver_id.eq.'+user.id+')').maybeSingle();
    if(friendError||!friend) throw new ForbiddenException('Faqat tasdiqlangan do‘stga xabar yuborish mumkin.');
    const {data,error}=await this.supabase.client.from('chat_messages').insert({room_id:roomId,sender_id:user.id,message_type:'text',body:message})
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
    const [starsResult,testsResult,studentsResult,adminsResult,weekStarsResult]=await Promise.all([
      this.supabase.client.from('star_transactions').select('amount').eq('user_id',userId).limit(10000),
      this.supabase.client.from('test_attempts').select('id',{count:'exact',head:true}).eq('user_id',userId).not('finished_at','is',null),
      this.supabase.client.from('app_users').select('id').eq('registration_status','profile_completed').limit(5000),
      this.supabase.client.from('admin_accounts').select('user_id').eq('status','active').limit(1000),
      this.supabase.client.from('star_transactions').select('user_id,amount').gte('created_at',weekStart).limit(10000),
    ]);
    if(starsResult.error||testsResult.error||studentsResult.error||adminsResult.error||weekStarsResult.error)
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
    return {stars:totalStars,completedTests:testsResult.count??0,weeklyRank:rankIndex>=0?rankIndex+1:null,weeklyParticipants:ranked.length};
  }

  async listPublishedNews() {
    const {data,error}=await this.supabase.client.from('news_posts')
      .select('id,title,body,image_paths,published_at')
      .eq('status','published').order('published_at',{ascending:false}).limit(10);
    if(error) throw new Error('Yangiliklarni yuklash amalga oshmadi.');
    return data??[];
  }
}
