import { useState } from "react";
import DashboardPage from "./components/DashboardPage";
import "./index.css";

const CREATE_URL = import.meta.env.VITE_CREATE_TRIP_URL;
const GET_URL = import.meta.env.VITE_GET_TRIP_URL;
const EVAL_URL = import.meta.env.VITE_EVALUATE_RISK_URL;

const connected = Boolean(CREATE_URL && GET_URL && EVAL_URL);
const minutes = (s) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3, 5));
const clock = (m) =>
  [Math.floor(m / 60) % 24, m % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
function initial() {
  return {
    trip_id: "FL-DEMO",
    origin: "New Delhi",
    junction: "Lucknow",
    destination: "Gorakhpur",
    leg1_arrival: "10:30",
    leg2_departure: "11:15",
    transfer_type: "same_station",
  };
}
function simulate(t, v, d) {
  const transfer = t.transfer_type === "cross_terminal" ? 45 : 15;
  const gap =
    (minutes(t.leg2_departure) - minutes(t.leg1_arrival) + 1440) % 1440;
  const lag = d + (v <= 200 ? 35 : v <= 500 ? 22 : v <= 1000 ? 12 : 0);
  const buffer = gap - transfer - lag;
  const score = Math.max(0, Math.min(100, Math.round(40 + buffer * 2.4)));
  const start = minutes(t.leg1_arrival) + lag + transfer;
  const opts = [25, 55, 80].map((spare, i) => ({
    service_id: "Demo " + ["A", "B", "C"][i],
    departure: clock(start + spare),
    arrival: clock(start + spare + 210 + i * 20),
    spare_buffer_min: spare,
    reliability_score: [83, 94, 90][i],
    transfers: i === 2 ? 1 : 0,
    fare_delta: [180, 90, 0][i],
  }));
  return {
    ...t,
    demo: true,
    visibility_m: v,
    leg1_delay_min: d,
    predicted_delay_min: lag,
    remaining_buffer_min: buffer,
    survival_score: score,
    risk_tier: score >= 75 ? "SAFE" : score >= 40 ? "TIGHT" : "CRITICAL",
    recovery_options: buffer < 15 ? opts : [],
  };
}

function showJourney() {
  requestAnimationFrame(() =>
    document.getElementById("board")?.scrollIntoView(),
  );
}

export default function App() {
  const [trip, setTrip] = useState(() => simulate(initial(), 3000, 0));
  const [isLoading, setIsLoading] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [isSimulating, setIsSimulating] = useState(false);
  const [isFetchingLive, setIsFetchingLive] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [statusMessage, setStatusMessage] = useState("");

  async function handleLookupTrip(rawId) {
    const id = String(rawId || "")
      .trim()
      .toUpperCase();
    if (!id) return;
    setIsLoading(true);
    setErrorMessage("");
    setStatusMessage("");
    try {
      if (id === "FL-DEMO" || !connected) {
        const saved =
          id === "FL-DEMO"
            ? initial()
            : JSON.parse(localStorage.getItem("fogline:" + id));
        if (!saved)
          throw new Error("No local trip found. Check the ID or connect AWS.");
        setTrip(simulate(saved, 3000, 0));
        showJourney();
        return;
      }
      const sep = GET_URL.includes("?") ? "&" : "?";
      const res = await fetch(
        `${GET_URL}${sep}trip_id=${encodeURIComponent(id)}`,
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `Trip ${id} not found`);
      const loaded = data.trip || data;
      setTrip(loaded);
      showJourney();
      setStatusMessage(`Loaded ${loaded.trip_id || id}.`);
    } catch (err) {
      setErrorMessage(err.message || "Could not load trip.");
    } finally {
      setIsLoading(false);
    }
  }

  async function handleCreateTrip(payload) {
    setIsCreating(true);
    setErrorMessage("");
    setStatusMessage("");
    try {
      if (!connected) {
        const saved = {
          ...payload,
          trip_id: "FL-" + crypto.randomUUID().slice(0, 8).toUpperCase(),
        };
        delete saved.family_email;
        localStorage.setItem("fogline:" + saved.trip_id, JSON.stringify(saved));
        setTrip(
          simulate({ ...saved, family_email: payload.family_email }, 3000, 0),
        );
        showJourney();
        return true;
      }
      const res = await fetch(CREATE_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not create trip");
      let created = data.trip || data;

      if (created.trip_id && created.survival_score == null) {
        try {
          const evalRes = await fetch(EVAL_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ trip_id: created.trip_id }),
          });
          const evaluated = await evalRes.json();
          if (!evalRes.ok)
            throw new Error(evaluated.error || "Evaluation failed");
          created = { ...created, ...(evaluated.trip || evaluated) };
        } catch (err) {
          setTrip({ family_email: payload.family_email, ...created });
          setErrorMessage(
            "Trip " +
              created.trip_id +
              " saved. Retry live weather. " +
              err.message,
          );
          showJourney();
          return true;
        }
      }
      setTrip({ family_email: payload.family_email, ...created });
      showJourney();
      setStatusMessage(`Created and evaluated ${created.trip_id}.`);
      return true;
    } catch (err) {
      setErrorMessage(err.message || "Could not create trip.");
      return false;
    } finally {
      setIsCreating(false);
    }
  }

  async function handleSimulateShock(payload) {
    if (trip.demo) {
      setTrip(
        simulate(trip, payload.override_visibility_m, payload.leg1_delay_min),
      );
      setErrorMessage("");
      return;
    }
    setIsSimulating(true);
    setErrorMessage("");
    setStatusMessage("");
    try {
      const res = await fetch(EVAL_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Simulation failed");
      const updated = data.trip || data;
      setTrip((prev) => ({ ...prev, ...updated }));
      setStatusMessage(
        `Simulated ${updated.visibility_m} m visibility for ${updated.trip_id}.`,
      );
    } catch (err) {
      setErrorMessage(err.message || "Simulation failed.");
    } finally {
      setIsSimulating(false);
    }
  }

  async function handleFetchLiveWeather(tripId) {
    if (trip.demo) return;
    setIsFetchingLive(true);
    setErrorMessage("");
    setStatusMessage("");
    try {
      const res = await fetch(EVAL_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ trip_id: tripId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Weather sync failed");
      const updated = data.trip || data;
      setTrip((prev) => ({ ...prev, ...updated }));
      setStatusMessage(
        `Synced live weather for ${updated.trip_id} (${updated.weather_source || "live"}).`,
      );
    } catch (err) {
      setErrorMessage(err.message || "Weather sync failed.");
    } finally {
      setIsFetchingLive(false);
    }
  }

  async function handleSendAlert(payload) {
    if (trip.demo) throw new Error("Demo trips cannot send AWS alerts.");
    setErrorMessage("");
    const res = await fetch(EVAL_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Failed to send alert");
    return data;
  }

  return (
    <DashboardPage
      trip={trip}
      connected={connected}
      onLookupTrip={handleLookupTrip}
      onCreateTrip={handleCreateTrip}
      onSimulateShock={handleSimulateShock}
      onFetchLiveWeather={handleFetchLiveWeather}
      onSendAlert={handleSendAlert}
      isLoading={isLoading}
      isCreating={isCreating}
      isSimulating={isSimulating}
      isFetchingLive={isFetchingLive}
      errorMessage={errorMessage}
      statusMessage={statusMessage}
    />
  );
}
