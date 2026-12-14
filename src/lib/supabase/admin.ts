import { createClient } from '@supabase/supabase-js';

/**
 * Klien admin server-side menggunakan SUPABASE_SERVICE_ROLE_KEY.
 * HANYA boleh diimpor di Server Actions / Route Handlers / scripts setelah verifikasi auth & role.
 */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRoleKey) {
    throw new Error(
      'SUPABASE_SERVICE_ROLE_KEY belum dikonfigurasi pada environment server.'
    );
  }

  return createClient(url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
