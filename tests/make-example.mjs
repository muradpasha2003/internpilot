/**
 * Regenerate example.js: runs the real engine once on the sample posting and
 * writes the stored result the front page shows. Run after changing wording or
 * checks, so the example never drifts from what a student actually sees:
 *
 *   node tests/make-example.mjs
 */
import { writeFileSync } from 'node:fs';
import { checkPosting } from '../verify.js';

const TEXT = `Summer Internship Opportunity — Cairo
We are hiring interns now for a big company. No experience needed.
Salary up to 15000 EGP per month.
To apply send your CV to hr.internships.egypt@gmail.com
Registration fee 100 EGP. Limited seats, apply now on WhatsApp 01012345678`;

const PROFILE = { year: '3rd year', major: 'Data Science', skills: ['python', 'sql', 'excel'], experienceMonths: 3, english: 'good' };

const result = await checkPosting({ text: TEXT, profile: PROFILE });

// The example card has no search button, so the on-demand duplicate search
// cannot run there. Say that plainly instead of promising a control that is
// not on the card, and keep the wording honest about the live check.
const dup = result.signals.find((s) => s.id === 'duplicates');
if (dup) {
  dup.detail = {
    en: 'Not checked in this saved example. On your own posting the check runs when you press "Search the wording".',
    ar: 'مااتفحصش في المثال المحفوظ ده. على إعلانك انت، الفحص بيشتغل لما تضغط "ابحث عن الصياغة".',
  };
  dup.evidence = { pending: false };
}
result.canSearch = false;

const out = {
  checkedAt: new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' }),
  text: TEXT,
  profileLabel: {
    en: 'sample profile: 3rd year, Data Science, Python/SQL/Excel, 3 months experience',
    ar: 'بيانات تجريبية: سنة تالتة، علوم بيانات، بايثون وSQL وإكسل، ٣ شهور خبرة',
  },
  result,
};

const header = `/**
 * A real check, run once and kept here so a visitor sees a finished result
 * before they are asked for anything. Regenerate with tests/make-example.mjs
 * when the wording or the checks change; the date on the card comes from
 * \`checkedAt\` so nobody mistakes it for a live result.
 */
export const EXAMPLE = `;

writeFileSync(new URL('../example.js', import.meta.url), header + JSON.stringify(out, null, 2) + ';\n');
console.log('verdict:', result.verdict, 'risk:', result.risk, 'checked:', JSON.stringify(result.checked));
console.log('signals:', result.signals.length, result.signals.map((s) => s.id + ':' + s.status).join(' '));
console.log('odds:', result.odds && result.odds.level);
