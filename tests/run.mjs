import { checkPosting } from '../verify.js';

const profile = { year: '3rd year', major: 'Data Science and AI', skills: ['python', 'sql', 'excel', 'machine learning'], experienceMonths: 3, english: 'good' };

const cases = [
  { name: 'wuzzuf link (blocked board)', input: { url: 'https://wuzzuf.net/jobs/p/juvsuua4gj0o-junior-hr-specialist-cairo-egypt' } },
  { name: 'classic harvesting text', input: { text: `Summer Internship Opportunity
We are hiring interns for a big company in Cairo. No experience needed.
Salary up to 15000 EGP per month.
To apply send your CV to hr.internships.egypt@gmail.com
Registration fee 100 EGP. Limited seats, apply now on WhatsApp 01012345678` } },
  { name: 'normal company text', input: { text: `Data Analyst Intern
Company: Acme Analytics
Location: Cairo, Egypt
We are looking for a data analyst intern to join our team for 3 months.
Requirements: 0-1 years experience, good SQL and Excel, Python is a plus.
Deadline 20/01/2027
Send your CV to careers@acme-analytics.com` } },
];

for (const c of cases) {
  const r = await checkPosting({ ...c.input, profile });
  console.log('\n===== ' + c.name);
  console.log('verdict:', r.verdict, '| risk:', r.risk, '| checked:', JSON.stringify(r.checked));
  console.log('posting:', JSON.stringify({ title: r.posting.title, company: r.posting.company, host: r.posting.host, deadline: r.posting.deadline, ageDays: r.posting.ageDays, emails: r.posting.contactEmails, skills: r.posting.skills, years: r.posting.years }));
  for (const s of r.signals) console.log(' -', s.status.padEnd(7), s.id.padEnd(16), s.detail.en.slice(0, 110));
  console.log('odds:', r.odds && r.odds.level, '|', r.odds && r.odds.reasons.map(x => x.en).join(' / '));
}
