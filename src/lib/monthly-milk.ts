export type MilkSessions = {
  morning: number;
  midday: number;
  evening: number;
};

export type MonthlyMilkEntry = {
  cow_id: string;
  record_date: string;
  morning_milk: number | null;
  midday_milk?: number | null;
  evening_milk: number | null;
};

export type MonthlyMilkGrid = Map<string, Map<number, MilkSessions>>;

function litres(value: number | null | undefined): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function buildMonthlyMilkGrid(
  cowIds: readonly string[],
  days: readonly number[],
  records: readonly MonthlyMilkEntry[],
): MonthlyMilkGrid {
  const grid: MonthlyMilkGrid = new Map();
  for (const cowId of cowIds) {
    grid.set(cowId, new Map(days.map((day) => [day, { morning: 0, midday: 0, evening: 0 }])));
  }

  for (const record of records) {
    const day = Number(record.record_date.slice(-2));
    const sessions = grid.get(record.cow_id)?.get(day);
    if (!sessions) continue;
    sessions.morning += litres(record.morning_milk);
    sessions.midday += litres(record.midday_milk);
    sessions.evening += litres(record.evening_milk);
  }

  return grid;
}

export function sumMilkSessions(sessions: MilkSessions): number {
  return sessions.morning + sessions.midday + sessions.evening;
}

export function monthlyProductionForCow(
  sessionsByDay: Map<number, MilkSessions> | undefined,
  days: readonly number[],
): number {
  return days.reduce((total, day) => {
    const sessions = sessionsByDay?.get(day);
    return total + (sessions ? sumMilkSessions(sessions) : 0);
  }, 0);
}

export function dailySessionTotals(
  grid: MonthlyMilkGrid,
  cowIds: readonly string[],
  day: number,
): MilkSessions {
  return cowIds.reduce<MilkSessions>((totals, cowId) => {
    const sessions = grid.get(cowId)?.get(day);
    if (!sessions) return totals;
    totals.morning += sessions.morning;
    totals.midday += sessions.midday;
    totals.evening += sessions.evening;
    return totals;
  }, { morning: 0, midday: 0, evening: 0 });
}

export function monthlyProductionForCows(
  grid: MonthlyMilkGrid,
  cowIds: readonly string[],
  days: readonly number[],
): number {
  return cowIds.reduce(
    (total, cowId) => total + monthlyProductionForCow(grid.get(cowId), days),
    0,
  );
}