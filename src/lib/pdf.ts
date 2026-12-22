import type { jsPDF as JsPDF } from 'jspdf';
import type { ReportData } from './report';
import type { ChildProfile, Lang } from './types';
import { dateFmt, fmt, type Dict } from '../i18n';

async function toBase64(url: string): Promise<string> {
  const buf = await (await fetch(url)).arrayBuffer();
  let bin = '';
  const bytes = new Uint8Array(buf);
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

/**
 * Builds the monthly doctor report as a real PDF (vector text, Cyrillic incl.
 * Kazakh letters) with jsPDF. Fonts are OFL TTFs shipped in /public/fonts/pdf.
 */
export async function makeReportPdf(r: ReportData, t: Dict, lang: Lang, profile: ChildProfile, hideName = false): Promise<Blob> {
  const { jsPDF } = await import('jspdf');
  const doc: JsPDF = new jsPDF({ unit: 'mm', format: 'a4' });
  const [reg, bold, voice] = await Promise.all([
    toBase64(import.meta.env.BASE_URL + 'fonts/pdf/AlegreyaSans_400Regular.ttf'),
    toBase64(import.meta.env.BASE_URL + 'fonts/pdf/AlegreyaSans_700Bold.ttf'),
    toBase64(import.meta.env.BASE_URL + 'fonts/pdf/Kurale_400Regular.ttf'),
  ]);
  doc.addFileToVFS('as-r.ttf', reg);
  doc.addFont('as-r.ttf', 'AS', 'normal');
  doc.addFileToVFS('as-b.ttf', bold);
  doc.addFont('as-b.ttf', 'AS', 'bold');
  doc.addFileToVFS('ku.ttf', voice);
  doc.addFont('ku.ttf', 'KU', 'normal');

  const INDIGO: [number, number, number] = [38, 45, 140];
  const INK: [number, number, number] = [35, 38, 70];
  const MUTED: [number, number, number] = [98, 102, 130];
  const LATERITE: [number, number, number] = [196, 92, 56];
  const CALM: [number, number, number] = [86, 150, 124];
  const W = 210;
  const M = 16;
  const d = (x: Date) => dateFmt(lang, x, { day: 'numeric', month: 'long', year: 'numeric' });

  // header cloth
  doc.setFillColor(...INDIGO);
  doc.rect(0, 0, W, 38, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('KU', 'normal');
  doc.setFontSize(22);
  doc.text(t.report.title, M, 17);
  doc.setFont('AS', 'normal');
  doc.setFontSize(10.5);
  doc.text(`Tynysh · ${t.report.period}: ${d(r.from)} — ${d(r.to)}`, M, 25);
  const who = [hideName ? '' : profile.name, profile.age ? fmt(t.today.child, { name: '', age: profile.age }).replace(/^,\s*/, '') : ''].filter(Boolean);
  if (who.length) doc.text(`${t.report.patient}: ${who.join(', ')}`, M, 31);
  doc.text(`${t.report.generated}: ${d(new Date())}`, W - M, 31, { align: 'right' });

  // where the data comes from: on every page of the file, first thing after the title
  const origin = () => {
    doc.setFont('AS', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(...(r.origin === 'demo' ? LATERITE : INK));
  };
  origin();
  doc.text(doc.splitTextToSize(t.x.report.origin[r.origin], W - M * 2), M, 45);

  let y = 56;
  doc.setTextColor(...INK);

  // metrics
  const metrics: [string, string, string][] = [
    [t.report.episodes, String(r.episodes.length), fmt(t.report.prev, { n: r.prevCount })],
    [t.report.avgDuration, `${Math.round(r.avgDuration)} ${t.common.min}`, fmt(t.report.prev, { n: `${Math.round(r.prevAvgDuration)} ${t.common.min}` })],
    [t.report.warnings, String(r.warnings), ''],
    [t.x.report.noEpisode, String(r.noEpisodeAfter), t.x.report.noEpisodeHint],
    [t.x.report.acted, String(r.acted), ''],
    [t.x.report.useful, String(r.useful), ''],
    [t.x.report.falseAlarms, String(r.falseAlarms), t.x.report.falseHint],
  ];
  const cw = (W - M * 2) / 4;
  const top = y;
  metrics.forEach(([label, val, sub], i) => {
    const x = M + (i % 4) * cw;
    y = top + Math.floor(i / 4) * 25;
    doc.setFont('AS', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(...MUTED);
    doc.text(label, x, y);
    doc.setFont('KU', 'normal');
    doc.setFontSize(20);
    doc.setTextColor(...INK);
    doc.text(val, x, y + 9);
    doc.setFont('AS', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(...MUTED);
    doc.text(doc.splitTextToSize(sub, cw - 4), x, y + 14);
  });
  y += 22;
  doc.setFontSize(8.5);
  doc.setTextColor(...MUTED);
  const caution = doc.splitTextToSize(t.x.report.caution, W - M * 2) as string[];
  doc.text(caution, M, y);
  y += caution.length * 4 + 6;

  // top triggers + helped
  const col = (title: string, rows: { label: string; n: number }[], x: number, color: [number, number, number]) => {
    let yy = y;
    doc.setFont('AS', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(...INK);
    doc.text(title, x, yy);
    yy += 6;
    const max = Math.max(1, ...rows.map((r2) => r2.n));
    rows.slice(0, 5).forEach((row) => {
      doc.setFont('AS', 'normal');
      doc.setFontSize(9.5);
      doc.setTextColor(...INK);
      doc.text(row.label, x, yy);
      doc.setFillColor(235, 236, 245);
      doc.rect(x + 50, yy - 3, 28, 3.6, 'F');
      doc.setFillColor(...color);
      doc.rect(x + 50, yy - 3, (28 * row.n) / max, 3.6, 'F');
      doc.text(fmt(t.report.times, { n: row.n }), x + 81, yy);
      yy += 6.5;
    });
    return yy;
  };
  const y1 = col(t.report.topTriggers, r.topTriggers.map((x) => ({ label: t.trigger[x.id], n: x.n })), M, LATERITE);
  const y2 = col(t.report.helped, r.helped.map((x) => ({ label: t.helpedOpt[x.id], n: x.n })), M + 92, CALM);
  y = Math.max(y1, y2) + 6;

  // weekly bars
  doc.setFont('AS', 'bold');
  doc.setFontSize(11);
  doc.text(t.report.byWeek, M, y);
  y += 4;
  const bh = 26;
  const bw = (W - M * 2) / r.weeks.length;
  const maxW = Math.max(1, ...r.weeks.map((w) => w.n));
  r.weeks.forEach((w, i) => {
    const h = (bh * w.n) / maxW;
    doc.setFillColor(...(w.current ? INDIGO : ([180, 184, 214] as [number, number, number])));
    doc.rect(M + i * bw + 3, y + bh - h, bw - 6, h, 'F');
    doc.setFont('AS', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(...MUTED);
    doc.text(fmt(t.report.week, { n: w.label }), M + i * bw + bw / 2, y + bh + 5, { align: 'center' });
    doc.setTextColor(...INK);
    doc.text(String(w.n), M + i * bw + bw / 2, y + bh - h - 1.5, { align: 'center' });
  });
  y += bh + 14;

  // table
  doc.setFont('AS', 'bold');
  doc.setFontSize(11);
  doc.text(t.report.log, M, y);
  y += 6;
  const cols = [M, M + 30, M + 46, M + 108, M + 162];
  const head = [t.report.colDate, t.report.colDur, t.report.colTriggers, t.report.colHelped, t.report.colWarn];
  doc.setFontSize(8.5);
  doc.setTextColor(...MUTED);
  head.forEach((h, i) => doc.text(h, cols[i], y));
  y += 2;
  doc.setDrawColor(220, 222, 235);
  doc.line(M, y, W - M, y);
  y += 5;
  doc.setFont('AS', 'normal');
  doc.setTextColor(...INK);
  for (const e of r.episodes) {
    if (y > 270) {
      doc.addPage();
      origin();
      doc.text(doc.splitTextToSize(t.x.report.origin[r.origin], W - M * 2), M, 14);
      doc.setFont('AS', 'normal');
      doc.setTextColor(...INK);
      y = 26;
    }
    const dt = new Date(e.start);
    doc.text(dateFmt(lang, dt, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }), cols[0], y);
    doc.text(`${e.durationMin}`, cols[1], y);
    doc.text(doc.splitTextToSize(e.triggers.map((x) => t.trigger[x]).join(', '), 58), cols[2], y);
    doc.text(doc.splitTextToSize(e.helped.map((x) => t.helpedOpt[x]).join(', '), 50), cols[3], y);
    doc.text(e.warned ? t.report.yes : t.report.no, cols[4], y);
    y += 7;
  }

  // footer
  doc.setFontSize(8.5);
  doc.setTextColor(...MUTED);
  const foot = doc.splitTextToSize(t.report.disclaimer, W - M * 2);
  doc.text(foot, M, 285);

  return doc.output('blob');
}
