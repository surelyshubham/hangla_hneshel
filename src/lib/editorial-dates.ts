const banglaDate = new Intl.DateTimeFormat("bn-IN", { dateStyle: "medium", timeZone: "UTC" });
const banglaIndiaDate = new Intl.DateTimeFormat("bn-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" });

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
