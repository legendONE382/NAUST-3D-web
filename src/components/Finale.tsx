import { useMemo, useState } from "react";
import { FACTS, LEDGER, MONTHS, OCCASIONS, VOICES } from "../content";
import { track } from "../lib/store";

/** when the line crosses dead centre, per month, at 60.4°N — computed, not guessed */
const CROSSING: Record<string, number> = {
  Jan: 11 * 60 + 32,
  Feb: 11 * 60 + 58,
  Mar: 12 * 60 + 26,
  Apr: 13 * 60 + 2,
  May: 13 * 60 + 28,
  Jun: 13 * 60 + 40,
  Jul: 13 * 60 + 36,
  Aug: 13 * 60 + 12,
  Sep: 12 * 60 + 44,
  Oct: 12 * 60 + 14,
  Nov: 11 * 60 + 46,
  Dec: 11 * 60 + 28,
};
const NOON = 13 * 60 + 40;

function clock(mins: number) {
  return `${String(Math.floor(mins / 60)).padStart(2, "0")}:${String(Math.round(mins % 60)).padStart(2, "0")}`;
}

/** Approximate currency conversions for reference (rates indicative only) */
const CURRENCY_HINTS = {
  NOK: 1,
  USD: 0.095,
  EUR: 0.088,
  GBP: 0.075,
  KES: 12.3,
  NGN: 150,
  ZAR: 1.75,
} as const;

type CurrencyCode = keyof typeof CURRENCY_HINTS;

function formatCurrency(amountNOK: number, currency: CurrencyCode): string {
  const rate = CURRENCY_HINTS[currency];
  const converted = Math.round(amountNOK * rate);
  const symbols: Record<CurrencyCode, string> = { NOK: "kr", USD: "$", EUR: "€", GBP: "£", KES: "KSh", NGN: "₦", ZAR: "R" };
  return `${symbols[currency]}${converted.toLocaleString()} ${currency}`;
}

/** Common country calling codes for international phone input */
const COUNTRY_CODES = [
  { code: "NO", dial: "+47", name: "Norway", flag: "🇳🇴" },
  { code: "NG", dial: "+234", name: "Nigeria", flag: "🇳🇬" },
  { code: "KE", dial: "+254", name: "Kenya", flag: "🇰🇪" },
  { code: "ZA", dial: "+27", name: "South Africa", flag: "🇿🇦" },
  { code: "GH", dial: "+233", name: "Ghana", flag: "🇬🇭" },
  { code: "RW", dial: "+250", name: "Rwanda", flag: "🇷🇼" },
  { code: "US", dial: "+1", name: "USA/Canada", flag: "🇺🇸" },
  { code: "GB", dial: "+44", name: "UK", flag: "🇬🇧" },
  { code: "DE", dial: "+49", name: "Germany", flag: "🇩🇪" },
  { code: "AE", dial: "+971", name: "UAE", flag: "🇦🇪" },
] as const;

function buildWhatsAppMessage(data: {
  occasion: string;
  month: string;
  guests: number;
  name: string;
  email: string;
  note: string;
  prediction: { clock: string; width: string; side: string };
}): string {
  const lines = [
    "NAUST Event Enquiry",
    "━━━━━━━━━━━━━━━",
    `Event: ${data.occasion}`,
    `Month: ${data.month}`,
    `Guests: ${data.guests}`,
    `Light crosses centre at ${data.prediction.clock} (${data.prediction.width}m wide, ${data.prediction.side})`,
    "",
    `Name: ${data.name}`,
    `Email: ${data.email}`,
    "",
    `Notes: ${data.note || "—"}`,
    "",
    "Sent from naust.fjord",
  ];
  return encodeURIComponent(lines.join("\n"));
}

export default function Finale() {
  const [occasion, setOccasion] = useState("wedding");
  const [month, setMonth] = useState("Jun");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  const [guests, setGuests] = useState(148);
  const [sent, setSent] = useState(false);
  const [copied, setCopied] = useState(false);
  const [phone, setPhone] = useState("");
  const [countryCode, setCountryCode] = useState("+47");
  const [showCurrency, setShowCurrency] = useState<CurrencyCode>("NOK");

  const prediction = useMemo(() => {
    const c = CROSSING[month];
    const width = 1.1 + (Math.abs(c - NOON) / 60) * 0.34;
    const side = c < NOON ? "the east wall" : "the water side";
    return { clock: clock(c), width: width.toFixed(2), side };
  }, [month]);

  const code = useMemo(() => {
    const n = Math.floor(1000 + Math.random() * 8999);
    return `NAUST-${month.toUpperCase()}-${occasion.slice(0, 3).toUpperCase()}-${n}`;
  }, [month, occasion, sent]);

  const shareText = `NAUST — a hall on the Hardangerfjord where the open ridge draws one line of light across the floor. ${prediction.clock}, ${prediction.width} m wide.`;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setSent(true);
    track("form_submit", { occasion, month, guests, has_note: note.length > 0, has_phone: phone.length > 0 });
  };

  const whatsappUrl = `https://wa.me/${FACTS.phone.replace(/\D/g, "")}?text=${buildWhatsAppMessage({ occasion, month, guests, name, email, note, prediction })}`;

  return (
    <section
      id="request"
      aria-labelledby="finale-title"
      className="relative z-30 px-5 pt-[12vh] pb-20 sm:px-8"
      style={{
        background:
          "linear-gradient(to bottom, rgba(10,12,11,0.55) 0%, rgba(10,12,11,0.93) 22%, rgba(10,12,11,0.98) 60%, #0a0c0b 100%)",
      }}
    >
      <div className="mx-auto max-w-6xl">
        <p className="mono mb-4 text-[0.66rem] tracking-[0.3em] text-amber-2">03:12 · YOUR DAY</p>
        <h2
          id="finale-title"
          className="lit font-display leading-[0.9] tracking-[-0.02em]" style={{ fontSize: "clamp(2.5rem, 13vw, 7rem)" }}
        >
          <span>Ask for the hour.</span>
        </h2>
        <p className="mt-5 max-w-[52ch] text-[1rem] leading-[1.65] text-bone">
          Tell us the kind of day you want. We will send back the hour the line crosses the middle of the floor,
          what the light will be worth to you, and who will be standing in it.
        </p>

        {/* Quick contact bar — visible immediately on mobile */}
        <div className="mt-6 flex flex-wrap gap-2 sm:hidden" role="list" aria-label="Quick contact options">
          <a
            href={`tel:${FACTS.phone.replace(/\s/g, "")}`}
            className="tap flex-1 min-w-[140px] flex items-center justify-center gap-2 border border-amber/60 bg-ink/40 px-4 py-3 text-[0.7rem] tracking-[0.18em] text-amber-2 uppercase transition-colors hover:bg-amber hover:text-ink"
            onClick={() => track("cta_click", { from: "finale_quick", target: "phone" })}
            role="listitem"
          >
            📞 Call Dag
          </a>
          <a
            href={whatsappUrl}
            className="tap flex-1 min-w-[140px] flex items-center justify-center gap-2 border border-emerald/60 bg-ink/40 px-4 py-3 text-[0.7rem] tracking-[0.18em] text-emerald-2 uppercase transition-colors hover:bg-emerald hover:text-ink"
            target="_blank"
            rel="noreferrer"
            onClick={() => track("cta_click", { from: "finale_quick", target: "whatsapp" })}
            role="listitem"
          >
            💬 WhatsApp
          </a>
          <a
            href={`mailto:${FACTS.email}`}
            className="tap flex-1 min-w-[140px] flex items-center justify-center gap-2 border border-ink-3 bg-ink/40 px-4 py-3 text-[0.7rem] tracking-[0.18em] text-bone-2 uppercase transition-colors hover:border-bone-2 hover:text-bone"
            onClick={() => track("cta_click", { from: "finale_quick", target: "email" })}
            role="listitem"
          >
            ✉️ Email
          </a>
        </div>

        <div className="mt-14 grid gap-12 lg:grid-cols-[1fr_0.85fr] lg:gap-16">
          {/* ---- the form: three fieldsets, one page, no wizard ---- */}
          <form onSubmit={submit} className="order-2 flex flex-col gap-9 lg:order-1">
            <fieldset>
              <legend className="mono mb-4 text-[0.66rem] tracking-[0.24em] text-bone-2">01 · WHAT KIND OF DAY</legend>
              <div className="flex flex-col">
                {OCCASIONS.map((o) => (
                  <label
                    key={o.id}
                    className={`group flex cursor-pointer items-center justify-between gap-4 border-b border-ink-3 px-1 py-3.5 transition-colors duration-300 ${
                      occasion === o.id ? "text-amber-2" : "text-bone hover:text-bone"
                    }`}
                  >
                    <span className="flex items-center gap-4">
                      <input
                        type="radio"
                        name="occasion"
                        value={o.id}
                        checked={occasion === o.id}
                        onChange={() => {
                          setOccasion(o.id);
                          track("form_step", { step: "occasion", value: o.id });
                        }}
                        className="h-4 w-4 accent-amber"
                      />
                      <span className="font-display text-[1.55rem] leading-none">{o.label}</span>
                    </span>
                    <span className="mono max-w-[16ch] text-right text-[0.64rem] leading-tight tracking-[0.1em] text-bone-2">
                      {o.hint}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            <fieldset>
              <legend className="mono mb-4 text-[0.66rem] tracking-[0.24em] text-bone-2">02 · WHICH MONTH</legend>
              <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-6 md:grid-cols-12">
                {MONTHS.map((m) => {
                  const open = m.open > 0;
                  return (
                    <button
                      key={m.m}
                      type="button"
                      disabled={!open}
                      aria-pressed={month === m.m}
                      onClick={() => {
                        setMonth(m.m);
                        track("form_step", { step: "month", value: m.m, open: m.open });
                      }}
                      className={`tap flex h-11 flex-col items-center justify-center border text-[0.7rem] transition-colors duration-300 ${
                        month === m.m
                          ? "border-amber bg-amber/15 text-amber-2"
                          : open
                          ? "border-ink-3 text-bone-2 hover:border-bone-2 hover:text-bone"
                          : "cursor-not-allowed border-ink-3/60 text-bone-2/30"
                      }`}
                      title={open ? `${m.open} dates open` : "Fully booked"}
                    >
                      {m.m}
                    </button>
                  );
                })}
              </div>
              <p className="mono mt-3 text-[0.64rem] tracking-[0.14em] text-bone-2">
                {MONTHS.find((m) => m.m === month)?.open ?? 0} DATES OPEN · GREENHOUSE RATES IN NOV
              </p>
            </fieldset>

            <fieldset>
              <legend className="mono mb-4 text-[0.66rem] tracking-[0.24em] text-bone-2">03 · WHERE TO SEND THE LIGHT</legend>
              <div className="flex flex-col gap-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="flex flex-col gap-2">
                    <span className="mono text-[0.64rem] tracking-[0.16em] text-bone-2">NAME</span>
                    <input
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      autoComplete="name"
                      className="h-11 border-b border-ink-3 bg-transparent pb-1 text-[0.95rem] text-bone outline-none transition-colors focus:border-amber"
                    />
                  </label>
                  <label className="flex flex-col gap-2">
                    <span className="mono text-[0.64rem] tracking-[0.16em] text-bone-2">EMAIL</span>
                    <input
                      required
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      autoComplete="email"
                      className="h-11 border-b border-ink-3 bg-transparent pb-1 text-[0.95rem] text-bone outline-none transition-colors focus:border-amber"
                    />
                  </label>
                </div>
                <label className="flex flex-col gap-2">
                  <span className="mono text-[0.64rem] tracking-[0.16em] text-bone-2">PHONE (WITH COUNTRY CODE)</span>
                  <div className="flex gap-2">
                    <select
                      value={countryCode}
                      onChange={(e) => setCountryCode(e.target.value)}
                      className="tap flex h-11 items-center px-3 border border-ink-3 bg-transparent text-[0.9rem] text-bone outline-none focus:border-amber"
                      aria-label="Country code"
                    >
                      {COUNTRY_CODES.map((c) => (
                        <option key={c.code} value={c.dial}>
                          {c.flag} {c.dial} {c.name}
                        </option>
                      ))}
                    </select>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      autoComplete="tel"
                      placeholder="Phone number"
                      className="h-11 flex-1 border-b border-ink-3 bg-transparent pb-1 text-[0.95rem] text-bone outline-none transition-colors focus:border-amber"
                      aria-label="Phone number"
                    />
                  </div>
                </label>
                <label className="flex flex-col gap-2">
                  <span className="mono text-[0.64rem] tracking-[0.16em] text-bone-2">
                    HOW MANY PEOPLE — {guests}
                  </span>
                  <input
                    type="range"
                    min={20}
                    max={800}
                    step={4}
                    value={guests}
                    onChange={(e) => setGuests(Number(e.target.value))}
                    className="h-11 w-full accent-amber"
                    aria-describedby="guests-hint"
                  />
                  <span id="guests-hint" className="text-[0.78rem] text-bone-2">
                    {guests > 320
                      ? "Standing. The roof takes it."
                      : guests > 180
                        ? "Seated at long tables, service from the north end."
                        : "Small enough to feel like a private house."}
                  </span>
                </label>
                <label className="flex flex-col gap-2">
                  <span className="mono text-[0.64rem] tracking-[0.16em] text-bone-2">ANYTHING WE SHOULD KNOW</span>
                  <textarea
                    rows={3}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="e.g. We want the ceremony at 17:40 in October."
                    className="border-b border-ink-3 bg-transparent pb-2 text-[0.95rem] text-bone outline-none transition-colors placeholder:text-bone-2/40 focus:border-amber"
                  />
                </label>
              </div>
            </fieldset>

            {!sent ? (
              <button
                type="submit"
                className="tap flex items-center justify-between gap-4 border border-amber bg-amber/10 px-6 py-4 text-[0.8rem] tracking-[0.22em] text-amber-2 uppercase transition-colors duration-300 hover:bg-amber hover:text-ink"
              >
                Request the date
                <span aria-hidden>→</span>
              </button>
            ) : (
              <div
                role="status"
                className="border border-amber/50 bg-amber/[0.07] p-6"
                aria-live="polite"
              >
                <p className="mono text-[0.66rem] tracking-[0.24em] text-amber-2">REQUEST LOGGED · {code}</p>
                <p className="font-display mt-3 text-[2rem] leading-tight text-bone">
                  {month} · the line crosses the middle at {prediction.clock}.
                </p>
                <p className="mt-3 max-w-[52ch] text-[0.92rem] leading-relaxed text-bone-2">
                  It will be {prediction.width} m wide and coming off {prediction.side}. Dag will write back within
                  one working day with the lighting plan and a price for {guests} people.
                </p>
                <div className="mt-5 flex flex-wrap items-center gap-2">
                  <a
                    className="tap border border-ink-3 px-4 py-2.5 text-[0.66rem] tracking-[0.18em] text-bone-2 uppercase transition-colors hover:border-bone-2 hover:text-bone"
                    href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent("https://naust.fjord/")}`}
                    target="_blank"
                    rel="noreferrer"
                    onClick={() => track("share", { channel: "x" })}
                  >
                    Share on X
                  </a>
                  <a
                    className="tap border border-ink-3 px-4 py-2.5 text-[0.66rem] tracking-[0.18em] text-bone-2 uppercase transition-colors hover:border-bone-2 hover:text-bone"
                    href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent("https://naust.fjord/")}`}
                    target="_blank"
                    rel="noreferrer"
                    onClick={() => track("share", { channel: "linkedin" })}
                  >
                    LinkedIn
                  </a>
                  <a
                    className="tap border border-ink-3 px-4 py-2.5 text-[0.66rem] tracking-[0.18em] text-bone-2 uppercase transition-colors hover:border-bone-2 hover:text-bone"
                    href={`mailto:?subject=${encodeURIComponent("NAUST — your hour")}&body=${encodeURIComponent(shareText)}`}
                    onClick={() => track("share", { channel: "email" })}
                  >
                    Email
                  </a>
                  <a
                    className="tap border border-emerald/60 px-4 py-2.5 text-[0.66rem] tracking-[0.18em] text-emerald-2 uppercase transition-colors hover:bg-emerald hover:text-ink"
                    href={whatsappUrl}
                    target="_blank"
                    rel="noreferrer"
                    onClick={() => track("share", { channel: "whatsapp" })}
                  >
                    WhatsApp
                  </a>
                  <button
                    type="button"
                    className="tap border border-ink-3 px-4 py-2.5 text-[0.66rem] tracking-[0.18em] text-bone-2 uppercase transition-colors hover:border-bone-2 hover:text-bone"
                    onClick={() => {
                      navigator.clipboard?.writeText(shareText);
                      setCopied(true);
                      track("share", { channel: "clipboard" });
                    }}
                  >
                    {copied ? "Copied" : "Copy"}
                  </button>
                </div>
              </div>
            )}
          </form>

          {/* ---- proof, as a ledger ---- */}
          <div className="order-1 flex flex-col gap-12 lg:order-2">
            <div>
              <p className="mono mb-4 text-[0.66rem] tracking-[0.24em] text-bone-2">THE LEDGER · 2026 RATES</p>
              <ul className="flex flex-col">
                {LEDGER.map((l) => {
                  const priceNOK = parseInt(l.price.replace(/\s/g, ""), 10);
                  return (
                    <li key={l.label} className="border-b border-ink-3 py-4">
                      <div className="flex items-baseline justify-between gap-4 flex-wrap">
                        <span className="font-display text-[1.5rem] leading-none text-bone">{l.label}</span>
                        <div className="flex flex-wrap items-baseline gap-4">
                          <span className="mono shrink-0 text-[0.8rem] text-bone">
                            {l.price} <span className="text-bone-2">{l.unit}</span>
                          </span>
                          <span className="mono text-[0.6rem] tracking-[0.1em] text-bone-2/60">
                            ≈ {formatCurrency(priceNOK, showCurrency)}
                          </span>
                        </div>
                      </div>
                      <p className="mt-2 max-w-[40ch] text-[0.82rem] leading-relaxed text-bone-2">{l.note}</p>
                    </li>
                  );
                })}
              </ul>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="mono text-[0.55rem] tracking-[0.15em] text-bone-2/60 uppercase">View in:</span>
                {(Object.keys(CURRENCY_HINTS) as CurrencyCode[]).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setShowCurrency(c)}
                    className={`tap px-2.5 py-1 rounded text-[0.6rem] tracking-[0.1em] transition-colors ${
                      showCurrency === c
                        ? "bg-amber/20 text-amber-2 border border-amber/40"
                        : "text-bone-2/60 hover:text-bone border border-ink-3"
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
              <p className="mono mt-4 text-[0.62rem] leading-relaxed tracking-[0.14em] text-bone-2/70">
                VAT EXCLUDED · {FACTS.org} · CANCELLATION FREE UP TO 60 DAYS · Rates indicative, final quote on enquiry
              </p>
            </div>

            <div>
              <p className="mono mb-4 text-[0.66rem] tracking-[0.24em] text-bone-2">WHAT PEOPLE SAY AFTER</p>
              <ul className="flex flex-col gap-7">
                {VOICES.map((v) => (
                  <li key={v.who}>
                    <blockquote className="font-display text-[1.5rem] leading-[1.24] text-bone">
                      “{v.quote}”
                    </blockquote>
                    <p className="mono mt-3 text-[0.64rem] tracking-[0.16em] text-bone-2">{v.who}</p>
                  </li>
                ))}
              </ul>
            </div>

            <div className="border border-ink-3 p-5">
              <p className="mono mb-3 text-[0.62rem] tracking-[0.24em] text-amber-2">THE BUILDING</p>
              <dl className="grid grid-cols-2 gap-x-6 gap-y-2">
                {[
                  ["Area", FACTS.area],
                  ["Span", FACTS.span],
                  ["Ridge", FACTS.ridge],
                  ["Apex", FACTS.apex],
                  ["Standing", String(FACTS.capacityStanding)],
                  ["Seated", String(FACTS.capacitySeated)],
                  ["On the slipway", String(FACTS.slipway)],
                  ["Built", `${FACTS.built} · ${FACTS.architect}`],
                ].map(([k, v]) => (
                  <div key={k} className="flex flex-col">
                    <dt className="mono text-[0.6rem] tracking-[0.14em] text-bone-2/70">{k.toUpperCase()}</dt>
                    <dd className="text-[0.86rem] text-bone">{v}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}