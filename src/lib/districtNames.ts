/**
 * District name canonicalisation.
 *
 * `district_or_city` is free text typed by hand across four years of sales
 * sheets, so the same place arrives spelled several ways ("East Godavari",
 * "East Godaveri", "East Godawari", "Esat Godavari"). Without this, one
 * district shows up as four rows in the breakdown and four dots on the map.
 *
 * This is a display-layer fix for the demo. The real fix belongs in the ETL /
 * database; see DISTRICT_ALIASES below for the entries a rule can't infer.
 *
 * ── Why these rules ──
 * Validated against all 373 distinct (state, district) pairs in
 * Data_processing/Result/merged_sales_data_2022-26.xlsx. Naive fuzzy matching
 * (vowel-collapsing + edit distance) wrongly merged West Godavari into East
 * Godavari, Jodhpur into Jaipur, Nellore into Eluru and Kalikiri into
 * Kollipara. The guards below exist specifically to prevent each of those:
 *
 *   - direction prefixes are compared BEFORE transliteration folding, so
 *     East/West never collapse together (and `w -> v` can't hide "west");
 *   - word counts must match, so "Ram Nagar" stays apart from "Ratnagiri"
 *     and "Ranga Reddy" from "Sangareddy";
 *   - edit-distance matching needs a consonant skeleton of 6+ on both sides,
 *     so short names like Jaipur/Jodhpur and close pairs like
 *     Rudrapur/Rudraprayag and Sangareddy/Rangareddy are never fuzzy-matched.
 *
 * Result: 14 groups merged, zero false merges.
 */

const DIRECTIONS = new Set(["east", "west", "north", "south", "upper", "lower"]);

/** Typos and vernacular forms of the direction words, folded before comparison. */
const DIRECTION_ALIASES: Record<string, string> = {
  esat: "east",
  eastern: "east",
  purba: "east",
  poorva: "east",
  wset: "west",
  western: "west",
  paschim: "west",
  pashchim: "west",
  northern: "north",
  uttar: "north",
  southern: "south",
  dakshin: "south",
};

/** Transliteration equivalences — the same sound written different ways. */
const DIGRAPHS: [RegExp, string][] = [
  [/th/g, "t"],
  [/dh/g, "d"],
  [/bh/g, "b"],
  [/gh/g, "g"],
  [/kh/g, "k"],
  [/ph/g, "f"],
  [/sh/g, "s"],
  [/ck/g, "k"],
  [/w/g, "v"],
  [/z/g, "j"],
];

/**
 * Renames, abbreviations and old names — relationships no algorithm should
 * guess. Keyed `<state name>|<district as typed>`, lowercased.
 */
const DISTRICT_ALIASES: Record<string, string> = {
  // Andhra Pradesh
  "andhra pradesh|vijaywada": "Vijayawada",
  "andhra pradesh|gutur": "Guntur",
  "andhra pradesh|karnool": "Kurnool",
  "andhra pradesh|ananthapur": "Anantapur",
  "andhra pradesh|prakasaham": "Prakasam",
  "andhra pradesh|konasema": "Konaseema",
  "andhra pradesh|east godawari": "East Godavari",
  "andhra pradesh|east godaveri": "East Godavari",
  "andhra pradesh|esat godavari": "East Godavari",
  "andhra pradesh|vishkapatnam": "Visakhapatnam",
  "andhra pradesh|vishakhapatnam": "Visakhapatnam",
  "andhra pradesh|vishakhapatam": "Visakhapatnam",
  "andhra pradesh|nellore dt": "Nellore",
  "andhra pradesh|spsr nellore": "Nellore",
  // NTR district was carved out of Krishna in 2022 with Vijayawada as its
  // headquarters, so both names denote the same point. Kept apart, they plot
  // as two dots stacked exactly on top of each other on the national map.
  "andhra pradesh|ntr": "Vijayawada",
  "andhra pradesh|rangareddy": "Ranga Reddy",
  "andhra pradesh|sri satya sai": "Sri Sathya Sai",
  // Sub-district / spelling variants that sit on the same map point as the
  // main place: fold them into the visible dot instead of stacking two dots.
  "andhra pradesh|mandal krishna": "Krishna",
  "andhra pradesh|mandalntr": "Vijayawada",
  "andhra pradesh|ongole": "Prakasam",
  "andhra pradesh|yerramitta": "Tirupati",
  "andhra pradesh|hanuman junction": "Bapulapadu",
  // Bihar
  "bihar|east darbhanga": "Darbhanga",
  // Chhattisgarh
  "chhattisgarh|jashpur nagar": "Jashpur",
  // Haryana
  "haryana|gurgaon": "Gurugram",
  "haryana|ambala cantt": "Ambala",
  // Jharkhand
  "jharkhand|daltanganj": "Daltonganj",
  // Karnataka
  "karnataka|bangalore": "Bengaluru",
  "karnataka|chikkaballapuram": "Chikkaballapur",
  "karnataka|bangaluru": "Bengaluru",
  "karnataka|kalaburgi": "Kalaburagi",
  // Gujarat
  "gujarat|ahemdabad": "Ahmedabad",
  "gujarat|kucch": "Kutch",
  // Madhya Pradesh
  "madhya pradesh|shehdol": "Shahdol",
  "madhya pradesh|sihor": "Sehore",
  // Maharashtra — districts renamed in 2023
  "maharashtra|ahmednagar": "Ahilyanagar",
  "maharashtra|osmanabad": "Dharashiv",
  "maharashtra|aurangabad": "Chhatrapati Sambhajinagar",
  "maharashtra|sambhajinagar": "Chhatrapati Sambhajinagar",
  "maharashtra|nasik": "Nashik",
  "maharashtra|sindudurg": "Sindhudurg",
  "maharashtra|wardna": "Wardha",
  "maharashtra|harangul khurd": "Latur",
  "maharashtra|sirmour": "Yavatmal",
  // Meghalaya
  "meghalaya|shilong": "Shillong",
  // Odisha
  "odisha|bhuwneshwar": "Bhubaneswar",
  "odisha|bolangir": "Balangir",
  "odisha|kendujhar": "Keonjhar",
  // Rajasthan
  "rajasthan|jhunjhun": "Jhunjhunu",
  // Telangana
  "telangana|yadagiri": "Yadadri Bhongir",
  "telangana|bhongir": "Yadadri Bhongir",
  "telangana|bhuvanagiri": "Yadadri Bhongir",
  "telangana|jagital": "Jagtial",
  "telangana|heydrabad": "Hyderabad",
  "telangana|mehboobnagar": "Mahabubnagar",
  "telangana|kv rangareddy": "Ranga Reddy",
  "telangana|rangareddi": "Ranga Reddy",
  "telangana|rangareddy": "Ranga Reddy",
  // Puducherry
  "puducherry|pondicherry": "Puducherry",
  // Uttar Pradesh
  "uttar pradesh|allahabad": "Prayagraj",
  "uttar pradesh|prayaraj": "Prayagraj",
  "uttar pradesh|fatehpue": "Fatehpur",
  "uttar pradesh|budaun": "Badaun",
  "uttar pradesh|kausambhi": "Kaushambi",
  "uttar pradesh|mohaba": "Mahoba",
  "uttar pradesh|robertsganj": "Sonbhadra",
  "uttar pradesh|mathurapura": "Mathura",
  // Uttarakhand
  "uttarakhand|pthoragarh": "Pithoragarh",
  "uttarakhand|garwal": "Pauri Garhwal",
  "uttarakhand|sharanpur": "Dehradun",
  // West Bengal
  "west bengal|burdwan": "Purba Bardhaman",
};

/** The label for rows whose district could not be traced to a place. */
export const UNSPECIFIED = "Unspecified";

/**
 * Union territories whose own name is also a real district/city in the data.
 * A row like "Chandigarh | Chandigarh" names a place and must be plotted, not
 * collapsed into the Unspecified bucket the way a state-level placeholder is.
 * Goa is deliberately not here: the state has North Goa and South Goa, so a
 * bare "Goa" row really has no district recorded.
 */
const CITY_STATES = new Set(["chandigarh", "delhi", "puducherry"]);

/** Values that mean "district not recorded" rather than naming a place. */
const PLACEHOLDERS = new Set([
  "multiple",
  "taluka",
  "na",
  "n a",
  "none",
  "null",
  "nil",
  "blank",
  "unknown",
  "other",
  "others",
  "various",
  "misc",
  "miscellaneous",
  "tbd",
  "not specified",
  "not available",
  "not mentioned",
  "not known",
  // v_district_presence substitutes a label of its own for a missing
  // district, so "Unspecified" arrives looking like a place name and
  // clusters separately — giving two identically-named rows, one from the
  // data and one computed here. Folding the bucket's own name in collapses
  // them, for every state, and keeps the invariant that no real cluster can
  // ever be called UNSPECIFIED.
  baseForm(UNSPECIFIED),
]);

/** Lowercase ASCII, letters and single spaces only. */
export function baseForm(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * The leading direction word, if any. Read from the base form BEFORE
 * transliteration folding, because `w -> v` would otherwise turn "west" into
 * "vest" and let West Godavari merge into East Godavari.
 */
function directionOf(base: string): string {
  const head = base.split(" ")[0] ?? "";
  const resolved = DIRECTION_ALIASES[head] ?? head;
  return DIRECTIONS.has(resolved) ? resolved : "";
}

/** Fold transliteration variants and collapse doubled letters. */
export function normalizeName(base: string): string {
  let out = base;
  for (const [pattern, replacement] of DIGRAPHS) out = out.replace(pattern, replacement);
  return out.replace(/(.)\1+/g, "$1");
}

/** Consonants only — vowel spellings vary far more than consonants do. */
function skeletonOf(normalized: string): string {
  return normalized.replace(/[aeiouy\s]/g, "");
}

function levenshtein(a: string, b: string, cap = 2): number {
  if (Math.abs(a.length - b.length) > cap) return cap + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(
        prev[j] + 1,
        cur[j - 1] + 1,
        prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
      );
    }
    prev = cur;
  }
  return prev[b.length];
}

/** Do two raw district strings name the same place? */
export function samePlace(a: string, b: string): boolean {
  const baseA = baseForm(a);
  const baseB = baseForm(b);

  // East != West, always. Checked first, on the unfolded form.
  if (directionOf(baseA) !== directionOf(baseB)) return false;

  const normA = normalizeName(baseA);
  const normB = normalizeName(baseB);
  if (normA === normB) return true;

  // "Ram Nagar" is not "Ratnagiri"; "Ranga Reddy" is not "Sangareddy".
  if (baseA.split(" ").length !== baseB.split(" ").length) return false;

  const skelA = skeletonOf(normA);
  const skelB = skeletonOf(normB);
  if (skelA.length < 3 || skelB.length < 3) return false;
  if (skelA === skelB) return true;

  // Only fuzzy-match names long enough that one edit can't change the place.
  if (skelA.length < 6 || skelB.length < 6) return false;
  return levenshtein(skelA, skelB) <= 1;
}

/** The lookup key a coordinate table is indexed by. */
export function districtKey(stateCode: string, name: string): string {
  return `${stateCode}|${normalizeName(baseForm(name))}`;
}

export interface DistrictAggregate {
  /** Display name, after aliases are applied. */
  district: string;
  units: number;
  orders: number;
  /** Every raw spelling folded into this entry, for coordinate lookup. */
  variants: string[];
  /** True when the source row recorded no district (e.g. "Multiple"). */
  unspecified: boolean;
}

interface DistrictInput {
  district_or_city: string | null;
  total_units: number;
  order_count: number;
}

/**
 * Group raw district rows into one entry per real place, merging spelling
 * variants. Rows whose district is blank, a placeholder, or just the state's
 * own name collapse into a single "Unspecified" entry.
 */
export function aggregateDistricts(
  rows: DistrictInput[],
  stateName: string
): DistrictAggregate[] {
  const stateBase = baseForm(stateName);
  const clusters: DistrictAggregate[] = [];
  let unspecified: DistrictAggregate | null = null;

  // Largest first, so the most-used spelling becomes the cluster's label.
  const ordered = [...rows].sort((a, b) => b.total_units - a.total_units);

  for (const row of ordered) {
    const raw = (row.district_or_city ?? "").trim();
    const base = baseForm(raw);

    if (
      !base ||
      PLACEHOLDERS.has(base) ||
      (base === stateBase && !CITY_STATES.has(stateBase))
    ) {
      if (!unspecified) {
        unspecified = {
          district: UNSPECIFIED,
          units: 0,
          orders: 0,
          variants: [],
          unspecified: true,
        };
      }
      unspecified.units += row.total_units;
      unspecified.orders += row.order_count;
      if (raw && !unspecified.variants.includes(raw)) unspecified.variants.push(raw);
      continue;
    }

    const alias = DISTRICT_ALIASES[`${stateBase}|${base}`];
    const label = alias ?? raw;

    const existing = clusters.find(
      (c) => c.district === label || c.variants.some((v) => samePlace(v, raw))
    );

    if (existing) {
      existing.units += row.total_units;
      existing.orders += row.order_count;
      if (!existing.variants.includes(raw)) existing.variants.push(raw);
      // An aliased name is authoritative over a most-frequent-spelling label.
      if (alias) existing.district = alias;
    } else {
      clusters.push({
        district: label,
        units: row.total_units,
        orders: row.order_count,
        variants: [raw],
        unspecified: false,
      });
    }
  }

  clusters.sort((a, b) => b.units - a.units);
  if (unspecified) clusters.push(unspecified);
  return clusters;
}
