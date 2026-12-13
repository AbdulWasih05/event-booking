import type { ReactNode } from 'react';
import { usePageTitle } from '../lib/usePageTitle';

interface TitleBlockProps {
  /** A word or two above the title that places the page ("Your tickets"). */
  kicker: string;
  /** The page's h1. */
  title: string;
  /** One line under the title saying what the page is for. */
  intro: string;
}

/** Kicker, title, promise: how every page starts, so they all read as one document. */
export function TitleBlock({ kicker, title, intro }: TitleBlockProps) {
  return (
    <div className="min-w-0">
      <p className="text-[13px] leading-none font-medium text-accent">{kicker}</p>
      <h1 className="mt-4 text-[clamp(30px,4vw,42px)] leading-[1.15] font-bold tracking-[-0.035em]">
        {title}
      </h1>
      <p className="mt-4 max-w-[72ch] text-base leading-relaxed text-muted sm:text-lg">{intro}</p>
    </div>
  );
}

interface PageHeaderProps extends TitleBlockProps {
  /** The page's main action, for example "New event". */
  action?: ReactNode;
}

/** The title block of a signed-in page, with its main action. It also names the browser tab. */
export function PageHeader({ action, ...titleBlock }: PageHeaderProps) {
  usePageTitle(titleBlock.title);

  return (
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-5">
      <TitleBlock {...titleBlock} />
      {action}
    </div>
  );
}
