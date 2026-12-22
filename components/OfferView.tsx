import React, { useEffect, useRef, useState } from 'react';
import { Instagram, Loader2, MailCheck } from 'lucide-react';
import { track } from '../services/analytics';

// Página de destino do botão "RECEBE CÓDIGO OFERTA" das newsletters pós-evento.
// O código é gerado e enviado por email em api/save-lead.ts (task=offer). A API
// do Instagram não permite confirmar se alguém segue uma conta, por isso pedimos
// o nome de utilizador e a equipa confirma quando o código é usado.

type Lang = 'pt' | 'en';

const COPY = {
  pt: {
    tag: 'Oferta para quem esteve connosco',
    h1: 'O próximo organizas tu. A tua refeição pagamos nós.',
    intro: 'Marca o próximo churrasco da tua equipa, família ou amigos até final de 2027 e a tua refeição é oferta.',
    s1: 'Segue-nos no Instagram',
    s1cta: 'Seguir @lisbonbbq',
    s2: 'Recebe o código por email',
    ig: 'O teu utilizador do Instagram',
    igPh: '@utilizador',
    email: 'O teu email',
    emailPh: 'nome@email.pt',
    follows: 'Já sigo @lisbonbbq no Instagram',
    submit: 'Quero o meu código',
    sending: 'A enviar…',
    terms: 'Válido para 1 refeição, em eventos realizados até 31 de dezembro de 2027. Um código por pessoa e por evento. Confirmamos que segues @lisbonbbq quando usares o código.',
    privacy: 'Usamos estes dados só para te enviar o código e validar a oferta.',
    privacyLink: 'Política de privacidade',
    okTitle: 'Vê o teu email',
    okBody: 'Enviámos o código para',
    okSpam: 'Se não chegar em poucos minutos, procura na pasta de spam.',
    okCta: 'Pedir orçamento',
    again: 'Usar outro email',
    err: {
      invalid_email: 'Confirma o email: parece incompleto.',
      invalid_instagram: 'Confirma o utilizador do Instagram: só letras, números, pontos e _.',
      must_follow: 'Para receberes o código, segue @lisbonbbq e marca a caixa.',
      instagram_used: 'Esta conta de Instagram já pediu um código com outro email. Se não foste tu, escreve para pitmasters@lisbonbbq.pt.',
      already_used: 'O código deste email já foi usado.',
      default: 'Não conseguimos enviar o código. Tenta outra vez daqui a pouco ou escreve para pitmasters@lisbonbbq.pt.',
    } as Record<string, string>,
  },
  en: {
    tag: 'For those who joined us',
    h1: 'You organise the next one. Your meal is on us.',
    intro: 'Book the next barbecue for your team, family or friends by the end of 2027 and your own meal is free.',
    s1: 'Follow us on Instagram',
    s1cta: 'Follow @lisbonbbq',
    s2: 'Get your code by email',
    ig: 'Your Instagram username',
    igPh: '@yourname',
    email: 'Your email',
    emailPh: 'name@email.com',
    follows: 'I follow @lisbonbbq on Instagram',
    submit: 'Send me my code',
    sending: 'Sending…',
    terms: 'Valid for 1 meal, on events held by 31 December 2027. One code per person and per event. We check that you follow @lisbonbbq when you use the code.',
    privacy: 'We only use these details to send your code and validate the offer.',
    privacyLink: 'Privacy policy',
    okTitle: 'Check your email',
    okBody: 'We sent the code to',
    okSpam: "If it doesn't arrive within a few minutes, check your spam folder.",
    okCta: 'Request a quote',
    again: 'Use another email',
    err: {
      invalid_email: 'Check your email: it looks incomplete.',
      invalid_instagram: 'Check your Instagram username: only letters, numbers, dots and _.',
      must_follow: 'To get the code, follow @lisbonbbq and tick the box.',
      instagram_used: "This Instagram account already requested a code with another email. If that wasn't you, write to pitmasters@lisbonbbq.pt.",
      already_used: 'The code for this email has already been used.',
      default: "We couldn't send the code. Try again shortly or write to pitmasters@lisbonbbq.pt.",
    } as Record<string, string>,
  },
};

const field = 'w-full border-4 border-bbq-black bg-white px-4 py-3 text-lg font-medium placeholder:text-gray-500 focus:outline-none focus:ring-4 focus:ring-bbq-yellow';
const stepNo = 'shrink-0 w-10 h-10 bg-bbq-black text-bbq-yellow font-black text-xl flex items-center justify-center';

export const OfferView: React.FC<{ lang: Lang }> = ({ lang }) => {
  const t = COPY[lang];
  // Email de quem clicou na newsletter (posto por index.html). Continua editável:
  // quem recebeu o email reencaminhado troca pelo seu.
  const [email, setEmail] = useState<string>(() => (window as any).lbbqOfferEmail || '');
  const [instagram, setInstagram] = useState('');
  const [follows, setFollows] = useState(false);
  const [website, setWebsite] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'done'>('idle');
  const [error, setError] = useState<string | null>(null);

  // No telemóvel o formulário é mais alto do que a confirmação: sem isto, quem
  // submete fica a olhar para o rodapé.
  const doneRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (state !== 'done') return;
    doneRef.current?.focus({ preventScroll: true });
    doneRef.current?.scrollIntoView({ block: 'center' });
  }, [state]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (state === 'sending') return;
    if (!follows) return setError('must_follow');
    setError(null);
    setState('sending');
    try {
      const r = await fetch('/api/save-lead?task=offer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, instagram, follows, lang, website }),
      });
      if (!r.ok) {
        const body = await r.json().catch(() => ({}));
        setError(body.error || 'default');
        return setState('idle');
      }
      track('offer_code_requested');
      setState('done');
    } catch {
      setError('default');
      setState('idle');
    }
  };

  return (
    <main className="bg-bbq-cream">
      <div className="max-w-6xl mx-auto px-4 py-10 md:py-20 grid lg:grid-cols-2 gap-10 lg:gap-16 items-start">
        <div>
          <p className="inline-block bg-bbq-red text-white font-black uppercase text-sm px-4 py-2 mb-6">{t.tag}</p>
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black uppercase tracking-tighter leading-[1.2] text-balance mb-6">{t.h1}</h1>
          <p className="text-lg md:text-xl font-medium max-w-xl">{t.intro}</p>
        </div>

        <div className="border-4 border-bbq-black bg-white shadow-hard p-6 md:p-8">
          {state === 'done' ? (
            <div role="status" ref={doneRef} tabIndex={-1} className="outline-none">
              <MailCheck className="w-14 h-14 text-bbq-red mb-4" aria-hidden />
              <h2 className="text-3xl font-black uppercase tracking-tighter mb-3">{t.okTitle}</h2>
              <p className="text-lg mb-2">{t.okBody} <strong className="break-all">{email.trim()}</strong>.</p>
              <p className="mb-6">{t.okSpam}</p>
              <div className="flex flex-wrap items-center gap-5">
                <a href={lang === 'en' ? '/?lang=en' : '/'} className="bg-bbq-red text-white px-6 py-4 font-black uppercase border-4 border-bbq-black shadow-hard hover:bg-bbq-black transition-colors">{t.okCta}</a>
                <button type="button" onClick={() => setState('idle')} className="font-bold underline underline-offset-4 hover:text-bbq-red">{t.again}</button>
              </div>
            </div>
          ) : (
            <form onSubmit={submit} noValidate>
              <div className="flex items-center gap-4 mb-4">
                <span className={stepNo} aria-hidden>1</span>
                <h2 className="text-xl md:text-2xl font-black uppercase tracking-tight leading-tight">{t.s1}</h2>
              </div>
              <a
                href="https://www.instagram.com/lisbonbbq/" target="_blank" rel="noopener noreferrer"
                onClick={() => track('offer_instagram_clicked')}
                className="flex items-center justify-center gap-3 bg-bbq-yellow text-bbq-black px-6 py-4 font-black uppercase border-4 border-bbq-black shadow-hard-sm hover:bg-bbq-black hover:text-bbq-yellow transition-colors"
              >
                <Instagram size={22} aria-hidden /> {t.s1cta}
              </a>

              <div className="flex items-center gap-4 mt-8 mb-4">
                <span className={stepNo} aria-hidden>2</span>
                <h2 className="text-xl md:text-2xl font-black uppercase tracking-tight leading-tight">{t.s2}</h2>
              </div>
              <label htmlFor="offer-ig" className="block font-bold mb-1">{t.ig}</label>
              <input id="offer-ig" className={field} value={instagram} onChange={(e) => setInstagram(e.target.value)} placeholder={t.igPh} autoCapitalize="none" autoCorrect="off" spellCheck={false} aria-invalid={error === 'invalid_instagram'} />
              <label htmlFor="offer-email" className="block font-bold mt-4 mb-1">{t.email}</label>
              <input id="offer-email" type="email" autoComplete="email" className={field} value={email} onChange={(e) => setEmail(e.target.value)} placeholder={t.emailPh} aria-invalid={error === 'invalid_email'} />
              <input type="text" name="website" value={website} onChange={(e) => setWebsite(e.target.value)} tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />
              <label className="flex items-center gap-3 mt-5 font-bold cursor-pointer">
                <input type="checkbox" checked={follows} onChange={(e) => setFollows(e.target.checked)} className="w-6 h-6 shrink-0 accent-bbq-red" />
                {t.follows}
              </label>
              {error && <p role="alert" className="mt-5 border-l-4 border-bbq-red bg-bbq-cream px-4 py-3 font-bold">{t.err[error] || t.err.default}</p>}
              <button type="submit" disabled={state === 'sending'} className="mt-6 w-full flex items-center justify-center gap-3 bg-bbq-red text-white px-6 py-4 text-lg font-black uppercase border-4 border-bbq-black shadow-hard hover:bg-bbq-black transition-colors disabled:opacity-70">
                {state === 'sending' && <Loader2 className="animate-spin" size={20} aria-hidden />}
                {state === 'sending' ? t.sending : t.submit}
              </button>
              <p className="mt-6 text-sm text-gray-700">{t.terms}</p>
              <p className="mt-2 text-sm text-gray-700">{t.privacy} <a href="/privacy" className="underline hover:text-bbq-red">{t.privacyLink}</a></p>
            </form>
          )}
        </div>
      </div>
    </main>
  );
};
