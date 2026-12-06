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
      'Quick overview of Devendra Pratap Singh — Principal Software Engineer with 10+ years building backend systems at scale. Where to start, what I do, and how to reach me.',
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
      'About Devendra Pratap Singh — backend & distributed systems engineer. Ex-Zynga (FarmVille), Ex-BookMyShow, Ex-Fancraze, now Principal Engineer at Spinny.',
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
      '10 years across gaming, entertainment, fintech, NFT platforms and automotive tech — Spinny, Fancraze, BookMyShow, Zynga and more.',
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
      'Resume of Devendra Pratap Singh — Principal Software Engineer & System Architect. View online or download the PDF.',
  },
];

export const RESUME_PDF = '/Devendra-Pratap-Singh-Resume.pdf';

/** Public URL path of a file's own page. */
export const fileHref = (id: string) => `/${id}`;

/** Resolve a URL pathname (e.g. `/experience`, `/experience/`) to a file id, or null. */
export function fileIdFromPath(pathname: string): string | null {
  const slug = pathname.replace(/^\/+|\/+$/g, '').replace(/\.html$/, '');
  return portfolioFiles.some(f => f.id === slug) ? slug : null;
}

/** Document title for a file page (or the home page when no file). */
export function pageTitle(file?: PortfolioFile | null): string {
  return file
    ? `${file.title} — ${SITE_NAME}`
    : `${SITE_NAME} — Principal Software Engineer & System Architect`;
}
