import { useEffect, useState } from 'react'
import { database, type CheckIn, type Habit } from '../../db/database'
import { formatDateKey, localDateKey } from '../../lib/dates'

interface CheckInFormProps {
  habits: Habit[]
  onSaved: () => void
  initialDate?: string
}

const moodLabels = ['Very low', 'Low', 'Okay', 'Good', 'Great']

export function CheckInForm({ habits, onSaved, initialDate }: CheckInFormProps) {
  const [dateKey, setDateKey] = useState(initialDate ?? localDateKey())
  const [mood, setMood] = useState<number | null>(null)
  const [answers, setAnswers] = useState<Record<string, boolean>>({})
  const [status, setStatus] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (initialDate) setDateKey(initialDate)
  }, [initialDate])

  useEffect(() => {
    let cancelled = false

    const loadEntry = async () => {
      setLoading(true)
      setStatus('')
      const entry = await database.checkIns.get(dateKey)
      const selections = await database.checkInHabits
        .where('checkInDate')
        .equals(dateKey)
        .toArray()

      if (cancelled) return

      setMood(entry?.mood ?? null)
      setAnswers(
        Object.fromEntries(selections.map((selection) => [selection.habitId, selection.completed]))
      )
      setLoading(false)
    }

    void loadEntry()
    return () => {
      cancelled = true
    }
  }, [dateKey])

  const save = async (event: React.FormEvent) => {
    event.preventDefault()
    if (mood === null) {
      setStatus('Choose a mood before saving.')
      return
    }

    const now = new Date().toISOString()
    const existing = await database.checkIns.get(dateKey)
    const entry: CheckIn = {
      dateKey,
      mood,
      reflectionPromptId: 0,
      reflectionAnswer: '',
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    }

    await database.transaction(
      'rw',
      [database.checkIns, database.checkInHabits],
      async () => {
        await database.checkIns.put(entry)
        await database.checkInHabits.where('checkInDate').equals(dateKey).delete()
        await database.checkInHabits.bulkPut(
          habits.map((habit) => ({
            checkInDate: dateKey,
            habitId: habit.id,
            completed: Boolean(answers[habit.id]),
          }))
        )
      },
    )

    setStatus('Saved. Your check-in is here when you return.')
    onSaved()
  }

  return (
    <form className="check-in" onSubmit={save}>
      <div className="form-heading">
        <div>
          <p className="eyebrow">Daily check-in</p>
          <h2>{formatDateKey(dateKey)}</h2>
        </div>
        <label className="date-field">
          Date
          <input
            type="date"
            value={dateKey}
            max={localDateKey()}
            onChange={(event) => setDateKey(event.target.value)}
          />
        </label>
      </div>

      {loading ? (
        <p className="muted">Loading your check-in...</p>
      ) : (
        <>
          <fieldset>
            <legend>How are you feeling?</legend>
            <div className="mood-grid">
              {[1, 2, 3, 4, 5].map((value) => (
                <button
                  type="button"
                  key={value}
                  className={mood === value ? 'mood-button selected' : 'mood-button'}
                  aria-pressed={mood === value}
                  onClick={() => setMood(value)}
                >
                  <span aria-hidden="true">{['·', '◔', '○', '◕', '●'][value - 1]}</span>
                  <strong>{value}</strong>
                  <small>{moodLabels[value - 1]}</small>
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend>Habits</legend>
            {habits.length === 0 ? (
              <p className="muted">No habits yet. Add one in your journal setup.</p>
            ) : (
              <div className="habit-list">
                {habits.map((habit) => (
                  <label className="habit-option" key={habit.id}>
                    <input
                      type="checkbox"
                      checked={Boolean(answers[habit.id])}
                      onChange={(event) =>
                        setAnswers((current) => ({
                          ...current,
                          [habit.id]: event.target.checked,
                        }))
                      }
                    />
                    <span>{habit.name}</span>
                  </label>
                ))}
              </div>
            )}
          </fieldset>

          <div className="form-actions">
            <button type="submit" className="primary-button">Save check-in</button>
            <p className="status" role="status">{status}</p>
          </div>
        </>
      )}
    </form>
  )
}
