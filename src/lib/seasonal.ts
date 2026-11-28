const pragueDate = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Europe/Prague", year: "numeric", month: "2-digit", day: "2-digit",
});

export function storefrontDate(now = new Date()) {
  return pragueDate.format(now);
}

export function isCalendarDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith("0000-")) return false;
  const date = new Date(value + "T00:00:00Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function isAnnualPeriod(today: string, start: string, end: string) {
  const day = today.slice(5);
  return start <= end ? start <= day && day <= end : day >= start || day <= end;
}

export function isCampaignScheduled(
  { startsOn, endsOn, repeatsYearly }: { startsOn: string; endsOn: string; repeatsYearly: boolean },
  today: string,
) {
  if (repeatsYearly) {
    return Boolean(startsOn && endsOn && isAnnualPeriod(today, startsOn.slice(5), endsOn.slice(5)));
  }
  return (!startsOn || startsOn <= today) && (!endsOn || today <= endsOn);
}

export function isChristmasActive(mode: string, today: string) {
  return mode === "on" || (mode === "auto" && isAnnualPeriod(today, "12-01", "12-24"));
}
