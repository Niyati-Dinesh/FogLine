import { useState } from "react";
import DashboardPage from "./components/DashboardPage";
import LandingPage from "./components/LandingPage";

const CREATE_URL = import.meta.env.VITE_CREATE_TRIP_URL;
const GET_URL = import.meta.env.VITE_GET_TRIP_URL;
const EVAL_URL = import.meta.env.VITE_EVALUATE_RISK_URL;

export default function App() {
  const [view, setView] = useState("landing");
  const [trip, setTrip] = useState(null);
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
      const sep = GET_URL.includes("?") ? "&" : "?";
      const res = await fetch(
        `${GET_URL}${sep}trip_id=${encodeURIComponent(id)}`,
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `Trip ${id} not found`);
      const loaded = data.trip || data;
      setTrip(loaded);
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
      const res = await fetch(CREATE_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not create trip");
      let created = data.trip || data;

      if (created.trip_id && created.survival_score == null) {
        const evalRes = await fetch(EVAL_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ trip_id: created.trip_id }),
        });
        if (evalRes.ok) {
          created = await evalRes.json();
        }
      }

      setTrip(created);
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
      setTrip(data);
      setStatusMessage(
        `Simulated ${data.visibility_m} m visibility for ${data.trip_id}.`,
      );
    } catch (err) {
      setErrorMessage(err.message || "Simulation failed.");
    } finally {
      setIsSimulating(false);
    }
  }

  async function handleFetchLiveWeather(tripId) {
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
      setTrip(data);
      setStatusMessage(
        `Synced live weather for ${data.trip_id} (${data.weather_source || "live"}).`,
      );
    } catch (err) {
      setErrorMessage(err.message || "Weather sync failed.");
    } finally {
      setIsFetchingLive(false);
    }
  }

  async function handleSendAlert(payload) {
    setErrorMessage("");
    const res = await fetch(EVAL_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Failed to send alert");
    setTrip(data);
    return data;
  }

  if (view === "landing") {
    return <LandingPage onEnterDashboard={() => setView("dashboard")} />;
  }

  return (
    <DashboardPage
      trip={trip}
      onBackToLanding={() => setView("landing")}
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
