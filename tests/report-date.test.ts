import { expect, test } from "bun:test";
import {
  adjacentDate,
  calendarDate,
  initialDate,
  localDate,
  reportDate,
} from "../apps/web/lib/report-date";
import { createReportDateStore } from "../apps/web/lib/report-date-store";

test("local calendar dates survive midnight and invalid or inaccessible storage", () => {
  expect(localDate(new Date(2026, 6, 28, 0, 1))).toBe("2026-07-28");
  expect(localDate(new Date(2026, 6, 28, 23, 59))).toBe("2026-07-28");
  expect(initialDate(() => "2028-02-29")).toBe("2028-02-29");
  for (const invalid of [
    null,
    "2026-02-29",
    "2028-2-29",
    "0000-01-01",
    "2026-07-28T00:00:00Z",
    "",
  ])
    expect(initialDate(() => invalid)).toBe(localDate());
  expect(
    initialDate(() => {
      throw Error("blocked");
    }),
  ).toBe(localDate());
  expect(reportDate("2026-09-01")).toBe("01 Sep 2026");
  expect(reportDate("2026-07-01")).toBe("01 Jul 2026");
});
test("calendar arithmetic handles month, leap year, DST and year boundaries", () => {
  for (const [a, b] of [
    ["2026-12-31", "2027-01-01"],
    ["2028-02-28", "2028-02-29"],
    ["2028-02-29", "2028-03-01"],
    ["2026-02-28", "2026-03-01"],
    ["2026-03-08", "2026-03-09"],
    ["2026-11-01", "2026-11-02"],
    ["0099-12-31", "0100-01-01"],
  ]) {
    expect(localDate(calendarDate(a))).toBe(a);
    expect(adjacentDate(a, 1)).toBe(b);
    expect(adjacentDate(b, -1)).toBe(a);
  }
});
function setup() {
  const saved: string[] = [];
  const store = createReportDateStore((d) => saved.push(d));
  expect(store.snapshot().date).toBe("");
  store.initialize();
  store.request("2026-07-28");
  return { store, saved };
}
test("subscribers and persistence track every rapid step, including dates without reports", () => {
  const { store, saved } = setup();
  const first: string[] = [],
    second: string[] = [];
  const unsubscribe = store.subscribe(() => first.push(store.snapshot().date));
  store.subscribe(() => second.push(store.snapshot().date));
  store.shift(1);
  store.shift(1);
  store.request("invalid");
  expect(first).toEqual(["2026-07-29", "2026-07-30"]);
  expect(second).toEqual(first);
  unsubscribe();
  store.shift(-1);
  expect(saved.at(-1)).toBe("2026-07-29");
  expect(first).toHaveLength(2);
  expect(second).toHaveLength(3);
});
test("cancel retains a draft, failed saves stay on the original date and discard is explicit", async () => {
  const { store, saved } = setup();
  let discarded = false;
  store.setGuard({
    dirty: true,
    busy: false,
    save: async () => false,
    discard: () => {
      discarded = true;
    },
  });
  store.shift(1);
  expect(store.snapshot().pending).toBe("2026-07-29");
  await store.resolve("cancel");
  expect(discarded).toBeFalse();
  store.request("2026-07-30");
  await store.resolve("save");
  expect(store.snapshot().date).toBe("2026-07-28");
  expect(saved.at(-1)).toBe("2026-07-28");
  expect(discarded).toBeFalse();
  store.shift(-1);
  await store.resolve("discard");
  expect(discarded).toBeTrue();
  expect(saved.at(-1)).toBe("2026-07-27");
});
test("save once using the original date and wait before advancing", async () => {
  const { store, saved } = setup();
  const gate = Promise.withResolvers<boolean>();
  const calls: string[] = [];
  store.setGuard({
    dirty: true,
    busy: false,
    discard: () => {},
    save: () => {
      calls.push(store.snapshot().date);
      return gate.promise;
    },
  });
  store.shift(1);
  const done = store.resolve("save");
  store.shift(1);
  store.today();
  await store.resolve("save");
  await store.resolve("discard");
  expect(saved.at(-1)).toBe("2026-07-28");
  expect(calls).toEqual(["2026-07-28"]);
  gate.resolve(true);
  await done;
  expect(saved.at(-1)).toBe("2026-07-29");
  expect(store.snapshot().pending).toBe("");
});
test("a busy editor blocks requests until it unregisters", () => {
  const { store } = setup();
  store.setGuard({ busy: true });
  store.request("2026-07-30");
  store.shift(-1);
  store.today();
  expect(store.snapshot().date).toBe("2026-07-28");
  store.setGuard();
  store.today();
  expect(store.snapshot().date).toBe(localDate());
});
