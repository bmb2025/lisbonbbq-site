-- Versão pós-evento da página /e/:slug (components/EventPageView.tsx, EventPast).
-- Todas opcionais: sem valor, a página usa a foto de capa normal, um agradecimento
-- genérico e o código de desconto próprio do evento.
alter table public.events
  add column if not exists past_image_url text,   -- foto do dia para o topo da página
  add column if not exists past_message text,     -- agradecimento à medida do cliente
  add column if not exists offer_url text;        -- ex.: '/oferta' (substitui o código do evento)

update public.events set
  past_image_url = 'https://mlqdpjiolbyewcumvajn.supabase.co/storage/v1/object/public/lisbonbbq-media/Fotos/Newsletters/abc-sroc-18-dez-cover.jpg',
  past_message = 'Foi um gosto enorme receber a equipa da ABC-MCB na Tapadinha, com grelha acesa, boa cerveja e ainda melhor companhia.',
  offer_url = '/oferta'
where slug = 'abc-sroc-18-dez';
