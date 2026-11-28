# Supabase setup

1. In Supabase, open **SQL Editor** and run `supabase/001_schema.sql`, then `supabase/002_save_content.sql`.
   If you already ran the earlier `schema.sql`, run only `002`.
2. **Turn off public sign-ups:** Authentication > Sign In / Providers > turn off "Allow new users to sign up".
3. **Add teachers** (after step 1): Authentication > Users > Add user > Create new user (tick auto-confirm).
4. Set each teacher's name in the SQL Editor:

       update public.profiles
       set name = 'Elena Reyes', initials = 'ER', department = 'Natural Sciences', school_name = 'Oakhaven Academy'
       where email = 'teacher@school.edu';

5. Copy `.env.example` to `.env` and fill in `SUPABASE_URL`, `SUPABASE_ANON_KEY` (anon or publishable key)
   and `GEMINI_API_KEY`. Never commit `.env`, and never use the service_role / secret key.
6. `npm install`, then `npm run dev`.

When you deploy, set `NODE_ENV=production`, run `npm run build` first, and serve over HTTPS.
