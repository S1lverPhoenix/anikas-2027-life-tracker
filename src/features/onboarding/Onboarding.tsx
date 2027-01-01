import { useState } from 'react'
import { database, type Habit, type Profile } from '../../db/database'

interface OnboardingProps {
  onComplete: () => void
}

export function Onboarding({ onComplete }: OnboardingProps) {
  const [currentIdentity, setCurrentIdentity] = useState('')
  const [becoming, setBecoming] = useState('')
  const [habitName, setHabitName] = useState('')
  const [habits, setHabits] = useState<string[]>([])
  const [error, setError] = useState('')

  const addHabit = () => {
    const name = habitName.trim()
    if (!name) return
    if (habits.length >= 5) {
      setError('Choose up to five habits for now.')
      return
    }
    setHabits((current) => [...current, name])
    setHabitName('')
    setError('')
  }

  const finish = async (event: React.FormEvent) => {
    event.preventDefault()

    if (!currentIdentity.trim() || !becoming.trim() || habits.length === 0) {
      setError('Add both reflections and at least one habit.')
      return
    }

    const now = new Date().toISOString()
    const profile: Profile = {
      id: 'profile',
      currentIdentityStatement: currentIdentity.trim(),
      becomingStatementOriginal: becoming.trim(),
      becomingStatementCurrent: becoming.trim(),
      onboardingCompletedAt: now,
      createdAt: now,
      updatedAt: now,
    }
    const records: Habit[] = habits.map((name, sortOrder) => ({
      id: crypto.randomUUID(),
      name,
      createdAt: now,
      sortOrder,
      updatedAt: now,
    }))

    await database.transaction(
      'rw',
      [database.profiles, database.habits],
      async () => {
        await database.profiles.put(profile)
        await database.habits.bulkPut(records)
      },
    )
    onComplete()
  }

  return (
    <main className="onboarding-shell">
      <section className="welcome-card">
        <p className="eyebrow">Anika's 2027 Life Tracker</p>
        <h1>Begin with where you are.</h1>
        <p className="intro">This is a quiet place to notice change, one day at a time.</p>

        <form onSubmit={finish}>
          <label>
            Who am I now?
            <textarea
              value={currentIdentity}
              onChange={(event) => setCurrentIdentity(event.target.value)}
              rows={3}
              placeholder="A few honest words..."
            />
          </label>

          <label>
            Who do I want to become?
            <textarea
              value={becoming}
              onChange={(event) => setBecoming(event.target.value)}
              rows={3}
              placeholder="What kind of life are you growing toward?"
            />
          </label>

          <fieldset>
            <legend>Choose up to five habits</legend>
            <div className="add-habit">
              <input
                value={habitName}
                onChange={(event) => setHabitName(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault()
                    addHabit()
                  }
                }}
                placeholder="e.g. Morning walk"
                maxLength={60}
              />
              <button type="button" onClick={addHabit} disabled={habits.length >= 5}>
                Add
              </button>
            </div>
            <div className="habit-chips">
              {habits.map((habit, index) => (
                <button
                  type="button"
                  key={`${habit}-${index}`}
                  onClick={() => setHabits((current) => current.filter((_, i) => i !== index))}
                  aria-label={`Remove ${habit}`}
                >
                  {habit} ×
                </button>
              ))}
            </div>
          </fieldset>

          {error && <p className="error" role="alert">{error}</p>}
          <button type="submit" className="primary-button">Start my journal</button>
        </form>
      </section>
    </main>
  )
}
