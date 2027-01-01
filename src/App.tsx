import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { database, type CheckIn, type CheckInHabit, type Habit, type JournalEntry, type Photo, type Profile } from './db/database'
import { CheckInForm } from './features/check-in/CheckInForm'
import { dateFromKey, localDateKey } from './lib/dates'
import './App.css'

const trackerNames = ['In my calorie deficit', 'Worked out', 'Read']
const habitColors = ['#4A6B47', '#B36A4A', '#A88B53', '#7C79A8', '#5D8F95']

function App() {
  const [profile, setProfile] = useState<Profile | null>(null)
  const [habits, setHabits] = useState<Habit[]>([])
  const [entries, setEntries] = useState<CheckIn[]>([])
  const [checkInHabits, setCheckInHabits] = useState<CheckInHabit[]>([])
  const [journalEntries, setJournalEntries] = useState<JournalEntry[]>([])
  const [photos, setPhotos] = useState<Photo[]>([])
  const [randomPhotoId, setRandomPhotoId] = useState<string | null>(null)
  const [selectedDate, setSelectedDate] = useState(localDateKey())
  const [expandedCalendar, setExpandedCalendar] = useState(false)
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const date = dateFromKey(localDateKey())
    return new Date(date.getFullYear(), date.getMonth(), 1)
  })
  const [journalText, setJournalText] = useState('')
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [dayDetailsOpen, setDayDetailsOpen] = useState(false)
  const expandedCalendarRef = useRef<HTMLDivElement>(null)
  const expandedMonthRefs = useRef<Record<number, HTMLElement | null>>({})

  const loadData = useCallback(async () => {
    try {
      const now = new Date().toISOString()
      let profileRecord = await database.profiles.get('profile')
      let habitRecords = await database.habits.toArray()

      if (!profileRecord) {
        profileRecord = {
          id: 'profile',
          currentIdentityStatement: '',
          becomingStatementOriginal: '',
          becomingStatementCurrent: '',
          onboardingCompletedAt: now,
          createdAt: now,
          updatedAt: now,
        }
        await database.profiles.put(profileRecord)
      }

      if (habitRecords.length === 0) {
        habitRecords = trackerNames.map((name, sortOrder) => ({
          id: crypto.randomUUID(),
          name,
          createdAt: now,
          sortOrder,
          updatedAt: now,
        }))
        await database.habits.bulkPut(habitRecords)
      }

      const [checkIns, journal, photoRecords, habitSelections] = await Promise.all([
        database.checkIns.orderBy('dateKey').reverse().toArray(),
        database.journalEntries.orderBy('createdAt').reverse().toArray(),
        database.photos.toArray(),
        database.checkInHabits.toArray(),
      ])
      photoRecords.sort((a, b) => b.createdAt.localeCompare(a.createdAt))

      setProfile(profileRecord)
      setHabits(
        habitRecords
          .filter((habit) => !habit.archivedAt && habit.name.trim().toLowerCase() !== 'emotions')
          .sort((a, b) => a.sortOrder - b.sortOrder),
      )
      setEntries(checkIns)
      setCheckInHabits(habitSelections)
      setJournalEntries(journal)
      setPhotos(photoRecords)
      setRandomPhotoId(
        photoRecords.length
          ? photoRecords[Math.floor(Math.random() * photoRecords.length)].id
          : null,
      )
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'The journal could not be opened.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadData()
  }, [loadData])

  const monthLabel = new Intl.DateTimeFormat(undefined, {
    month: 'long',
    year: 'numeric',
  }).format(calendarMonth)

  const calendarDates = useMemo(() => {
    const year = calendarMonth.getFullYear()
    const month = calendarMonth.getMonth()
    const start = new Date(year, month, 1)
    const offset = (start.getDay() + 6) % 7
    start.setDate(start.getDate() - offset)
    return Array.from({ length: 42 }, (_, index) => {
      const date = new Date(start)
      date.setDate(start.getDate() + index)
      return date
    })
  }, [calendarMonth])

  const entryByDate = useMemo(
    () => new Map(entries.map((entry) => [entry.dateKey, entry])),
    [entries],
  )

  const selectionsByDate = useMemo(() => {
    const selections = new Map<string, CheckInHabit[]>()
    checkInHabits.forEach((selection) => {
      const dateSelections = selections.get(selection.checkInDate) ?? []
      dateSelections.push(selection)
      selections.set(selection.checkInDate, dateSelections)
    })
    return selections
  }, [checkInHabits])

  const selectedEntry = entryByDate.get(selectedDate)
  const selectedJournalEntries = journalEntries.filter((entry) => entry.dateKey === selectedDate)
  const selectedHabitSelections = selectionsByDate.get(selectedDate) ?? []

  const randomPhoto = photos.find((photo) => photo.id === randomPhotoId) ?? null

  const uploadPhoto = async (file?: File) => {
    if (!file) return
    const now = new Date().toISOString()
    await database.photos.add({
      id: crypto.randomUUID(),
      checkInDate: selectedDate,
      blob: file,
      mimeType: file.type,
      fileName: file.name,
      createdAt: now,
    })
    await loadData()
  }

  const addJournalEntry = async (event: React.FormEvent) => {
    event.preventDefault()
    const text = journalText.trim()
    if (!text) return
    const now = new Date().toISOString()
    await database.journalEntries.add({
      id: crypto.randomUUID(),
      dateKey: selectedDate,
      text,
      createdAt: now,
      updatedAt: now,
    })
    setJournalText('')
    await loadData()
  }

  const moveMonth = (amount: number) => {
    setCalendarMonth((current) => new Date(current.getFullYear(), current.getMonth() + amount, 1))
  }

  useEffect(() => {
    if (!expandedCalendar) return
    const month = calendarMonth.getMonth()
    const timer = window.setTimeout(() => {
      expandedMonthRefs.current[month]?.scrollIntoView({ block: 'start' })
    }, 0)
    return () => window.clearTimeout(timer)
  }, [expandedCalendar, calendarMonth])

  useEffect(() => {
    if (!expandedCalendar) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setExpandedCalendar(false)
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', closeOnEscape)
    }
  }, [expandedCalendar])

  if (loading) return <main className="loading-screen">Opening your journal...</main>
  if (loadError) {
    return (
      <main className="loading-screen error-screen">
        <div>
          <h1>We could not open your journal.</h1>
          <p>{loadError}</p>
          <button type="button" className="primary-button" onClick={() => window.location.reload()}>
            Try again
          </button>
        </div>
      </main>
    )
  }
  if (!profile) return null

  return (
    <div className="app-shell">
      <header className="home-header">
        <div>
          <p className="eyebrow">Anika's 2027 Life Tracker</p>
          <h1>How's it going?</h1>
          <p className="intro">A quiet place to notice your days, your habits, and your growth.</p>
        </div>
      </header>

      <div className="habit-ticker" aria-label="Habits I'm tracking">
        <div className="ticker-track">
          {[0, 1, 2].map((copy) => (
            <div className="ticker-group" key={copy} aria-hidden={copy !== 0}>
              {habits.map((habit) => (
                <span key={`${copy}-${habit.id}`}><b>✦</b> {habit.name}</span>
              ))}
            </div>
          ))}
        </div>
      </div>

      <main className="dashboard">
        <section className="widget photo-widget">
          <div className="widget-heading">
            <div><p className="eyebrow">A moment to notice</p><h2>Photo corner</h2></div>
            <label className="small-button">
              Add photo
              <input type="file" accept="image/*" onChange={(event) => void uploadPhoto(event.target.files?.[0])} />
            </label>
          </div>
          {randomPhoto ? (
            <img src={URL.createObjectURL(randomPhoto.blob)} alt={randomPhoto.fileName} />
          ) : (
            <button className="photo-placeholder" type="button" onClick={() => document.querySelector<HTMLInputElement>('.photo-widget input')?.click()}>
              <span>＋</span>
              <strong>Add a photo</strong>
              <small>Random moments will appear here</small>
            </button>
          )}
        </section>

        <section className="widget check-in-widget">
          <CheckInForm habits={habits} onSaved={() => void loadData()} initialDate={selectedDate} />
        </section>

        <section className={`widget calendar-widget ${expandedCalendar ? 'expanded' : ''}`}>
          <div className="widget-heading">
            <div><p className="eyebrow">Your days</p><h2>{monthLabel}</h2></div>
            <div className="calendar-actions">
              <button type="button" onClick={() => moveMonth(-1)} aria-label="Previous month">‹</button>
              <button type="button" onClick={() => moveMonth(1)} aria-label="Next month">›</button>
              <button type="button" onClick={() => setExpandedCalendar((value) => !value)}>
                {expandedCalendar ? 'Compact' : 'Expand'}
              </button>
            </div>
          </div>
          <div className="calendar-grid">
            {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((day, index) => <b key={`${day}-${index}`}>{day}</b>)}
            {calendarDates.map((date) => {
              const key = localDateKey(date)
              const outside = date.getMonth() !== calendarMonth.getMonth()
              const hasEntry = entryByDate.has(key)
              return (
                <button
                  type="button"
                  key={key}
                  className={`${outside ? 'outside ' : ''}${key === selectedDate ? 'selected ' : ''}${hasEntry ? 'has-entry' : ''}`}
                  onClick={() => {
                    setSelectedDate(key)
                    setDayDetailsOpen(true)
                  }}
                >
                  {date.getDate()}
                  <span className="calendar-dots" aria-label={hasEntry ? 'Logged habits' : undefined}>
                    {habits.map((habit) => {
                      const completed = selectionsByDate
                        .get(key)
                        ?.some((selection) => selection.habitId === habit.id && selection.completed)
                      return completed ? (
                        <i
                          key={habit.id}
                          className="calendar-habit-dot"
                          style={{ backgroundColor: habitColors[habit.sortOrder % habitColors.length] }}
                          title={habit.name}
                        />
                      ) : null
                    })}
                  </span>
                </button>
              )
            })}
          </div>
          <p className="calendar-detail">
            {selectedDate === localDateKey() ? 'Today' : selectedDate}: {entryByDate.get(selectedDate)
              ? `Mood ${entryByDate.get(selectedDate)?.mood}/5`
              : 'No check-in yet'}
          </p>
        </section>

        <section className="widget journal-widget">
          <div className="widget-heading">
            <div><p className="eyebrow">Your words</p><h2>Journal</h2></div>
            <span className="muted">{selectedDate}</span>
          </div>
          <form onSubmit={addJournalEntry} className="journal-form">
            <textarea
              value={journalText}
              onChange={(event) => setJournalText(event.target.value)}
              placeholder="Add a thought for this day..."
              rows={3}
            />
            <button type="submit" className="small-button">Save note</button>
          </form>
          <div className="journal-list">
            {journalEntries.length === 0 ? (
              <p className="muted">Your older entries will collect here.</p>
            ) : (
              journalEntries.map((entry) => (
                <article key={entry.id}>
                  <time>{entry.dateKey}</time>
                  <p>{entry.text}</p>
                </article>
              ))
            )}
          </div>
        </section>
        {dayDetailsOpen && (
          <section className="widget day-details" aria-labelledby="day-details-title">
            <div className="widget-heading">
              <div>
                <p className="eyebrow">Day details</p>
                <h2 id="day-details-title">{selectedDate}</h2>
              </div>
              <button type="button" className="close-button" onClick={() => setDayDetailsOpen(false)} aria-label="Close day details">×</button>
            </div>

            <div className="detail-section">
              <h3>Mood</h3>
              <p>{selectedEntry ? `${selectedEntry.mood}/5` : 'No mood logged'}</p>
            </div>

            <div className="detail-section">
              <h3>Habits</h3>
              {habits.length === 0 ? (
                <p className="muted">No habits tracked</p>
              ) : (
                <ul className="detail-habits">
                  {habits.map((habit) => {
                    const completed = selectedHabitSelections.some(
                      (selection) => selection.habitId === habit.id && selection.completed,
                    )
                    return (
                      <li key={habit.id}>
                        <span
                          className="legend-dot"
                          style={{ backgroundColor: habitColors[habit.sortOrder % habitColors.length] }}
                        />
                        {habit.name}
                        <strong>{completed ? 'Done' : 'Not logged'}</strong>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>

            <div className="detail-section">
              <h3>Journal</h3>
              {selectedJournalEntries.length === 0 ? (
                <p className="muted">No journal note for this day</p>
              ) : (
                selectedJournalEntries.map((entry) => <p key={entry.id}>{entry.text}</p>)
              )}
            </div>
          </section>
        )}
      </main>

      {expandedCalendar && (
        <div className="calendar-fullscreen" ref={expandedCalendarRef}>
          <header className="calendar-fullscreen-header">
            <div>
              <p className="eyebrow">Anika's 2027 Life Tracker</p>
              <h2>2027, month by month</h2>
            </div>
            <button type="button" className="close-button" onClick={() => setExpandedCalendar(false)} aria-label="Close expanded calendar">×</button>
          </header>

          <div className="calendar-fullscreen-scroll">
            {Array.from({ length: 12 }, (_, month) => {
              const monthDate = new Date(2027, month, 1)
              const monthLabel = new Intl.DateTimeFormat(undefined, {
                month: 'long',
              }).format(monthDate)
              const monthDates = Array.from({ length: 42 }, (_, index) => {
                const first = new Date(2027, month, 1)
                first.setDate(first.getDate() - ((first.getDay() + 6) % 7))
                const date = new Date(first)
                date.setDate(first.getDate() + index)
                return date
              })

              return (
                <section
                  className="fullscreen-month"
                  key={month}
                  ref={(element) => {
                    expandedMonthRefs.current[month] = element
                  }}
                >
                  <h3>{monthLabel}</h3>
                  <div className="calendar-grid">
                    {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((day, index) => (
                      <b key={`${day}-${index}`}>{day}</b>
                    ))}
                    {monthDates.map((date) => {
                      const key = localDateKey(date)
                      const outside = date.getMonth() !== month
                      const completedHabits = selectionsByDate.get(key)?.filter((selection) => selection.completed) ?? []
                      return (
                        <button
                          type="button"
                          key={key}
                          className={`${outside ? 'outside ' : ''}${key === selectedDate ? 'selected ' : ''}${completedHabits.length ? 'has-entry' : ''}`}
                          onClick={() => {
                            setSelectedDate(key)
                            setCalendarMonth(new Date(2027, month, 1))
                            setExpandedCalendar(false)
                            setDayDetailsOpen(true)
                          }}
                        >
                          {date.getDate()}
                          <span className="calendar-dots">
                            {completedHabits.map((selection) => {
                              const habit = habits.find((item) => item.id === selection.habitId)
                              if (!habit) return null
                              return (
                                <i
                                  key={habit.id}
                                  className="calendar-habit-dot"
                                  style={{ backgroundColor: habitColors[habit.sortOrder % habitColors.length] }}
                                  title={habit.name}
                                />
                              )
                            })}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                </section>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

export default App
