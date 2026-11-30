import React, { useEffect } from 'react';
import { ArrowLeft, Heart } from 'lucide-react';
import { LEGAL_DOCUMENTS, type LegalDocument } from '../../data/legalText';
import { LegalDocumentView } from './LegalDocumentView';

/** /rieng-tu and /dieu-khoan: the same text on a page of its own, to share as a link. */
export const LegalPage: React.FC<{ document: LegalDocument }> = ({ document }) => {
  useEffect(() => {
    const before = globalThis.document.title;
    globalThis.document.title = `${document.title} · Truth or Dare cho cặp đôi`;
    return () => { globalThis.document.title = before; };
  }, [document]);

  const others = LEGAL_DOCUMENTS.filter((item) => item.id !== document.id);
  return (
    <main className="min-h-svh bg-[#12090f] px-4 py-8 text-white sm:py-12">
      <div className="mx-auto w-full max-w-2xl">
        <a href="/" className="inline-flex min-h-11 items-center gap-2 rounded-full pr-3 text-sm font-semibold text-rose-200 hover:text-white">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Về trò chơi
        </a>
        <p className="mt-6 flex items-center gap-2 text-sm font-semibold text-rose-200">
          <Heart className="h-4 w-4 fill-rose-300/25" aria-hidden="true" />
          Truth or Dare · Dành cho cặp đôi
        </p>
        <div className="mt-2 rounded-3xl border border-white/10 bg-[#1a0e14]/90 p-5 sm:p-8">
          <LegalDocumentView document={document} titleLevel="h1" />
        </div>
        <nav aria-label="Trang khác" className="mt-6 flex flex-wrap gap-3 text-sm">
          {others.map((item) => (
            <a key={item.id} href={item.path} className="min-h-11 rounded-full border border-white/15 px-4 py-2.5 font-semibold text-neutral-100 hover:border-white/35">
              {item.title}
            </a>
          ))}
        </nav>
      </div>
    </main>
  );
};
