const banglaDate = new Intl.DateTimeFormat("bn-IN", { dateStyle: "medium", timeZone: "UTC" });
const banglaIndiaDate = new Intl.DateTimeFormat("bn-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" });
const banglaIndiaTime = new Intl.DateTimeFormat("bn-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });
const indiaOffsetMs = (5 * 60 + 30) * 60_000;

export function isEditorialDate(value: string) {
  if (!/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function formatPostDate(date: Date | string) {
  return typeof date === "string"
    ? banglaDate.format(new Date(`${date}T00:00:00Z`))
    : banglaIndiaDate.format(date);
}

export function formatPostTime(date: Date) {
  return banglaIndiaTime.format(date);
}

export function parseEditorialTime(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d$/.test(value) || !isEditorialDate(value.slice(0, 10))) return null;
  return new Date(`${value}:00+05:30`);
}

export function editorialTimeInput(date: Date) {
  return new Date(date.getTime() + indiaOffsetMs).toISOString().slice(0, 16);
}

export function editorialDateRange(day: unknown, month: unknown) {
  const date = typeof day === "string" && isEditorialDate(day) ? day : "";
  const selectedMonth = !date && typeof month === "string" && /^\d{4}-\d{2}$/.test(month) &&
    month < "9999-12" && isEditorialDate(`${month}-01`) ? month : "";
  if (!date && !selectedMonth) return;
  const start = new Date(`${date || selectedMonth + "-01"}T00:00:00+05:30`);
  const end = new Date(start);
  if (date) end.setUTCDate(start.getUTCDate() + 1);
  else {
    const nextMonth = new Date(`${selectedMonth}-01T00:00:00Z`);
    nextMonth.setUTCMonth(nextMonth.getUTCMonth() + 1);
    end.setTime(nextMonth.getTime() - indiaOffsetMs);
  }
  return { date, month: selectedMonth, start, end };
}
