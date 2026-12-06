export interface PortfolioFile {
  /** Stable id; also the URL slug (`/${id}`). */
  id: string;
  /** File name shown in the explorer, tabs and title bar. */
  name: string;
  icon: 'readme' | 'markdown' | 'pdf';
  color?: string;
  /** Short blurb for the explorer / quick-open. */
  description: string;
  folder?: string;
  /** Section heading used for <title>, social previews and the OG image. */
  title: string;
  /** Meta description for the section's own page. */
  seoDescription: string;
}

export const SITE_NAME = 'Devendra Pratap Singh';

export const portfolioFiles: PortfolioFile[] = [
  {
    id: 'readme',
    name: 'README.md',
    icon: 'readme',
    color: '#3b82f6',
    description: 'Quick overview and getting started',
    folder: '0xdps',
    title: 'README',
    seoDescription:
      'Quick overview of Devendra Pratap Singh — Engineering Manager & System Architect with 10+ years building backend systems at scale. Where to start, what I do, and how to reach me.',
  },
  {
    id: 'intro',
    name: 'intro.md',
    icon: 'markdown',
    color: '#42a5f5',
    description: 'About me and background',
    folder: '0xdps',
    title: 'About',
    seoDescription:
      'About Devendra Pratap Singh — backend & distributed systems engineer. Ex-Spinny, Ex-Zynga (FarmVille), Ex-BookMyShow, Ex-Fancraze, now Engineering Manager at Paytm.',
  },
  {
    id: 'experience',
    name: 'experience.md',
    icon: 'markdown',
    color: '#42a5f5',
    description: 'Career journey and roles',
    folder: '0xdps',
    title: 'Experience',
    seoDescription:
      '10 years across payments, gaming, entertainment, fintech, NFT platforms and automotive tech — Paytm, Spinny, Fancraze, Zynga, BookMyShow and more.',
  },
  {
    id: 'projects',
    name: 'projects.md',
    icon: 'markdown',
    color: '#42a5f5',
    description: 'Featured engineering work',
    folder: '0xdps',
    title: 'Projects',
    seoDescription:
      'High-impact engineering work — blockchain dependency re-architecture, FarmVille memory optimization (40MB → 20KB), financial accounting systems, and identity management at BookMyShow.',
  },
  {
    id: 'skills',
    name: 'skills.md',
    icon: 'markdown',
    color: '#42a5f5',
    description: 'Technical expertise',
    folder: '0xdps',
    title: 'Skills',
    seoDescription:
      'Technical expertise — Python, Node.js, Go, Java; Django, FastAPI; PostgreSQL, MongoDB, Redis; Kafka, RabbitMQ; GCP, AWS, Docker, Kubernetes.',
  },
  {
    id: 'side-projects',
    name: 'side-projects.md',
    icon: 'markdown',
    color: '#42a5f5',
    description: 'Personal work and open source',
    folder: '0xdps',
    title: 'Side Projects',
    seoDescription:
      'Side projects by Devendra Pratap Singh (0xdps) — independent explorations, developer tools and technical experiments built outside of 9–5.',
  },
  {
    id: 'services',
    name: 'services.md',
    icon: 'markdown',
    color: '#42a5f5',
    description: 'Mentorship and coaching',
    folder: '0xdps',
    title: 'Mentorship & Services',
    seoDescription:
      'Mock interviews, one-on-one mentorship, quick doubt calls and system design reviews with Devendra Pratap Singh.',
  },
  {
    id: 'resume',
    name: 'resume.pdf',
    icon: 'pdf',
    color: '#e74c3c',
    description: 'Downloadable resume',
    folder: '0xdps',
    title: 'Resume',
    seoDescription:
      'Resume of Devendra Pratap Singh — Engineering Manager & System Architect. View online or download the PDF.',
  },
];

export const RESUME_PDF = '/Devendra-Pratap-Singh-Resume.pdf';

/** The Welcome page is an editor tab too; it lives at "/". */
export const WELCOME_ID = 'welcome';
export const WELCOME_NAME = 'Welcome';
/** Pseudo-file shown on the 404 page; it has no URL of its own. */
export const NOT_FOUND_ID = 'not-found';

/** Explorer order: VS Code's default sort, alphabetical and case-insensitive. */
export const explorerFiles = [...portfolioFiles].sort((a, b) =>
  a.name.localeCompare(b.name, 'en', { sensitivity: 'base', numeric: true }),
);

/** Public URL path of a file's own page (Welcome is the home page). */
export const fileHref = (id: string) => (id === WELCOME_ID ? '/' : `/${id}`);

/** Display name for any editor id (files, Welcome, 404). */
export function editorName(id: string): string {
  if (id === WELCOME_ID) return WELCOME_NAME;
  if (id === NOT_FOUND_ID) return 'not-found';
  return portfolioFiles.find(f => f.id === id)?.name ?? id;
}

/** Language mode shown in the status bar, or '' when there is none. */
export function languageOf(id: string): string {
  const name = editorName(id);
  if (name.endsWith('.md')) return 'Markdown';
  if (name.endsWith('.pdf')) return 'PDF';
  return '';
}

/**
 * Resolve a URL pathname to an editor id, or null. Accepts the clean URL
 * (`/experience`), a file name as written in Markdown links (`./README.md`,
 * `/resume.pdf`) and `.html`; `/` is the Welcome page.
 */
export function fileIdFromPath(pathname: string): string | null {
  const slug = pathname.replace(/^[./]+|\/+$/g, '').replace(/\.html$/, '');
  if (slug === '' || slug === 'index') return WELCOME_ID;
  const lower = slug.toLowerCase();
  const byId = portfolioFiles.find(f => f.id === lower);
  if (byId) return byId.id;
  const byName = portfolioFiles.find(f => f.name.toLowerCase() === lower);
  return byName ? byName.id : null;
}

/** Document title for a page (Welcome / home when no file). */
export function pageTitle(file?: PortfolioFile | null): string {
  return file
    ? `${file.title} — ${SITE_NAME}`
    : `${SITE_NAME} — Engineering Manager & System Architect`;
}
