import { useEffect, useState } from "react";
import { Check, Copy, Plus, Search, Send } from "lucide-react";
import { computeStormFromVisibility } from "./AtmosphericStage";
import LandingPage from "./LandingPage";
import { fogWord } from "./FogScene";
import TripCreationModal from "./TripCreationModal";

const COLORS = {
  bad: "#FF7A88",
  warn: "#FFC45C",
  ok: "#62E3A4",
  info: "#9CC8FF",
};

const STATUS_WORDS = {
  ON_TIME: ["On time", "ok"],
  FEASIBLE: ["Possible", "ok"],
  PROTECTED: ["Safe", "ok"],
  DELAYED: ["Running late", "warn"],
  AT_RISK: ["At risk", "warn"],
  DOWNSTREAM_TIGHT: ["Tight", "warn"],
  MISSED: ["Missed", "bad"],
  CASCADED_FAILURE: ["Can\u2019t board", "bad"],
};

const SCENARIOS = [
  { label: "Clear", vis: 2500, delay: 0 },
  { label: "Fog", vis: 800, delay: 20 },
  { label: "Dense fog", vis: 150, delay: 45 },
];

const STEP_COPY = [
  { title: "Your first train", left: "Due", right: "Now" },
  { title: "Changing trains", left: "You need", right: "You\u2019d have" },
  { title: "Your next train", left: "Departs", right: "Outcome" },
];

const PLAN_COLS = "md:grid-cols-[1.5fr_1.3fr_0.8fr_0.8fr_0.7fr_0.7fr_7rem]";

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function addMinutesToHHMM(hhmm, delta) {
  if (!hhmm || typeof hhmm !== "string" || !hhmm.includes(":")) return "--:--";
  const [h, m] = hhmm.split(":").map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return hhmm;
  const total = (((h * 60 + m + Number(delta || 0)) % 1440) + 1440) % 1440;
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

function statusInfo(raw) {
  const key = String(raw || "ON_TIME")
    .trim()
    .toUpperCase();
  const [label, tone] = STATUS_WORDS[key] || [
    key.charAt(0) + key.slice(1).toLowerCase().replace(/_/g, " "),
    "info",
  ];
  return { label, tone, color: COLORS[tone] };
}

function buildNodes(trip) {
  if (!trip) return [];
  if (
    Array.isArray(trip.cascade_timeline) &&
    trip.cascade_timeline.length > 0
  ) {
    return trip.cascade_timeline.slice(0, 3).map((n) => ({
      subtitle: n.location || n.station || n.route || n.segment || "",
      a: n.scheduled_time ?? n.scheduled ?? "--:--",
      b: n.estimated_time ?? n.estimated ?? n.actual_time ?? "--:--",
      status: n.status || "ON_TIME",
    }));
  }
  const delay = Number(trip.predicted_delay_min ?? 0);
  const buffer = Number(trip.remaining_buffer_min ?? 0);
  const req = trip.transfer_type === "cross_terminal" ? 45 : 15;
  return [
    {
      subtitle: `${trip.origin} → ${trip.junction}`,
      a: trip.leg1_arrival || "--:--",
      b: addMinutesToHHMM(trip.leg1_arrival, delay),
      status: delay > 0 ? "DELAYED" : "ON_TIME",
    },
    {
      subtitle: trip.junction,
      a: `${req} min`,
      b: `${buffer + req} min`,
      status: buffer < 0 ? "MISSED" : buffer < 15 ? "AT_RISK" : "FEASIBLE",
    },
    {
      subtitle: `${trip.junction} → ${trip.destination}`,
      a: trip.leg2_departure || "--:--",
      b: buffer < 0 ? "Blocked" : "Boarding OK",
      status:
        buffer < 0
          ? "CASCADED_FAILURE"
          : buffer < 15
            ? "DOWNSTREAM_TIGHT"
            : "PROTECTED",
    },
  ];
}

function Section({ id, title, hint, children }) {
  return (
    <section id={id} className="mt-16 border-t pt-12 hair">
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-2">
        <h2 className="display text-[clamp(1.9rem,3.4vw,2.6rem)] leading-[1.05]">
          {title}
        </h2>
        {hint && <p className="t-muted max-w-md text-sm">{hint}</p>}
      </div>
      <div className="mt-9">{children}</div>
    </section>
  );
}

export default function DashboardPage({
  trip,
  connected,
  onLookupTrip,
  onCreateTrip,
  onSimulateShock,
  onFetchLiveWeather,
  onSendAlert,
  isLoading,
  isCreating,
  isSimulating,
  isFetchingLive,
  errorMessage,
  statusMessage,
}) {
  const [lookupInput, setLookupInput] = useState(trip?.trip_id || "");
  const [simVisibility, setSimVisibility] = useState(1800);
  const [simDelay, setSimDelay] = useState(12);
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [copied, setCopied] = useState(false);
  const [alertEmail, setAlertEmail] = useState("");
  const [isSendingAlert, setIsSendingAlert] = useState(false);
  const [manualAlertSent, setManualAlertSent] = useState(false);
  const [alertFeedback, setAlertFeedback] = useState("");

  useEffect(() => {
    if (!trip) return;
    if (trip.trip_id) setLookupInput(trip.trip_id);
    if (typeof trip.visibility_m === "number")
      setSimVisibility(clamp(trip.visibility_m, 100, 3000));
    if (typeof trip.leg1_delay_min === "number")
      setSimDelay(clamp(trip.leg1_delay_min, 0, 60));
    setSelectedPlan(null);
    setCopied(false);
  }, [trip?.trip_id, trip?.visibility_m, trip?.leg1_delay_min]);

  useEffect(() => {
    setAlertEmail(trip?.family_email || "");
    setManualAlertSent(false);
    setAlertFeedback("");
  }, [trip?.trip_id]);

  const busy =
    isSimulating || isFetchingLive || isSendingAlert || isLoading || isCreating;
  const [edited, setEdited] = useState(null);
  const [lookupOpen, setLookupOpen] = useState(false);
  const pending = trip?.survival_score == null;
  useEffect(() => {
    setEdited(null);
    setAlertFeedback("");
    setManualAlertSent(false);
  }, [trip, selectedPlan]);
  const storm = computeStormFromVisibility(simVisibility);
  const delay = Number(trip?.predicted_delay_min ?? 0);
  const buffer = Number(trip?.remaining_buffer_min ?? 0);
  const req = trip?.transfer_type === "cross_terminal" ? 45 : 15;
  const tier = String(trip?.risk_tier || "SAFE").toUpperCase();
  const tone = tier === "CRITICAL" ? "bad" : tier === "TIGHT" ? "warn" : "ok";
  const color = COLORS[tone];
  const junction = trip?.junction || "the junction";
  const score = clamp(Number(trip?.survival_score) || 0, 0, 100);

  const why = !trip
    ? ""
    : tone === "ok"
      ? `Visibility is ${trip.visibility_m} m and your first train is about ${delay} min late, but you still have ${buffer} min to spare when you change trains.`
      : `${fogWord(trip.visibility_m)} at ${trip.visibility_m} m is slowing your first train by about ${delay} min. ${
          buffer < 0
            ? `You\u2019d be ${Math.abs(buffer)} min short of the ${req} min you need to change trains.`
            : `You\u2019d have only ${buffer} min to spare at the change.`
        }`;

  const nodes = buildNodes(trip);
  const options = Array.isArray(trip?.recovery_options)
    ? trip.recovery_options.slice(0, 3)
    : [];
  const bullets = Array.isArray(trip?.recovery_plan)
    ? trip.recovery_plan.filter(Boolean)
    : [];
  const best = options.length
    ? options.reduce((a, b) =>
        Number(b.reliability_score ?? 0) > Number(a.reliability_score ?? 0)
          ? b
          : a,
      )
    : null;
  const planLabel = (p, i) =>
    p.plan_code || `Plan ${String.fromCharCode(65 + i)}`;
  const chosen = options.find((p, i) => planLabel(p, i) === selectedPlan);

  const baseFamilyNote =
    trip?.family_status_note ||
    bullets.find((l) => String(l).toLowerCase().includes("family")) ||
    (trip
      ? `${trip.trip_id}: ${trip.origin} → ${trip.junction} → ${trip.destination} is ${tone === "ok" ? "on track" : "delayed by fog"}.`
      : "");

  const suggested = chosen
    ? `${baseFamilyNote} Taking ${chosen.service_id} departing ${chosen.departure} (arrives ${chosen.arrival}).`
    : baseFamilyNote;

  const familyNote = edited ?? suggested;

  function submitLookup(e) {
    e.preventDefault();
    const id = lookupInput.trim();
    if (id && !busy) {
      setLookupOpen(false);
      onLookupTrip(id);
    }
  }

  function submitSim(e) {
    e.preventDefault();
    if (!trip?.trip_id || busy) return;
    onSimulateShock({
      trip_id: trip.trip_id,
      override_visibility_m: simVisibility,
      leg1_delay_min: simDelay,
    });
  }

  async function copyNote() {
    if (!familyNote) return;
    try {
      await navigator.clipboard.writeText(familyNote);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  async function handleSendAlert(e) {
    e.preventDefault();
    if (!trip?.trip_id || isSendingAlert) return;
    const payload = {
      trip_id: trip.trip_id,
      force_alert: true,
      family_email: alertEmail.trim(),
      custom_message: familyNote,
      selected_plan: chosen
        ? `${chosen.service_id} (${chosen.departure} -> ${chosen.arrival})`
        : "",
    };

    setIsSendingAlert(true);
    setAlertFeedback("");
    try {
      if (trip.demo) {
        window.location.href =
          "mailto:" +
          encodeURIComponent(alertEmail.trim()).replace("%40", "@") +
          "?subject=FogLine%20trip%20update&body=" +
          encodeURIComponent(familyNote);
        setAlertFeedback(
          "Draft requested. Send it from your mail app or copy the message.",
        );
        return;
      }
      const data = await onSendAlert(payload);
      const sent = data.alert_sent ?? data.trip?.alert_sent;
      setManualAlertSent(sent === true);
      setAlertFeedback(
        sent === false
          ? "AWS did not send the alert."
          : sent === true
            ? "AWS reports the alert was sent."
            : "Request accepted. Delivery is unconfirmed.",
      );
    } catch (err) {
      setAlertFeedback(err.message || "Could not send alert.");
    } finally {
      setIsSendingAlert(false);
    }
  }

  const visColor =
    simVisibility <= 600
      ? COLORS.bad
      : simVisibility <= 1200
        ? COLORS.warn
        : "#ffffff";
  const message = errorMessage || statusMessage;

  return (
    <div className="relative min-h-screen text-white">
      <LandingPage
        storm={storm}
        demo={trip.demo}
        onCreate={() => setModalOpen(true)}
        onFind={() => {
          setLookupInput("");
          setLookupOpen(true);
        }}
      />
      {lookupOpen && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-5"
          onKeyDown={(e) => {
            if (e.key === "Escape") setLookupOpen(false);
          }}
        >
          <form
            role="dialog"
            aria-label="Find trip"
            onSubmit={submitLookup}
            className="modal-panel w-full max-w-md space-y-5 p-7"
          >
            <label htmlFor="trip-lookup" className="display text-3xl">
              Find trip
            </label>
            <input
              autoFocus
              required
              id="trip-lookup"
              className="field w-full"
              placeholder="Trip ID"
              value={lookupInput}
              onChange={(e) => setLookupInput(e.target.value)}
            />
            <p className="t-muted text-sm">
              {connected
                ? "Enter an AWS trip ID or FL-DEMO."
                : "Enter a local trip ID or FL-DEMO."}
            </p>
            <button disabled={busy} className="btn btn-primary">
              <Search size={16} />
              Find trip
            </button>
            <button
              type="button"
              className="btn btn-ghost ml-2"
              onClick={() => setLookupOpen(false)}
            >
              Cancel
            </button>
          </form>
        </div>
      )}
      <main
        id="board"
        className="relative z-10 mx-auto -mt-16 max-w-[1240px] px-6 pb-16 sm:px-10"
      >
        {message && (
          <p
            role={errorMessage ? "alert" : "status"}
            aria-live="polite"
            className="flex items-center gap-2 text-sm rounded-xl bg-slate-950 p-3"
            style={{ color: errorMessage ? COLORS.bad : "var(--muted)" }}
          >
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{ background: errorMessage ? COLORS.bad : COLORS.ok }}
              aria-hidden="true"
            />
            {message}
          </p>
        )}

        {trip ? (
          <>
            <section
              aria-label="Verdict"
              className="grid gap-12 pb-6 pt-12 lg:grid-cols-12"
            >
              <div className="lg:col-span-7">
                <p className="font-mono text-xs uppercase tracking-widest text-sky-200">
                  {trip.demo ? "Demo" : "AWS"} · {trip.trip_id} · Connection
                  score
                </p>
                <div
                  className="mt-5 flex items-center justify-between gap-3"
                  aria-live="polite"
                >
                  <div>
                    <h2 className="display text-[clamp(1.8rem,3vw,2.8rem)] leading-tight">
                      {pending
                        ? "Awaiting evaluation"
                        : Math.abs(buffer) +
                          (buffer < 0 ? " min short" : " min to spare")}
                    </h2>
                    {!pending && (
                      <strong style={{ color }}>
                        {tier} · {trip.visibility_m} m visibility
                      </strong>
                    )}
                  </div>
                  <div
                    className="ring-score"
                    style={{ "--tone": color, "--pct": score + "%" }}
                  >
                    <span>
                      {pending ? "—" : score}
                      <sub className="text-xs">/100</sub>
                    </span>
                  </div>
                </div>
                <div className="railway" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </div>
                <div className="grid grid-cols-3 gap-1 font-semibold sm:text-xl">
                  <span>{trip.origin}</span>
                  <span className="text-center">{trip.junction}</span>
                  <span className="text-right">{trip.destination}</span>
                </div>
                <p className="t-muted mt-5">
                  {pending ? "Use live weather to retry." : why}
                </p>
                {!pending && (
                  <>
                    <dl className="num mt-10 grid grid-cols-3 gap-6 border-t pt-5 hair">
                      <div>
                        <dt className="t-muted text-xs">Fog right now</dt>
                        <dd className="display mt-1 text-[1.8rem] leading-none">
                          {trip.visibility_m} m
                        </dd>
                      </div>
                      <div>
                        <dt className="t-muted text-xs">First train late</dt>
                        <dd className="display mt-1 text-[1.8rem] leading-none">
                          {delay} min
                        </dd>
                      </div>
                      <div>
                        <dt className="t-muted text-xs">Time to spare</dt>
                        <dd
                          className="display mt-1 text-[1.8rem] leading-none"
                          style={{
                            color:
                              buffer < 0
                                ? COLORS.bad
                                : buffer < 15
                                  ? COLORS.warn
                                  : COLORS.ok,
                          }}
                        >
                          {buffer > 0 ? "+" : ""}
                          {buffer} min
                        </dd>
                      </div>
                    </dl>
                  </>
                )}
                <div className="mt-6 flex flex-wrap gap-3">
                  <button
                    className="btn btn-ghost"
                    disabled={busy}
                    onClick={() => setModalOpen(true)}
                  >
                    <Plus size={16} />
                    New journey
                  </button>
                  <a href="#family" className="btn btn-ghost">
                    Family alerts ↓
                  </a>
                </div>
              </div>

              <div className="self-end border-t pt-5 hair lg:col-span-4 lg:col-start-9">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="t-muted text-sm">Fog simulator</p>
                  <div className="flex flex-wrap gap-1.5">
                    {SCENARIOS.map((s) => (
                      <button
                        key={s.label}
                        type="button"
                        className="chip !px-2.5 !py-1 !text-xs"
                        aria-pressed={
                          simVisibility === s.vis && simDelay === s.delay
                        }
                        onClick={() => {
                          setSimVisibility(s.vis);
                          setSimDelay(s.delay);
                          if (trip.demo)
                            onSimulateShock({
                              trip_id: trip.trip_id,
                              override_visibility_m: s.vis,
                              leg1_delay_min: s.delay,
                            });
                        }}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>

                <form onSubmit={submitSim} className="mt-6 space-y-5">
                  <div>
                    <div className="flex items-baseline justify-between">
                      <label htmlFor="sim-vis" className="t-muted text-sm">
                        How far you can see
                      </label>
                      <span
                        className="display num text-[1.7rem] leading-none"
                        style={{ color: visColor }}
                      >
                        {simVisibility} m
                      </span>
                    </div>
                    <input
                      id="sim-vis"
                      type="range"
                      min={100}
                      max={3000}
                      step={50}
                      value={simVisibility}
                      aria-valuetext={`${simVisibility} meters`}
                      onChange={(e) => setSimVisibility(Number(e.target.value))}
                      className="slider mt-2"
                      style={{
                        "--p": `${((simVisibility - 100) / 2900) * 100}%`,
                        "--c": visColor,
                      }}
                    />
                    <div className="t-muted flex justify-between text-xs">
                      <span>Dense fog</span>
                      <span>Clear</span>
                    </div>
                  </div>

                  <div>
                    <div className="flex items-baseline justify-between">
                      <label htmlFor="sim-delay" className="t-muted text-sm">
                        How late your first train is
                      </label>
                      <span
                        className="display num text-[1.7rem] leading-none"
                        style={{
                          color: simDelay >= 30 ? COLORS.bad : "#ffffff",
                        }}
                      >
                        {simDelay} min
                      </span>
                    </div>
                    <input
                      id="sim-delay"
                      type="range"
                      min={0}
                      max={60}
                      step={1}
                      value={simDelay}
                      aria-valuetext={`${simDelay} minutes`}
                      onChange={(e) => setSimDelay(Number(e.target.value))}
                      className="slider mt-2"
                      style={{
                        "--p": `${(simDelay / 60) * 100}%`,
                        "--c": simDelay >= 30 ? COLORS.bad : "#ffffff",
                      }}
                    />
                    <div className="t-muted flex justify-between text-xs">
                      <span>On time</span>
                      <span>1 hour late</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2.5 pt-1">
                    <button
                      type="submit"
                      disabled={!trip.trip_id || busy}
                      className="btn btn-primary"
                    >
                      {isSimulating ? "Working it out…" : "See what happens"}
                    </button>
                    {!trip.demo && (
                      <button
                        type="button"
                        disabled={!trip.trip_id || busy}
                        onClick={() => onFetchLiveWeather(trip.trip_id)}
                        className="btn btn-ghost"
                      >
                        {isFetchingLive ? "Checking…" : "Live weather"}
                      </button>
                    )}
                  </div>
                  {trip.demo && (
                    <p className="t-muted text-xs">
                      Sample schedules, fares and scores.{" "}
                      {connected
                        ? "Create a trip to sync live weather."
                        : "AWS endpoints are not configured."}
                    </p>
                  )}
                </form>
              </div>
            </section>

            {!pending && (
              <Section
                title="What’s happening on your trip"
                hint="The three parts of your journey, in order."
              >
                <ol className="grid gap-10 md:grid-cols-3">
                  {nodes.map((node, i) => {
                    const st = statusInfo(node.status);
                    const copy = STEP_COPY[i] || STEP_COPY[2];
                    return (
                      <li
                        key={i}
                        className="border-t-2 pt-4"
                        style={{ borderColor: st.color }}
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <p className="t-muted text-sm">{copy.title}</p>
                          <p
                            className="text-sm font-medium"
                            style={{ color: st.color }}
                          >
                            {st.label}
                          </p>
                        </div>
                        {node.subtitle && (
                          <p className="display mt-3 text-[1.9rem] leading-none">
                            {node.subtitle}
                          </p>
                        )}
                        <dl className="num mt-5 space-y-1.5 text-sm">
                          <div className="flex justify-between">
                            <dt className="t-muted">{copy.left}</dt>
                            <dd>{node.a}</dd>
                          </div>
                          <div className="flex justify-between">
                            <dt className="t-muted">{copy.right}</dt>
                            <dd className="font-medium">{node.b}</dd>
                          </div>
                        </dl>
                      </li>
                    );
                  })}
                </ol>
              </Section>
            )}

            <Section
              id="recovery"
              title="Backup routes"
              hint={
                options.length
                  ? "Other trains that still get you there."
                  : undefined
              }
            >
              {options.length > 0 ? (
                <>
                  {best && (
                    <div
                      className="mb-10 border-l-2 pl-5"
                      style={{ borderColor: COLORS.ok }}
                    >
                      <p
                        className="text-sm font-medium"
                        style={{ color: COLORS.ok }}
                      >
                        Our pick
                      </p>
                      <p className="display mt-1 text-[clamp(1.8rem,3vw,2.4rem)] leading-[1.1]">
                        Take {best.service_id} at {best.departure}
                      </p>
                      <p className="t-muted mt-2 max-w-2xl">
                        You&rsquo;d arrive at {best.arrival} with{" "}
                        {best.spare_buffer_min} min to spare, and it works{" "}
                        {best.reliability_score}% of the time in this fog.
                      </p>
                      {(trip.bedrock_explanation || trip.risk_reason) && (
                        <p className="t-muted mt-3 max-w-2xl text-sm leading-relaxed">
                          {trip.bedrock_explanation || trip.risk_reason}
                        </p>
                      )}
                    </div>
                  )}

                  <div
                    className={`t-muted hidden gap-x-4 pb-3 pl-4 text-xs md:grid ${PLAN_COLS}`}
                    aria-hidden="true"
                  >
                    <span>Train</span>
                    <span>Departs → arrives</span>
                    <span>Spare</span>
                    <span>Works</span>
                    <span>Changes</span>
                    <span>Fare</span>
                    <span />
                  </div>
                  <ul>
                    {options.map((plan, idx) => {
                      const code = planLabel(plan, idx);
                      const selected = selectedPlan === code;
                      const spare = Number(plan.spare_buffer_min ?? 0);
                      const isBest = best && plan === best;
                      return (
                        <li
                          key={`${code}-${plan.service_id || idx}`}
                          onClick={() => setSelectedPlan(code)}
                          className={`num grid cursor-pointer items-center gap-x-4 gap-y-3 border-t py-5 pl-4 hair ${PLAN_COLS}`}
                          style={
                            isBest
                              ? { boxShadow: `inset 2px 0 0 ${COLORS.ok}` }
                              : undefined
                          }
                        >
                          <div>
                            <p className="display text-[1.5rem] leading-none">
                              {plan.title || code}
                            </p>
                            <p className="t-muted mt-1.5 text-xs">
                              {plan.service_id} · {plan.mode}
                              {isBest && (
                                <span style={{ color: COLORS.ok }}>
                                  {" "}
                                  · Most reliable
                                </span>
                              )}
                            </p>
                          </div>
                          <p className="display text-[1.5rem] leading-none">
                            {plan.departure} <span className="t-muted">→</span>{" "}
                            {plan.arrival}
                          </p>
                          <p
                            style={{
                              color: spare < 15 ? COLORS.warn : COLORS.ok,
                            }}
                          >
                            <span className="t-muted text-xs md:hidden">
                              Spare{" "}
                            </span>
                            {spare} min
                          </p>
                          <p>
                            <span className="t-muted text-xs md:hidden">
                              Works{" "}
                            </span>
                            {plan.reliability_score}%
                          </p>
                          <p>
                            <span className="t-muted text-xs md:hidden">
                              Changes{" "}
                            </span>
                            {plan.transfers === 0 ? "None" : plan.transfers}
                          </p>
                          <p>
                            <span className="t-muted text-xs md:hidden">
                              Fare{" "}
                            </span>
                            {plan.fare_delta != null
                              ? `+₹${plan.fare_delta}`
                              : "—"}
                          </p>
                          <button
                            type="button"
                            aria-pressed={selected}
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedPlan(code);
                            }}
                            className={`btn !min-h-[36px] !px-4 ${selected ? "btn-ink" : "btn-ghost"}`}
                          >
                            {selected ? (
                              <>
                                <Check size={15} aria-hidden="true" />
                                Chosen
                              </>
                            ) : (
                              "Choose"
                            )}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </>
              ) : bullets.length > 0 ? (
                <ul>
                  {bullets.map((b, i) => (
                    <li
                      key={i}
                      className="border-t py-4 text-sm leading-relaxed hair"
                    >
                      {b}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="t-muted">
                  No alternative services are available for this evaluation.
                </p>
              )}
            </Section>

            <Section id="family" title="Keep your family in the loop">
              <div className="grid items-end gap-8 lg:grid-cols-12">
                <div className="lg:col-span-7">
                  {chosen && (
                    <p
                      className="mb-4 flex items-center gap-2 text-sm"
                      style={{ color: COLORS.ok }}
                    >
                      <Check size={16} aria-hidden="true" />
                      You chose {chosen.service_id} at {chosen.departure}.
                    </p>
                  )}
                  <label htmlFor="family-note" className="t-muted text-sm">
                    Message
                  </label>
                  <textarea
                    id="family-note"
                    className="field mt-2 w-full !h-auto"
                    rows={5}
                    value={familyNote}
                    onChange={(e) => {
                      setEdited(e.target.value);
                      setManualAlertSent(false);
                      setAlertFeedback("");
                    }}
                  />
                </div>

                <form
                  onSubmit={handleSendAlert}
                  autoComplete="off"
                  className="space-y-3 lg:col-span-5"
                >
                  <div>
                    <label
                      htmlFor="family-alert-email"
                      className="t-muted block text-xs"
                    >
                      Recipient email {trip.demo ? "" : "(optional)"}
                    </label>
                    <input
                      id="family-alert-email"
                      name="sns_recipient_contact"
                      type="email"
                      autoComplete="off"
                      autoCorrect="off"
                      autoCapitalize="none"
                      spellCheck={false}
                      required={trip.demo}
                      value={alertEmail}
                      onChange={(e) => {
                        setAlertEmail(e.target.value);
                        setAlertFeedback("");
                        setManualAlertSent(false);
                      }}
                      placeholder="family@example.com"
                      className="field mt-1.5 w-full !text-sm"
                    />
                  </div>

                  <p className="t-muted text-xs">
                    {alertFeedback ||
                      (trip.demo
                        ? "Review and send in your email app. Demo trips never contact SNS."
                        : manualAlertSent
                          ? "An alert has been sent via SNS."
                          : "Send an instant update via Amazon SNS or copy the message.")}
                  </p>

                  <div className="flex flex-wrap gap-2.5 pt-1">
                    <button
                      type="submit"
                      disabled={busy || !familyNote.trim()}
                      className="btn btn-primary"
                    >
                      {isSendingAlert ? (
                        "Sending…"
                      ) : manualAlertSent ? (
                        <>
                          <Check size={16} aria-hidden="true" />
                          Alert sent
                        </>
                      ) : (
                        <>
                          <Send size={16} aria-hidden="true" />
                          {trip.demo ? "Open email draft" : "Send alert"}
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={copyNote}
                      className="btn btn-ghost"
                    >
                      {copied ? (
                        <>
                          <Check size={16} aria-hidden="true" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy size={16} aria-hidden="true" />
                          Copy message
                        </>
                      )}
                    </button>
                  </div>
                </form>
              </div>
            </Section>

            <footer className="t-muted mt-20 flex items-center justify-between border-t pt-6 text-xs hair">
              <span className="script text-3xl leading-none text-white">
                FogLine
              </span>
              <span>Winter Hacks 2026 · Bharat Builds Tour</span>
            </footer>
          </>
        ) : (
          <section className="mx-auto mt-24 max-w-md text-center">
            <h1 className="display text-4xl">
              {isLoading ? "Loading your trip…" : "No trip yet"}
            </h1>
            <p className="t-muted mt-3 text-sm">
              Search a trip ID above, or add a route you want us to watch.
            </p>
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="btn btn-primary mt-7"
            >
              <Plus size={16} aria-hidden="true" />
              New journey
            </button>
          </section>
        )}
      </main>

      <TripCreationModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSubmitTrip={async (payload) => {
          const ok = await onCreateTrip(payload);
          if (ok) {
            setModalOpen(false);
          }
        }}
        isSubmitting={isCreating}
        connected={connected}
        errorMessage={errorMessage}
      />
    </div>
  );
}
