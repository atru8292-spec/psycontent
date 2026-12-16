-- 17.12.2026: раздел «О тебе» на экране «Голос» (решения Арины 13.12). НЕ ПРИМЕНЕНА: применяется по ее явному «да».
-- o_sebe_stroka: строка о себе, ставится в подпись слово в слово, в нейросеть не уходит.
-- o_sebe_net: «Не добавлять» строку о себе ни в какие подписи.
-- ne_beru: с кем психолог не работает, чтобы тексты не звали этих людей.
-- Только добавление nullable-колонок: старые профили не меняются. Права: таблица уже под RLS «свой профиль», функций нет.
alter table public.onboarding_profiles add column if not exists o_sebe_stroka text;
alter table public.onboarding_profiles add column if not exists o_sebe_net boolean;
alter table public.onboarding_profiles add column if not exists ne_beru text;
alter table public.onboarding_profiles drop constraint if exists onboarding_profiles_o_sebe_stroka_dlina;
alter table public.onboarding_profiles add constraint onboarding_profiles_o_sebe_stroka_dlina check (o_sebe_stroka is null or char_length(o_sebe_stroka) <= 120);
alter table public.onboarding_profiles drop constraint if exists onboarding_profiles_ne_beru_dlina;
alter table public.onboarding_profiles add constraint onboarding_profiles_ne_beru_dlina check (ne_beru is null or char_length(ne_beru) <= 200);
notify pgrst, 'reload schema';
