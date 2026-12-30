import assert from "node:assert";
import { passbook, schedule } from "./finance.ts";
import { seed } from "./data.ts";

const b = passbook(seed.coop, seed.settings as any, "2027-02");
assert.equal(b[0].estimate, 3000); // 1% of 300,000
assert.equal(b[0].closing, 223000); // 300k + 3k - 80k
assert.equal(b[0].tax, 40); // two deposits
assert.equal(b[0].savingsClosing, 14960); // split is independent of loan
assert.equal(b[1].interest, 2230);
assert.equal(
  passbook([{ id: "x", date: "2027-01-08", loan: 0, savings: 0, posted: 2500 }], seed.settings as any, "2027-01")[0]
    .closing,
  302500
); // posted overrides
const s = schedule(800000, 1, 8, "equal", "2027-03");
assert.equal(s.reduce((a, x) => a + x.interest, 0), 36000);
assert.equal(s.at(-1)!.closing, 0);
assert.equal(schedule(800000, 1, 8, "level", "2027-03").at(-1)!.closing, 0);
console.log("All finance tests passed.");
