import { useEffect, useState } from 'react'
import { createTrip, evaluateRisk, getTrip } from './api/foglineApi'
import DashboardPage from './components/DashboardPage'
import LandingPage from './components/LandingPage'

export default function App() {
  const [view, setView] = useState('landing')
  const [activeTrip, setActiveTrip] = useState(null)
  const [isLoading, setIsLoading] = useState(false)
  const [isCreating, setIsCreating] = useState(false)
  const [isSimulating, setIsSimulating] = useState(false)
  const [isFetchingLive, setIsFetchingLive] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [statusMessage, setStatusMessage] = useState('')

  async function handleLookupTrip(tripId) {
    setIsLoading(true)
    setErrorMessage('')
    setStatusMessage('')
    try {
      const data = await getTrip(tripId)
      setActiveTrip(data)
      setStatusMessage(`Loaded trip ${data.trip_id}.`)
    } catch (error) {
      setErrorMessage(error.message || `Unable to load trip ${tripId}.`)
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    handleLookupTrip('FL-9450')
  }, [])

  async function handleCreateTrip(payload) {
    setIsCreating(true)
    setErrorMessage('')
    setStatusMessage('')
    try {
      const created = await createTrip(payload)
      let evaluated = created
      if (created?.trip_id) {
        try {
          evaluated = await evaluateRisk({ trip_id: created.trip_id })
        } catch {
          evaluated = created
        }
      }
      setActiveTrip(evaluated)
      setStatusMessage(`Journey ${evaluated.trip_id} created and evaluated.`)
      return true
    } catch (error) {
      setErrorMessage(error.message || 'Unable to create journey.')
      return false
    } finally {
      setIsCreating(false)
    }
  }

  async function handleSimulateShock(payload) {
    setIsSimulating(true)
    setErrorMessage('')
    setStatusMessage('')
    try {
      const updated = await evaluateRisk(payload)
      setActiveTrip(updated)
      setStatusMessage(
        `Simulated ${payload.override_visibility_m}m visibility with +${payload.leg1_delay_min}m Leg 1 delay.`
      )
    } catch (error) {
      setErrorMessage(error.message || 'Unable to run fog shock simulation.')
    } finally {
      setIsSimulating(false)
    }
  }

  async function handleFetchLiveWeather(tripId) {
    setIsFetchingLive(true)
    setErrorMessage('')
    setStatusMessage('')
    try {
      const updated = await evaluateRisk({ trip_id: tripId })
      setActiveTrip(updated)
      setStatusMessage(
        `Synced live weather for ${updated.trip_id} (${updated.weather_source || 'openweather'}).`
      )
    } catch (error) {
      setErrorMessage(error.message || 'Unable to fetch live weather.')
    } finally {
      setIsFetchingLive(false)
    }
  }

  if (view === 'landing') {
    return (
      <LandingPage
        onEnterDashboard={() => {
          setView('dashboard')
          window.scrollTo({ top: 0, behavior: 'auto' })
        }}
      />
    )
  }

  return (
    <DashboardPage
      trip={activeTrip}
      onBackToLanding={() => {
        setView('landing')
        window.scrollTo({ top: 0, behavior: 'auto' })
      }}
      onLookupTrip={handleLookupTrip}
      onCreateTrip={handleCreateTrip}
      onSimulateShock={handleSimulateShock}
      onFetchLiveWeather={handleFetchLiveWeather}
      isLoading={isLoading}
      isCreating={isCreating}
      isSimulating={isSimulating}
      isFetchingLive={isFetchingLive}
      errorMessage={errorMessage}
      statusMessage={statusMessage}
    />
  )
}