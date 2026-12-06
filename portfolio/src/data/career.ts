// Career milestones, shown as commits: the Source Control graph and `git log`
// in the terminal both read from here.
export interface Milestone {
  hash: string;
  date: string;
  message: string;
  /** Section + heading this commit links to. */
  href: string;
}

export const career: Milestone[] = [
  { hash: 'a7e5d19', date: 'Nov 2026', message: 'feat: join Paytm as Engineering Manager', href: '/experience#paytm' },
  { hash: '4f2c9e1', date: 'Oct 2025', message: 'feat: join Spinny as Principal Software Engineer', href: '/experience#spinny' },
  { hash: 'b81d0a7', date: 'Apr 2024', message: 'feat: lead engineering at Fancraze as Engineering Manager', href: '/experience#fancraze' },
  { hash: '9e3a5c2', date: 'Sep 2018', message: 'feat: ship FarmVille 2 & 3 at Zynga', href: '/experience#zynga' },
  { hash: '27c4f80', date: 'Nov 2016', message: 'feat: build IAM & cinema monitoring at BookMyShow', href: '/experience#bookmyshow' },
  { hash: '0d1e2f3', date: '2015', message: 'chore: graduate B.Tech CSE from NIT Bhopal', href: '/intro#education' },
];

export const LINKS = {
  github: 'https://github.com/0xdps',
  repo: 'https://github.com/0xdps/0xdps',
  linkedin: 'https://www.linkedin.com/in/0xdps',
  twitter: 'https://twitter.com/0xdps',
  medium: 'https://0xdps.medium.com',
  topmate: 'https://topmate.io/i0xdps',
  email: 'dps.manit@gmail.com',
} as const;
