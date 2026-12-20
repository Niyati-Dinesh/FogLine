import { useEffect, useId, useState } from "react";
import { X } from "lucide-react";

const PRESET_GROUPS = [
  {
    name: "North India",
    presets: [
      {
        id: "ndls-lko-gkp",
        label: "NDLS → LKO → GKP",
        origin: "NDLS",
        junction: "LKO",
        destination: "GKP",
        leg1_arrival: "10:30",
        leg2_departure: "11:15",
        transfer_type: "same_station",
      },
      {
        id: "ndls-cnb-lko",
        label: "NDLS → CNB → LKO",
        origin: "NDLS",
        junction: "CNB",
        destination: "LKO",
        leg1_arrival: "08:00",
        leg2_departure: "08:45",
        transfer_type: "same_station",
      },
      {
        id: "del-jai-cdg",
        label: "DEL → JAI → CDG",
        origin: "DEL",
        junction: "JAI",
        destination: "CDG",
        leg1_arrival: "06:30",
        leg2_departure: "08:00",
        transfer_type: "cross_terminal",
      },
    ],
  },
  {
    name: "Kerala",
    presets: [
      {
        id: "srtl-ers-tcr",
        label: "SRTL → ERS → TCR",
        origin: "SRTL",
        junction: "ERS",
        destination: "TCR",
        leg1_arrival: "08:45",
        leg2_departure: "09:20",
        transfer_type: "same_station",
      },
      {
        id: "tvc-ers-tly",
        label: "TVC → ERS → TLY",
        origin: "TVC",
        junction: "ERS",
        destination: "TLY",
        leg1_arrival: "10:15",
        leg2_departure: "11:00",
        transfer_type: "same_station",
      },
      {
        id: "clt-srr-pgt",
        label: "CLT → SRR → PGT",
        origin: "CLT",
        junction: "SRR",
        destination: "PGT",
        leg1_arrival: "07:30",
        leg2_departure: "08:10",
        transfer_type: "same_station",
      },
    ],
  },
];

function normalizePlaceInput(raw) {
  const cleaned = raw.trim().replace(/\s+/g, " ");
  if (!cleaned) return "";
  if (/^[a-zA-Z]{2,5}$/.test(cleaned)) return cleaned.toUpperCase();
  return cleaned
    .split(" ")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ");
}

export default function TripCreationModal({
  isOpen,
  onClose,
  onSubmitTrip,
  isSubmitting,
  connected,
  errorMessage,
}) {
  const titleId = useId();
  const ids = {
    origin: useId(),
    junction: useId(),
    destination: useId(),
    arrival: useId(),
    departure: useId(),
    email: useId(),
  };

  const [origin, setOrigin] = useState("");
  const [junction, setJunction] = useState("");
  const [destination, setDestination] = useState("");
  const [leg1Arrival, setLeg1Arrival] = useState("10:30");
  const [leg2Departure, setLeg2Departure] = useState("11:15");
  const [transferType, setTransferType] = useState("same_station");
  const [familyEmail, setFamilyEmail] = useState("");
  const [activePresetId, setActivePresetId] = useState(null);

  useEffect(() => {
    if (!isOpen) return undefined;
    function onKey(e) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  function applyPreset(p) {
    setOrigin(p.origin);
    setJunction(p.junction);
    setDestination(p.destination);
    setLeg1Arrival(p.leg1_arrival);
    setLeg2Departure(p.leg2_departure);
    setTransferType(p.transfer_type);
    setActivePresetId(p.id);
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (isSubmitting) return;
    onSubmitTrip({
      origin: normalizePlaceInput(origin),
      junction: normalizePlaceInput(junction),
      destination: normalizePlaceInput(destination),
      leg1_arrival: leg1Arrival,
      leg2_departure: leg2Departure,
      transfer_type: transferType,
      family_email: familyEmail.trim(),
    });
  }

  const textProps = {
    type: "text",
    required: true,
    autoComplete: "off",
    autoCorrect: "off",
    autoCapitalize: "words",
    spellCheck: false,
    className: "field",
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#2A2420]/50 p-4"
      role="presentation"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="modal-panel max-h-[92vh] w-full max-w-xl overflow-y-auto p-6 sm:p-8"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id={titleId} className="display text-4xl leading-none">
              New journey
            </h2>
            <p className="mt-1 text-sm t-muted">
              {connected
                ? "Create and evaluate with AWS."
                : "Demo mode saves the journey locally without your email."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="btn btn-ghost !min-h-[36px] !w-9 !px-0"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <div className="mt-6 space-y-3">
          {PRESET_GROUPS.map((g) => (
            <div key={g.name} className="flex flex-wrap items-center gap-2">
              <span className="w-20 text-sm t-muted">{g.name}</span>
              {g.presets.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className="chip"
                  aria-pressed={activePresetId === p.id}
                  onClick={() => applyPreset(p)}
                >
                  {p.label}
                </button>
              ))}
            </div>
          ))}
        </div>

        <form
          onSubmit={handleSubmit}
          autoComplete="off"
          className="mt-6 space-y-5"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="flex flex-col gap-1.5">
              <label htmlFor={ids.origin} className="text-sm t-muted">
                From
              </label>
              <input
                id={ids.origin}
                name="origin"
                placeholder="NDLS or Kochi"
                value={origin}
                onChange={(e) => setOrigin(e.target.value)}
                {...textProps}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor={ids.junction} className="text-sm t-muted">
                Change at
              </label>
              <input
                id={ids.junction}
                name="junction"
                placeholder="LKO or ERS"
                value={junction}
                onChange={(e) => setJunction(e.target.value)}
                {...textProps}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor={ids.destination} className="text-sm t-muted">
                To
              </label>
              <input
                id={ids.destination}
                name="destination"
                placeholder="GKP or Bengaluru"
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                {...textProps}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label htmlFor={ids.arrival} className="text-sm t-muted">
                First leg arrives
              </label>
              <input
                id={ids.arrival}
                name="leg1_arrival"
                type="time"
                required
                value={leg1Arrival}
                onChange={(e) => setLeg1Arrival(e.target.value)}
                className="field num"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor={ids.departure} className="text-sm t-muted">
                Second leg departs
              </label>
              <input
                id={ids.departure}
                name="leg2_departure"
                type="time"
                required
                value={leg2Departure}
                onChange={(e) => setLeg2Departure(e.target.value)}
                className="field num"
              />
            </div>
          </div>

          <fieldset>
            <legend className="mb-1.5 text-sm t-muted">Transfer</legend>
            <div className="flex gap-2">
              {[
                ["same_station", "Same station"],
                ["cross_terminal", "Cross terminal"],
              ].map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  className="chip"
                  aria-pressed={transferType === value}
                  onClick={() => setTransferType(value)}
                >
                  {label}
                </button>
              ))}
            </div>
          </fieldset>

          <div className="flex flex-col gap-1.5">
            <label htmlFor={ids.email} className="text-sm t-muted">
              Family email, optional
            </label>
            <input
              id={ids.email}
              name="recipient_contact_optional"
              type="email"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="family@example.com"
              value={familyEmail}
              onChange={(e) => setFamilyEmail(e.target.value)}
              className="field"
            />
          </div>

          {errorMessage && (
            <p role="alert" className="text-red-300">
              {errorMessage}
            </p>
          )}
          <button
            type="submit"
            disabled={isSubmitting}
            className="btn btn-primary w-full !min-h-[48px]"
          >
            {isSubmitting ? "Creating and evaluating…" : "Create and evaluate"}
          </button>
        </form>
      </div>
    </div>
  );
}
