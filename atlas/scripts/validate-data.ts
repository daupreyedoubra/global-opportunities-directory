/**
 * Validates /data/africa.json. Exits non-zero and prints every problem it finds.
 *
 * Run: npm run validate
 *
 * ---------------------------------------------------------------------------
 * CAPITALS FLAGGED FOR MANUAL VERIFICATION
 *
 * These are the entries where "the capital" is genuinely contested, split
 * across cities, or commonly misremembered. Someone should confirm each one
 * against a current authoritative source before this data ships:
 *
 *   Côte d'Ivoire  -> Yamoussoukro (official capital since 1983).
 *                     Abidjan is the largest city and seat of most government
 *                     activity, and is the answer most sources give casually.
 *   Benin          -> Porto-Novo (official/constitutional capital).
 *                     Cotonou is the seat of government and de facto centre.
 *   Tanzania       -> Dodoma (official capital since 1974, government moved
 *                     1996-2019). Dar es Salaam is the largest city and former
 *                     capital.
 *   Burundi        -> Gitega (political capital since Dec 2018/Feb 2019).
 *                     Bujumbura is the economic capital and former capital.
 *   South Africa   -> Pretoria (executive). Cape Town is legislative,
 *                     Bloemfontein judicial. We teach the executive capital.
 *   Eswatini       -> Mbabane (administrative/executive). Lobamba is the
 *                     legislative and royal capital.
 *   Western Sahara -> NOT IN THE DATASET. It is not a UN member state, and the
 *                     brief fixes the count at 54, which is exactly the 54 UN
 *                     member states of Africa. Including it would make 55.
 *                     If it should be taught, add it as Laâyoune (El Aaiún,
 *                     Moroccan-administered) or Tifariti (SADR-declared), and
 *                     relax COUNTRY_COUNT below.
 *   Congo x2       -> Republic of the Congo -> Brazzaville (flag CG).
 *                     DR Congo -> Kinshasa (flag CD). The two capitals face
 *                     each other across the Congo River; do not swap them.
 * ---------------------------------------------------------------------------
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const COUNTRY_COUNT = 54;
const REGIONS = ["north", "west", "central", "east", "southern"] as const;
const REQUIRED_FIELDS = ["id", "name", "capital", "region", "flagCode"] as const;

/** Every code currently assigned in ISO 3166-1 alpha-2. */
const ISO_3166_1_ALPHA_2 = new Set(
  `AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ
   BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR
   CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR
   GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU
   ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ
   LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ
   MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF
   PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI
   SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR
   TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW`
    .split(/\s+/)
    .filter(Boolean),
);

const errors: string[] = [];
const fail = (message: string) => errors.push(message);

const path = resolve(process.cwd(), "data/africa.json");
let raw: unknown;

try {
  raw = JSON.parse(readFileSync(path, "utf8"));
} catch (error) {
  console.error(`✗ data/africa.json is not valid JSON: ${(error as Error).message}`);
  process.exit(1);
}

if (!Array.isArray(raw)) {
  console.error("✗ data/africa.json must be a JSON array.");
  process.exit(1);
}

const rows = raw as Record<string, unknown>[];

if (rows.length !== COUNTRY_COUNT) {
  fail(`Expected ${COUNTRY_COUNT} countries, found ${rows.length}.`);
}

const seenIds = new Map<string, number>();
const seenFlagCodes = new Map<string, number>();
const seenNames = new Map<string, number>();

rows.forEach((row, index) => {
  const label = typeof row?.id === "string" && row.id ? row.id : `index ${index}`;

  if (row === null || typeof row !== "object" || Array.isArray(row)) {
    fail(`[${label}] entry is not an object.`);
    return;
  }

  for (const field of REQUIRED_FIELDS) {
    const value = row[field];
    if (typeof value !== "string" || value.trim() === "") {
      fail(`[${label}] missing or empty field "${field}".`);
    }
  }

  for (const key of Object.keys(row)) {
    if (!(REQUIRED_FIELDS as readonly string[]).includes(key)) {
      fail(`[${label}] unexpected field "${key}".`);
    }
  }

  const { id, name, capital, region, flagCode } = row as Record<string, string>;

  if (typeof id === "string" && id) {
    if (seenIds.has(id)) fail(`[${label}] duplicate id "${id}" (also at index ${seenIds.get(id)}).`);
    else seenIds.set(id, index);
    if (!/^[a-z0-9-]+$/.test(id)) fail(`[${label}] id must be lowercase kebab-case, got "${id}".`);
  }

  if (typeof name === "string" && name) {
    if (seenNames.has(name)) fail(`[${label}] duplicate name "${name}".`);
    else seenNames.set(name, index);
  }

  if (typeof capital === "string" && capital && capital !== capital.trim()) {
    fail(`[${label}] capital has leading/trailing whitespace.`);
  }

  if (typeof region === "string" && !(REGIONS as readonly string[]).includes(region)) {
    fail(`[${label}] region "${region}" is not one of: ${REGIONS.join(", ")}.`);
  }

  if (typeof flagCode === "string" && flagCode) {
    if (!/^[A-Z]{2}$/.test(flagCode)) {
      fail(`[${label}] flagCode "${flagCode}" must be two uppercase letters.`);
    } else if (!ISO_3166_1_ALPHA_2.has(flagCode)) {
      fail(`[${label}] flagCode "${flagCode}" is not an assigned ISO 3166-1 alpha-2 code.`);
    }
    if (seenFlagCodes.has(flagCode)) {
      fail(`[${label}] duplicate flagCode "${flagCode}" (also at index ${seenFlagCodes.get(flagCode)}).`);
    } else {
      seenFlagCodes.set(flagCode, index);
    }
  }
});

// Every region needs at least 4 members, or the quiz cannot build four
// distinct options from within the region.
const byRegion = new Map<string, number>();
for (const row of rows) {
  const region = row.region;
  if (typeof region === "string") byRegion.set(region, (byRegion.get(region) ?? 0) + 1);
}
for (const region of REGIONS) {
  const count = byRegion.get(region) ?? 0;
  if (count < 4) fail(`Region "${region}" has ${count} countries; the quiz needs at least 4.`);
}

if (errors.length > 0) {
  console.error(`✗ data/africa.json failed validation with ${errors.length} problem(s):\n`);
  for (const error of errors) console.error(`  - ${error}`);
  process.exit(1);
}

console.log(`✓ data/africa.json is valid: ${rows.length} countries.`);
for (const region of REGIONS) {
  console.log(`  ${region.padEnd(9)} ${byRegion.get(region)}`);
}
