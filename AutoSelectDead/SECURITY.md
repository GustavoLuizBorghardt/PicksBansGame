# Security Hardening Plan

This project currently talks to Supabase directly from the browser with a public client key.

That means:

- Users can always inspect the frontend code.
- Users can always open DevTools and change browser-side state.
- Real protection must live in Supabase policies and/or server-side functions.

## What is safe to do now

These changes do not require changing the current frontend flow:

- Add indexes for `draft_rooms.code`, `draft_rooms.spectator_code`, `draft_rooms.blue_player_id`, and `draft_rooms.red_player_id`.
- Keep sensitive authorization decisions out of the UI as much as possible.
- Prepare a future migration path for authenticated requests.

Use [supabase/01_phase1_safe.sql](/c:/Users/gusta/OneDrive/Área%20de%20Trabalho/AutoSelectDead/supabase/01_phase1_safe.sql) for this phase.

## What should not be enabled yet

Do not enable RLS on `public.draft_rooms` with the current client-only architecture unless you also change auth and write policies/functions accordingly.

If you enable RLS now without a proper auth model, the current app may stop being able to:

- create rooms
- join rooms
- update picks and bans
- start or reset drafts

## Real security phase

To make cheating materially harder, the next phase should be:

1. Add Supabase Auth or another real identity model.
2. Enable RLS on `draft_rooms`.
3. Move sensitive actions to Edge Functions or RPC functions.
4. Validate on the server:
   - who can create/join a room
   - who owns blue/red
   - whose turn it is
   - who can start, stop, reset, or advance timeout

## Official references

- Supabase API keys: publishable/anon keys are public by design.
- Supabase RLS: browser safety depends on RLS and policies.
- Supabase Edge Functions: good place for trusted write logic.

Docs:

- https://supabase.com/docs/guides/api/api-keys
- https://supabase.com/docs/guides/database/postgres/row-level-security
- https://supabase.com/docs/guides/functions
