import type { PortfolioFile } from './portfolioFiles';

export interface DocHeading {
  depth: number;
  slug: string;
  text: string;
  /** 1-based source line the heading is written on. */
  line: number;
}

/** A rendered Markdown section, as passed between workbench components. */
export interface Doc {
  file: PortfolioFile;
  // Astro component that renders the Markdown preview.
  Content: any;
  body: string;
  lines: string[];
  headings: DocHeading[];
}
