const indiaDate = new Intl.DateTimeFormat("en-CA", {
  year: "numeric", month: "2-digit", day: "2-digit", timeZone: "Asia/Kolkata",
});
const banglaDate = new Intl.DateTimeFormat("bn-IN", { dateStyle: "medium", timeZone: "UTC" });
const banglaMonth = new Intl.DateTimeFormat("bn-IN", { month: "long", year: "numeric", timeZone: "UTC" });

export function isEditorialDate(value: string) {
  if (!/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function editorialDateKey(date: Date) {
  return indiaDate.format(date);
}

export function editorialDateLabel(date: string | null) {
  return date ? banglaDate.format(new Date(`${date}T00:00:00Z`)) : "—";
}

export function editorialMonth(value?: string, now = new Date()) {
  const month = value && value < "9999-01" && isEditorialDate(`${value}-01`)
    ? value : editorialDateKey(now).slice(0, 7);
  const firstDate = `${month}-01`;
  const first = new Date(`${firstDate}T00:00:00Z`);
  const previous = new Date(first);
  previous.setUTCMonth(previous.getUTCMonth() - 1);
  const next = new Date(first);
  next.setUTCMonth(next.getUTCMonth() + 1);
  const days = Array.from({ length: (next.getTime() - first.getTime()) / 86_400_000 }, (_, index) => ({
    number: index + 1,
    date: `${month}-${String(index + 1).padStart(2, "0")}`,
  }));
  return {
    month,
    firstDate,
    nextDate: next.toISOString().slice(0, 10),
    previousMonth: previous.toISOString().slice(0, 7),
    nextMonth: next.toISOString().slice(0, 7),
    label: banglaMonth.format(first),
    leadingDays: (first.getUTCDay() + 6) % 7,
    days,
  };
}
