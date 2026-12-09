import { expect, test } from "bun:test";
import {
  buildMonthlyMilkGrid,
  dailySessionTotals,
  monthlyProductionForCow,
  monthlyProductionForCows,
  sumMilkSessions,
} from "../src/lib/monthly-milk.ts";

test("monthly production keeps M, MD, and E separate and counts each once", () => {
  const days = [1, 2];
  const cowIds = ["cow-a", "cow-b"];
  const grid = buildMonthlyMilkGrid(cowIds, days, [
    { cow_id: "cow-a", record_date: "2026-12-01", morning_milk: 2, midday_milk: 3, evening_milk: 4 },
    { cow_id: "cow-a", record_date: "2026-12-02", morning_milk: 2, midday_milk: null, evening_milk: 4 },
    { cow_id: "cow-b", record_date: "2026-12-01", morning_milk: 1, midday_milk: 0, evening_milk: 2 },
  ]);

  expect(grid.get("cow-a")?.get(1)).toEqual({ morning: 2, midday: 3, evening: 4 });
  expect(sumMilkSessions(grid.get("cow-a")?.get(1) ?? { morning: 0, midday: 0, evening: 0 })).toBe(9);
  expect(dailySessionTotals(grid, cowIds, 1)).toEqual({ morning: 3, midday: 3, evening: 6 });
  expect(monthlyProductionForCow(grid.get("cow-a"), days)).toBe(15);
  expect(monthlyProductionForCows(grid, cowIds, days)).toBe(18);
});

test("missing midday values count as zero and empty cells stay zero", () => {
  const days = [1, 2];
  const grid = buildMonthlyMilkGrid(["cow-a"], days, [
    { cow_id: "cow-a", record_date: "2026-12-01", morning_milk: 1.5, evening_milk: 2.5 },
  ]);

  expect(grid.get("cow-a")?.get(1)).toEqual({ morning: 1.5, midday: 0, evening: 2.5 });
  expect(monthlyProductionForCow(grid.get("cow-a"), days)).toBe(4);
  expect(dailySessionTotals(grid, ["cow-a"], 2)).toEqual({ morning: 0, midday: 0, evening: 0 });
});