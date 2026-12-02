import { PRAYER_KEYS, PRAYER_META, type Settings } from "./types";
import {
  addCivilDays,
  computeDay,
  daysInMonth,
  formatGregorian,
  formatTime,
  hijriDate,
  resolveConfig,
  tzAbbrev,
  weekdayOf,
  type CivilDate,
  type DayTimes,
} from "./prayer";

export interface MonthRow {
  civil: CivilDate;
  gregorian: string;
  hijri: string;
  weekday: string;
  times: DayTimes;
}

export function buildMonth(settings: Settings, year: number, month: number): MonthRow[] {
  const n = daysInMonth(year, month);
  const rows: MonthRow[] = [];
  const tz = settings.location.timezone;
  for (let d = 1; d <= n; d++) {
    const civil: CivilDate = { y: year, m: month, d };
    const times = computeDay(settings, civil);
    const h = hijriDate(new Date(Date.UTC(year, month - 1, d, 12)), settings.hijriOffset);
    rows.push({
      civil,
      gregorian: new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short" }).format(
        new Date(Date.UTC(year, month - 1, d, 12)),
      ),
      hijri: `${h.day} ${h.monthName}`,
      weekday: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][weekdayOf(civil)],
      times,
    });
  }
  void tz;
  return rows;
}

function headerLines(settings: Settings): string[] {
  const cfg = resolveConfig(settings);
  const l = settings.location;
  return [
    `Miqat Prayer Timetable - ${l.name}, ${l.country}`,
    `Coordinates: ${l.latitude.toFixed(4)}, ${l.longitude.toFixed(4)} | Elevation: ${Math.round(l.elevation)} m | Timezone: ${l.timezone} (${tzAbbrev(l.timezone)})`,
    `Method: ${cfg.methodLabel} (Fajr ${cfg.fajrAngle}deg / Isha ${cfg.ishaInterval > 0 ? `+${cfg.ishaInterval} min` : `${cfg.ishaAngle}deg`}) | Asr: ${cfg.madhab === "hanafi" ? "Hanafi" : "Standard (Shafi/Maliki/Hanbali)"} | High-latitude rule: ${cfg.highLat}`,
    `Per-prayer tune (min): ${PRAYER_KEYS.map((k) => `${PRAYER_META[k].label} ${settings.offsets[k] >= 0 ? "+" : ""}${settings.offsets[k]}`).join(", ")} | Imsak: Fajr -${settings.imsakMinutes} min | Hijri offset: ${settings.hijriOffset >= 0 ? "+" : ""}${settings.hijriOffset} d`,
  ];
}

export function monthToCsv(settings: Settings, year: number, month: number): string {
  const rows = buildMonth(settings, year, month);
  const tz = settings.location.timezone;
  const lines: string[] = [];
  for (const h of headerLines(settings)) lines.push(`# ${h}`);
  lines.push("");
  lines.push(["Day", "Date", "Weekday", "Hijri", ...PRAYER_KEYS.map((k) => PRAYER_META[k].label)].join(","));
  for (const r of rows) {
    lines.push(
      [
        String(r.civil.d),
        `${r.civil.y}-${String(r.civil.m).padStart(2, "0")}-${String(r.civil.d).padStart(2, "0")}`,
        r.weekday,
        `"${r.hijri}"`,
        ...PRAYER_KEYS.map((k) => formatTime(r.times[k], tz, settings.timeFormat)),
      ].join(","),
    );
  }
  return lines.join("\n");
}

export function download(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export async function monthToPdf(settings: Settings, year: number, month: number) {
  const [{ jsPDF }, autoTableMod] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);
  const autoTable = autoTableMod.default;
  const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
  const rows = buildMonth(settings, year, month);
  const tz = settings.location.timezone;
  const loc = settings.location;

  doc.setFillColor(9, 22, 34);
  doc.rect(0, 0, 842, 74, "F");
  doc.setTextColor(232, 187, 116);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(19);
  const monthName = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric" }).format(
    new Date(Date.UTC(year, month - 1, 1, 12)),
  );
  doc.text(`Miqat  ·  Prayer Timetable  ·  ${monthName}`, 32, 33);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(200, 216, 230);
  const hdr = headerLines(settings);
  doc.text(`${loc.name}, ${loc.country}   ·   ${hdr[1]}`, 32, 50);
  doc.text(`${hdr[2]}`, 32, 63);

  autoTable(doc, {
    startY: 90,
    head: [
      [
        "Day",
        "Wk",
        "Hijri",
        ...PRAYER_KEYS.map((k) => PRAYER_META[k].label.replace("Islamic ", "")),
      ],
    ],
    body: rows.map((r) => [
      r.gregorian,
      r.weekday,
      r.hijri,
      ...PRAYER_KEYS.map((k) => formatTime(r.times[k], tz, settings.timeFormat)),
    ]),
    styles: { font: "helvetica", fontSize: 8.6, cellPadding: 3.4, halign: "center" },
    headStyles: { fillColor: [15, 39, 58], textColor: [232, 187, 116], fontStyle: "bold" },
    alternateRowStyles: { fillColor: [244, 247, 250] },
    columnStyles: { 0: { halign: "left", fontStyle: "bold" }, 2: { halign: "left" } },
    didParseCell: (data) => {
      if (data.section === "body") {
        const row = rows[data.row.index];
        const h = hijriDate(
          new Date(Date.UTC(row.civil.y, row.civil.m - 1, row.civil.d, 12)),
          settings.hijriOffset,
        );
        if (h.isRamadan) {
          data.cell.styles.fillColor = [252, 244, 228];
        }
      }
    },
    margin: { left: 24, right: 24, bottom: 28 },
  });

  const endY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 520;
  doc.setFontSize(7.6);
  doc.setTextColor(110, 130, 148);
  doc.text(hdr[3], 24, Math.min(endY + 18, 570), { maxWidth: 794 });
  doc.text(
    `Generated ${new Date().toISOString().slice(0, 16).replace("T", " ")} UTC · calculated offline with the adhan astronomical library`,
    24,
    Math.min(endY + 32, 582),
  );

  doc.save(`miqat-${loc.name.toLowerCase().replace(/\s+/g, "-")}-${year}-${String(month).padStart(2, "0")}.pdf`);
}

export function dayIcs(
  settings: Settings,
  civil: CivilDate,
  times: DayTimes,
): string {
  const uidBase = `${civil.y}${String(civil.m).padStart(2, "0")}${String(civil.d).padStart(2, "0")}`;
  const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Miqat//Prayer Times//EN",
    "CALSCALE:GREGORIAN",
  ];
  for (const k of PRAYER_KEYS) {
    if (k === "midnight") continue;
    lines.push(
      "BEGIN:VEVENT",
      `UID:miqat-${uidBase}-${k}@miqat.app`,
      `DTSTAMP:${stamp(new Date())}`,
      `DTSTART:${stamp(times[k])}`,
      `DTEND:${stamp(new Date(times[k].getTime() + 15 * 60000))}`,
      `SUMMARY:${PRAYER_META[k].label} — ${settings.location.name}`,
      `DESCRIPTION:${PRAYER_META[k].note}`,
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}

export function monthRange(settings: Settings, year: number, month: number): string {
  const first = { y: year, m: month, d: 1 };
  const last = { y: year, m: month, d: daysInMonth(year, month) };
  return `${formatGregorian(first, settings.location.timezone)} → ${formatGregorian(last, settings.location.timezone)}`;
}

export function nextCivil(c: CivilDate, days: number): CivilDate {
  return addCivilDays(c, days);
}