import type { Localized } from '../content/schema';

const same = (s: string): Localized => ({ tr: s, en: s });

export const ui = {
  insertCassette: { tr: 'KASET TAK_', en: 'INSERT CASSETTE_' },
  pickTape: { tr: 'bir kaset seç', en: 'pick a tape' },
  play: same('▶ PLAY'),
  close: { tr: 'Kapat', en: 'Close' },
  frame: { tr: 'KARE', en: 'FRAME' },
  musicPrompt: { tr: 'müzik?', en: 'music?' },
  yes: { tr: 'evet', en: 'yes' },
  no: { tr: 'hayır', en: 'no' },
  inProgress: { tr: 'kayıt devam ediyor', en: 'still recording' },
  playOnDesktop: {
    tr: 'Bu kaseti oynatmak için masaüstünden aç (klavye gerekir).',
    en: 'Open on a desktop to play this tape (needs a keyboard).',
  },
  github: same('GitHub'),
  demo: same('Demo'),
  download: { tr: 'İndir', en: 'Download' },
  // The boot-screen wink: one line shown on the first visit. Remove it (and its use in timelines) to drop it.
  bootLine: same('EROL OS v1.0'),
  tvName: same('EROL ÇELİK'),
  tvRole: { tr: 'BİLG. MÜH. · AI/ML', en: 'COMPUTER ENG. · AI/ML' },
  fanNote: {
    tr: 'Hayran yapımıdır, Cartoon Network ile bağlantısı yoktur.',
    en: 'Fan-made, not affiliated with Cartoon Network.',
  },
  about: { tr: 'Hakkımda', en: 'About' },
  contact: { tr: 'İletişim', en: 'Contact' },
  cv: same('CV'),
  cvSoon: { tr: 'yakında', en: 'coming soon' },
  learned: { tr: 'Ne öğrendim', en: 'What I learned' },
  role: { tr: 'Rolüm', en: 'My role' },
  tech: { tr: 'Teknolojiler', en: 'Tech' },
  date: { tr: 'Tarih', en: 'Date' },
  certificates: { tr: 'Sertifikalar', en: 'Certificates' },
  internships: { tr: 'Stajlar', en: 'Internships' },
  /** handwritten tags on the dresser drawers */
  certificatesTag: { tr: 'sertifikalar', en: 'certificates' },
  internshipsTag: { tr: 'stajlar', en: 'internships' },
  /** the crate of tapes that are not on the rug, and its handwritten label */
  moreTapes: { tr: 'Diğer kasetler', en: 'More tapes' },
  moreTapesTag: { tr: 'kasetler', en: 'more tapes' },
  relatedTapes: { tr: 'İlgili kasetler', en: 'Related tapes' },
  todo: { tr: 'Yapılacaklar', en: 'To do' },
  language: { tr: 'Dil / Language', en: 'Language / Dil' },
} satisfies Record<string, Localized>;

export type UiKey = keyof typeof ui;
