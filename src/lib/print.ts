// The printable plan (Pro): every bed drawn as a grid with what is in each square, then this season's dates.
// Plain HTML for the phone's own print sheet (which can also save a PDF). Nothing is sent anywhere.
import { cropOf, FROST_NAME, grown, perSquareShort, seasonJobs, seasonName, squaresOf, stepLabel, waiting } from './garden';
import { longMonthDay, seasonOf, short } from './dates';
import { type Data, sizeText } from './model';

const esc = (s: string) => s.replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]!));

export function planHtml(d: Data, todayIso: string): string {
  const s = d.settings;
  const beds = d.beds.map(b => {
    const sq = squaresOf(b.id, d.plantings);
    const rows: string[] = [];
    for (let r = 0; r < b.rows; r++) {
      const cells: string[] = [];
      for (let c = 0; c < b.cols; c++) {
        const p = sq.get(r * b.cols + c);
        const crop = p ? cropOf(p.crop, d.own) : undefined;
        cells.push(crop ? `<td><b>${esc(crop.short)}</b><br>${perSquareShort(crop.perSquare)}${p!.variety ? `<br><i>${esc(p!.variety)}</i>` : ''}</td>` : '<td></td>');
      }
      rows.push(`<tr>${cells.join('')}</tr>`);
    }
    const key = grown({ beds: [b], plantings: d.plantings, own: d.own }).map(g => `${esc(g.crop.short)} ${esc(g.crop.name)}: ${g.squares} sq, ${g.plants} plants`).join(' · ');
    return `<section><h2>${esc(b.name)} <small>${sizeText(b, s.units)}</small></h2><table class="bed">${rows.join('')}</table><p class="key">${key || 'Nothing planted yet.'}</p></section>`;
  }).join('');

  let dates = '';
  if (s.noFrost) dates = '<p>No frost dates: your area has no frost, so no dates are worked out.</p>';
  else if (!s.lastFrost && !s.firstFrost) dates = '<p>No frost dates set yet.</p>';
  else {
    const season = seasonOf(todayIso, s.lastFrost, s.firstFrost);
    const all = grown(d).map(g => ({ g, r: seasonJobs(g.crop, todayIso, s) }));
    const undated = all.filter(x => x.r.undated).map(x => x.g.crop);
    const lines = all.flatMap(({ g, r }) => r.jobs.map(x => ({ date: x.date, text: `${stepLabel(g.crop, x.step)}: ${esc(g.crop.name)}${x.frostLate ? ' (after your first frost: it may not ripen)' : ''}` })))
      .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
    dates = `<h2>Season ${seasonName(season, s)}</h2><p>Last spring frost ${s.lastFrost ? longMonthDay(s.lastFrost) : 'not set'}, first autumn frost ${s.firstFrost ? longMonthDay(s.firstFrost) : 'not set'}. Dates are about: the weather decides.</p>`
      + (lines.length ? `<table class="dates">${lines.map(l => `<tr><td>${short(l.date, true)}</td><td>${l.text}</td></tr>`).join('')}</table>` : '')
      + waiting(undated, s).map(({ which, crops }) => `<p>${crops.map(c => esc(c.name)).join(', ')}: counted from the ${FROST_NAME[which]}, which isn't set.</p>`).join('')
      + (!lines.length && !undated.length ? '<p>Nothing planted yet.</p>' : '');
  }

  return `<!doctype html><html dir="auto"><head><meta charset="utf-8"><title>Sowplot plan</title><style>
body{font-family:-apple-system,Helvetica,Arial,sans-serif;color:#1e1c17;margin:24px}
h1{font-size:22px;margin:0 0 12px}h2{font-size:17px;margin:18px 0 8px}small{font-weight:normal;color:#5a554a}
section{break-inside:avoid}
table.bed{border-collapse:collapse}table.bed td{border:1px solid #8a7f6a;width:54px;height:54px;text-align:center;vertical-align:middle;font-size:11px}
table.bed td{overflow-wrap:anywhere;word-break:break-word}table.bed td b{font-size:14px}.key{font-size:12px;color:#3a362e}
table.dates td{padding:3px 12px 3px 0;font-size:13px}
</style></head><body><h1>Garden plan</h1>${beds || '<p>No beds yet.</p>'}${dates}</body></html>`;
}
