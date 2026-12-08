-- ALU-CHII access per account, set in the Control Panel (Accounts → Can open → ALU-CHII).
-- NULL (default) = the email list in the code (ALU_CHII_USERS); true = may open ALU-CHII; false = may not.
-- Users can read their own profile but not change it. Safe to run again.
alter table public.profiles add column if not exists alu_chii boolean;
