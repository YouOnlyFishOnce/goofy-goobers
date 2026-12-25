-- Goofy Goobers: taskmasters create and edit objectives. A new enum value can't be used in
-- the transaction that adds it, so the policies that use it are in the next migration.

alter type public.app_role add value if not exists 'taskmaster';
