import React from 'react';
import { LEGAL_DRAFT, LEGAL_UPDATED, type LegalDocument } from '../../data/legalText';

interface LegalDocumentViewProps {
  document: LegalDocument;
  /** h1 on its own page, h2 inside a dialog. */
  titleLevel: 'h1' | 'h2';
  titleId?: string;
}

/** The text of the privacy policy or the terms, the same in the dialog and on its own page. */
export const LegalDocumentView: React.FC<LegalDocumentViewProps> = ({ document, titleLevel, titleId }) => {
  const Title = titleLevel;
  const Heading = titleLevel === 'h1' ? 'h2' : 'h3';
  return (
    <article className="text-left">
      <Title id={titleId} className="font-serif-romantic text-2xl font-bold text-rose-50">{document.title}</Title>
      <p className="mt-1 text-xs text-neutral-400">Cập nhật {LEGAL_UPDATED}</p>
      {LEGAL_DRAFT && (
        <p className="mt-3 rounded-xl border border-amber-300/30 bg-amber-500/10 px-3 py-2 text-xs leading-relaxed text-amber-100">
          Bản nháp, đang được rà soát.
        </p>
      )}
      <p className="mt-4 text-sm leading-relaxed text-neutral-200">{document.intro}</p>
      {document.sections.map((section) => (
        <section key={section.heading} className="mt-5">
          <Heading className="text-sm font-bold text-rose-100">{section.heading}</Heading>
          {section.paragraphs?.map((paragraph) => (
            <p key={paragraph} className="mt-1.5 text-sm leading-relaxed text-neutral-300">{paragraph}</p>
          ))}
          {section.bullets && (
            <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm leading-relaxed text-neutral-300 marker:text-rose-300/70">
              {section.bullets.map((bullet) => <li key={bullet}>{bullet}</li>)}
            </ul>
          )}
        </section>
      ))}
    </article>
  );
};
