import { Injectable, OnModuleInit } from '@nestjs/common';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

function getCredentialType(key: string): { type: string; role?: string } {
  if (key.startsWith('sb_secret_')) return { type: 'secret-api-key' };
  if (key.startsWith('sb_publishable_')) return { type: 'publishable-api-key', role: 'anon' };

  const parts = key.split('.');
  if (parts.length === 3) {
    try {
      const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')) as { role?: string };
      return { type: 'legacy-jwt', role: payload.role };
    } catch {
      return { type: 'unrecognized' };
    }
  }
  return { type: 'unrecognized' };
}

@Injectable()
export class SupabaseService implements OnModuleInit {
  client!: SupabaseClient;

  onModuleInit() {
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!url || !key) {
      throw new Error('SUPABASE_URL va backend uchun SUPABASE_SECRET_KEY sozlanishi kerak.');
    }

    const credential = getCredentialType(key);
    if (credential.role === 'anon' || credential.type === 'publishable-api-key') {
      throw new Error('Supabase backend kaliti noto‘g‘ri: publishable/anon kalit berilgan. Backend uchun sb_secret_ yoki service_role kalitini kiriting.');
    }
    if (credential.type === 'unrecognized' || (credential.type === 'legacy-jwt' && credential.role !== 'service_role')) {
      throw new Error('Supabase backend kalit turi aniqlanmadi yoki service_role emas. Vercel muhit o‘zgaruvchisini tekshiring.');
    }

    // Log only the credential class, never the key or any part of its value.
    console.info('Supabase backend credential type:', credential.type);
    this.client = createClient(url, key, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
        detectSessionInUrl: false,
      },
    });
  }
}