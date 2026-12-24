create unique index if not exists admin_access_requests_one_pending_per_user_idx
  on public.admin_access_requests (user_id)
  where status = 'pending';
