-- Aplicada em produção a 2026-12-22. Sem esta tabela, /oferta responde com erro.
-- Códigos da oferta "não pagas a tua refeição" pedidos em /oferta (POST /api/save-lead?task=offer).
-- Para marcar um código como usado:
--   update public.offer_codes set status = 'redeemed', redeemed_at = now(), redeemed_note = 'LB-…' where code = 'LBBQ-XXXXXX';
create table if not exists public.offer_codes (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  campaign text not null,
  email text not null,
  instagram text not null,
  code text not null unique,
  status text not null default 'issued' check (status in ('issued', 'redeemed', 'cancelled')),
  valid_until date not null,
  lang text not null default 'pt',
  email_sent_at timestamptz,
  redeemed_at timestamptz,
  redeemed_note text,
  constraint offer_codes_campaign_email_key unique (campaign, email),
  constraint offer_codes_campaign_instagram_key unique (campaign, instagram)
);
create index if not exists offer_codes_created_at_idx on public.offer_codes (created_at);

-- Só a API (service role) lê e escreve: RLS ligado e sem políticas.
alter table public.offer_codes enable row level security;
