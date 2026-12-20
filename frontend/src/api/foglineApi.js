const CREATE_TRIP_URL = import.meta.env.VITE_CREATE_TRIP_URL
const GET_TRIP_URL = import.meta.env.VITE_GET_TRIP_URL
const EVALUATE_RISK_URL = import.meta.env.VITE_EVALUATE_RISK_URL

function ensureConfigured(url, name) {
  if (!url || !url.trim()) {
    throw new Error(`Missing environment variable ${name}`)
  }
  return url.trim()
}

function unwrapTrip(payload) {
  if (payload && typeof payload === 'object' && payload.trip && typeof payload.trip === 'object') {
    return payload.trip
  }
  return payload
}

async function parseErrorMessage(response) {
  try {
    const data = await response.json()
    return data.error || data.message || `Request failed with status ${response.status}`
  } catch {
    return `Request failed with status ${response.status}`
  }
}

export async function createTrip(tripPayload) {
  const endpoint = ensureConfigured(CREATE_TRIP_URL, 'VITE_CREATE_TRIP_URL')
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(tripPayload),
  })

  if (!response.ok) {
    throw new Error(await parseErrorMessage(response))
  }

  const data = await response.json()
  return unwrapTrip(data)
}

export async function getTrip(tripId) {
  const base = ensureConfigured(GET_TRIP_URL, 'VITE_GET_TRIP_URL')
  const url = new URL(base)
  url.searchParams.set('trip_id', tripId.trim())

  const response = await fetch(url.toString(), {
    method: 'GET',
  })

  if (!response.ok) {
    throw new Error(await parseErrorMessage(response))
  }

  const data = await response.json()
  return unwrapTrip(data)
}

export async function evaluateRisk({ trip_id, override_visibility_m, leg1_delay_min }) {
  const endpoint = ensureConfigured(EVALUATE_RISK_URL, 'VITE_EVALUATE_RISK_URL')
  const payload = { trip_id }
  if (override_visibility_m !== undefined) {
    payload.override_visibility_m = override_visibility_m
  }
  if (leg1_delay_min !== undefined) {
    payload.leg1_delay_min = leg1_delay_min
  }

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  })

  if (!response.ok) {
    throw new Error(await parseErrorMessage(response))
  }

  const data = await response.json()
  return unwrapTrip(data)
}
