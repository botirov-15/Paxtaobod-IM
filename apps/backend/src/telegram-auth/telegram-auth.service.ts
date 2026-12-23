import {BadRequestException,ConflictException,Injectable,NotFoundException,UnauthorizedException} from '@nestjs/common';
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
    const secret=createHmac('sha256',token).update('WebAppData').digest();
    const expected=createHmac('sha256',secret).update(check).digest();
    const supplied=Buffer.from(hash,'hex');
    if(supplied.length!==expected.length||!timingSafeEqual(supplied,expected)) throw new UnauthorizedException('Telegram imzosi tasdiqlanmadi.');
    let user:TgUser;
    try { user=JSON.parse(raw) as TgUser; } catch { throw new UnauthorizedException('Telegram foydalanuvchi ma’lumoti noto‘g‘ri.'); }
    if(!Number.isSafeInteger(user.id)||user.id<=0) throw new UnauthorizedException('Telegram ID noto‘g‘ri.');
    return user;
  }

  async authenticate(initData:string) {
    const tg=this.verify(initData);
    const {data:existing,error:lookupError}=await this.supabase.client.from('app_users')
      .select('id,first_name,last_name,nickname,class_id,registration_status')
      .eq('telegram_id',tg.id).maybeSingle();
    if(lookupError) throw new Error('Foydalanuvchi ma’lumotini tekshirish amalga oshmadi.');
    let data=existing;
    if(data) {
      const {data:updated,error}=await this.supabase.client.from('app_users')
        .update({telegram_username:tg.username??null,last_seen_at:new Date().toISOString()})
        .eq('id',data.id).select('id,first_name,last_name,nickname,class_id,registration_status').single();
      if(error||!updated) throw new Error('Foydalanuvchi sessiyasini yangilash amalga oshmadi.');
      data=updated;
    } else {
      const {data:created,error}=await this.supabase.client.from('app_users')
        .insert({telegram_id:tg.id,telegram_username:tg.username??null,registration_status:'telegram_seen',last_seen_at:new Date().toISOString()})
        .select('id,first_name,last_name,nickname,class_id,registration_status').single();
      if(error||!created) throw new Error('Foydalanuvchini ro‘yxatga olish amalga oshmadi.');
      data=created;
    }
    const initialAdminId=process.env.INITIAL_SUPER_ADMIN_TELEGRAM_ID;
    if(initialAdminId && /^\d+$/.test(initialAdminId) && Number(initialAdminId)===tg.id) {
      const {data:superRole}=await this.supabase.client.from('admin_roles').select('id').eq('code','super_admin').eq('is_active',true).single();
      if(superRole?.id) {
        const {data:existingAccount}=await this.supabase.client.from('admin_accounts').select('id').eq('user_id',data.id).maybeSingle();
        if(existingAccount?.id) await this.supabase.client.from('admin_accounts').update({role_id:superRole.id,status:'active',approved_at:new Date().toISOString()}).eq('id',existingAccount.id);
        else await this.supabase.client.from('admin_accounts').insert({user_id:data.id,role_id:superRole.id,status:'active',approved_at:new Date().toISOString()});
      }
    }
    const {data:account}=await this.supabase.client.from('admin_accounts').select('role_id')
      .eq('user_id',data.id).eq('status','active').maybeSingle();
    let role='student';
    if(account?.role_id) {
      const {data:roleRow}=await this.supabase.client.from('admin_roles').select('code')
        .eq('id',account.role_id).eq('is_active',true).maybeSingle();
      if(roleRow?.code) role=roleRow.code;
    }
    return {authenticated:true,user:{id:data.id,firstName:data.first_name,lastName:data.last_name,nickname:data.nickname,classId:data.class_id,registrationStatus:data.registration_status,profileComplete:Boolean(data.first_name&&data.last_name&&data.nickname&&data.class_id),role}};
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
      .select('id,profile_completed_at').eq('telegram_id',tg.id).single();
    if(findError||!tgUser) throw new UnauthorizedException('Avval Telegram orqali tizimga kiring.');
    if(tgUser.profile_completed_at) throw new ConflictException('Profil avval to‘ldirilgan. O‘zgartirish uchun administratorga murojaat qiling.');
    const {data:schoolClass}=await this.supabase.client.from('classes').select('id')
      .eq('id',classId).eq('is_active',true).maybeSingle();
    if(!schoolClass) throw new NotFoundException('Tanlangan sinf topilmadi yoki faol emas.');
    const {data,error}=await this.supabase.client.from('app_users').update({
      first_name:firstName,last_name:lastName,nickname,class_id:classId,
      registration_status:'profile_completed',profile_completed_at:new Date().toISOString()
    }).eq('id',tgUser.id).select('id,first_name,last_name,nickname,class_id,registration_status').single();
    if(error?.code==='23505') throw new ConflictException('Bu nickname band. Boshqasini tanlang.');
    if(error||!data) throw new Error('Profilni saqlash amalga oshmadi.');
    const {data:account}=await this.supabase.client.from('admin_accounts').select('role_id').eq('user_id',data.id).eq('status','active').maybeSingle();
    let role='student';
    if(account?.role_id){const {data:roleRow}=await this.supabase.client.from('admin_roles').select('code').eq('id',account.role_id).eq('is_active',true).maybeSingle();if(roleRow?.code)role=roleRow.code;}
    return {success:true,user:{id:data.id,firstName:data.first_name,lastName:data.last_name,nickname:data.nickname,classId:data.class_id,registrationStatus:data.registration_status,profileComplete:true,role}};
  }
}