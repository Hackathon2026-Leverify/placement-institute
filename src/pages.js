// One HTML file serves every page. This gives each page its own address, title and description,
// and shows the right page before any script runs. Used by server.js and scripts/build-site.mjs.
export const ROUTES = [
  { page: 'home', path: '/', file: 'index.html', title: 'Placement Institute | Get job-ready in two months', desc: 'Eight weeks of practical career training for students, graduates and career switchers of any discipline in Pakistan, then introductions to companies that are hiring.' },
  { page: 'students', path: '/students', file: 'students.html', title: 'For students | Placement Institute', desc: 'The eight-week program, what you learn, who can join and how you get from application to a job.' },
  { page: 'companies', path: '/recruiters', file: 'recruiters.html', title: 'For recruiters | Placement Institute', desc: 'Hire graduates who are ready on day one. Pre-screened, matched to your culture, with support after hiring.' },
  { page: 'universities', path: '/universities', file: 'universities.html', title: 'Universities | Placement Institute', desc: 'Students and graduates from every university and discipline in Pakistan can join. Find your university or partner with us.' },
  { page: 'jobs', path: '/jobs', file: 'jobs.html', title: 'Open jobs | Placement Institute', desc: 'Jobs and internships shared with universities, in one place. Choose one and we get you ready for it.' },
  { page: 'stories', path: '/stories', file: 'stories.html', title: 'Stories | Placement Institute', desc: 'Graduates of the program and where they work now.' },
  { page: 'about', path: '/about', file: 'about.html', title: 'About us | Placement Institute', desc: 'The step between university and work: who we are, how we train and who does what.' },
  { page: 'contact', path: '/apply', file: 'apply.html', title: 'Apply | Placement Institute', desc: 'Apply to the program, request trained candidates or partner with us. One short form.' },
  { page: 'me', path: '/my-career', file: 'my-career.html', title: 'My career | Placement Institute', desc: 'Your readiness score, eight-week plan, documents and interview practice, private to you.' }
];

const attr = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

export function renderPage(html, route) {
  return html
    .replace(/<title>[^<]*<\/title>/, `<title>${attr(route.title)}</title>`)
    .replace(/<meta name="description" content="[^"]*">/, `<meta name="description" content="${attr(route.desc)}">`)
    .replace(/<div class="page" data-page="(\w+)"( hidden)?>/g, (m, p) => `<div class="page" data-page="${p}"${p === route.page ? '' : ' hidden'}>`);
}
