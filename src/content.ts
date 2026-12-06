/* ============================================================
   NAUST — all words. Voice: dry, specific, Nordic, no adjectives
   doing the work that numbers should do.
   ============================================================ */

export const FACTS = {
  name: "NAUST",
  place: "Øystese · Hardangerfjord · 60.4°N",
  built: 2019,
  architect: "Ateljé Nordvik, Bergen",
  area: "1,240 m²",
  span: "16 m span, no columns",
  ridge: "40 m open ridge",
  apex: "12.6 m at the apex",
  capacityStanding: 800,
  capacitySeated: 320,
  banquet: 180,
  slipway: 214,
  drive: "74 min from Bergen",
  phone: "+47 56 30 04 18",
  email: "dag@naust.fjord",
  address: "Naustvika 3, 5630 Øystese, Norway",
  org: "NO 921 744 210",
};

export interface SceneCopy {
  id: string;
  kicker: string;
  title: string;
  lit?: string;
  body: string;
  specs: string[];
  cta?: string;
}

export const SCENES: SceneCopy[] = [
  {
    id: "arrival",
    kicker: "05:12 · Øystese · Hardangerfjord",
    title: "One room. One light.",
    lit: "One room. One light.",
    body: "Forty metres of open ridge. The sun draws a single line across the concrete.",
    specs: [],
  },
  {
    id: "slot",
    kicker: "07:40 · the line crosses",
    title: "The room keeps the time.",
    lit: "The room keeps the time.",
    body: "The line moves — east wall, centre, water side. Ask for your hour.",
    specs: [],
  },
  {
    id: "loadin",
    kicker: "11:26 · load-in",
    title: "Doors open at six.",
    lit: "Doors open at six.",
    body: "Three hundred chairs. Forty metres of table. Ninety minutes. The last hour is yours.",
    specs: [],
  },
  {
    id: "ceremony",
    kicker: "17:44 · the quiet part",
    title: "Every room has one.",
    lit: "Every room has one.",
    body: "17:40 in October. The line goes wide and amber. Nobody photographs it.",
    specs: [],
  },
  {
    id: "table",
    kicker: "19:08 · the table",
    title: "Forty metres of table.",
    lit: "Forty metres of table.",
    body: "Three long tables. Twenty-six lanterns. Service from the north end.",
    specs: [],
  },
  {
    id: "night",
    kicker: "22:15 · 800 standing",
    title: "The rig replaces the sun.",
    lit: "The rig replaces the sun.",
    body: "One cold beam. The 12.6 m apex holds the bass. Curfew 01:00.",
    specs: [],
  },
  {
    id: "after",
    kicker: "02:36 · after",
    title: "The water takes the sound.",
    lit: "The water takes the sound.",
    body: "Chairs away. Water door open. Somebody stays on the slipway.",
    specs: [],
  },
  {
    id: "finale",
    kicker: "03:12 · your day",
    title: "Ask for the hour.",
    lit: "Ask for the hour.",
    body: "Tell us the day. We will tell you where the light will be.",
    specs: [],
    cta: "Request a date",
  },
];

/* ---- proof, staged as a ledger, never as a card grid ---- */
export const LEDGER = [
  { label: "Hold the hall", price: "68 000", unit: "NOK / day", note: "Hall, kitchen, crew of six, 06:00–01:00, 1,240 m²." },
  { label: "Wedding", price: "142 000", unit: "NOK / day", note: "Everything above, ceremony on the slipway, 26 lanterns, and the light consult." },
  { label: "Concert", price: "96 000", unit: "NOK / day", note: "Rig, PA, engineer, 800 standing, curfew 01:00." },
  { label: "Company", price: "88 000", unit: "NOK / day", note: "Breakout on the water side, lunch from the fjord, Wi-Fi that behaves." },
];

export const VOICES = [
  {
    quote: "We asked for 13:40 and got it. The photographs look like the building invented light.",
    who: "Marte & Jonas Hjelle · June 2025 · 148 guests",
  },
  {
    quote: "Two hundred shows produced. That roof is the best bass I have heard outside a studio.",
    who: "Ane Kjus · Bookhand · September 2025 · 790 standing",
  },
];

export const OCCASIONS = [
  { id: "wedding", label: "Wedding", hint: "148 guests is our median" },
  { id: "company", label: "Company", hint: "Offsites, launches, the awkward ones" },
  { id: "concert", label: "Concert", hint: "800 standing, 12.6 m apex" },
  { id: "community", label: "Community", hint: "Dugnad rate: 24 000 NOK" },
];

export const MONTHS = [
  { m: "Jan", open: 4 },
  { m: "Feb", open: 3 },
  { m: "Mar", open: 6 },
  { m: "Apr", open: 2 },
  { m: "May", open: 1 },
  { m: "Jun", open: 0 },
  { m: "Jul", open: 1 },
  { m: "Aug", open: 2 },
  { m: "Sep", open: 3 },
  { m: "Oct", open: 4 },
  { m: "Nov", open: 6 },
  { m: "Dec", open: 5 },
];

export const AUDIO_TRANSCRIPT =
  "Sound is generated live in your browser from oscillators and filtered noise — there are no audio files. " +
  "A low drone sits under the whole site and re-tunes itself at every scene: a fourth opens when the line of light " +
  "crosses the floor, the filter closes for the ceremony, a sub-bass enters for the 800-person night, and only water " +
  "remains at 02:36. Scrolling swells the filter; clicking the hall plucks a chord in the current key.";

export const HOWTO = [
  "Scroll — the scrollbar is one day, 05:12 to 03:12.",
  "Move the pointer — you aim the light and the camera leans with you.",
  "Click the hall — it answers with a chord.",
  "Press G — open the lighting rig and tune it yourself.",
  "Press M — jump between scenes.",
];

export const KEYS: Record<string, string> = {
  arrival: "1",
  slot: "2",
  loadin: "3",
  ceremony: "4",
  table: "5",
  night: "6",
  after: "7",
  finale: "8",
};
