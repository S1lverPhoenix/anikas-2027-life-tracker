import Dexie, { type EntityTable, type Table } from 'dexie'

export interface Profile {
  id: 'profile'
  currentIdentityStatement: string
  becomingStatementOriginal: string
  becomingStatementCurrent: string
  onboardingCompletedAt: string
  createdAt: string
  updatedAt: string
}

export interface Habit {
  id: string
  name: string
  createdAt: string
  archivedAt?: string
  sortOrder: number
  updatedAt: string
}

export interface CheckIn {
  dateKey: string
  mood: number
  reflectionPromptId: number
  reflectionAnswer: string
  createdAt: string
  updatedAt: string
}

export interface CheckInHabit {
  checkInDate: string
  habitId: string
  completed: boolean
}

export interface Photo {
  id: string
  checkInDate: string
  blob: Blob
  mimeType: string
  fileName: string
  createdAt: string
}

export interface MonthlyRecap {
  yearMonth: string
  averageMood: number
  moodEntryCount: number
  habitConsistencySummary: string
  highlightedPhotoIds: string[]
  whatChangedNote: string
  becomingStatementSnapshot: string
  generatedAt: string
  updatedAt: string
}

export interface JournalEntry {
  id: string
  dateKey: string
  text: string
  createdAt: string
  updatedAt: string
}

export class JournalDatabase extends Dexie {
  profiles!: EntityTable<Profile, 'id'>
  habits!: EntityTable<Habit, 'id'>
  checkIns!: EntityTable<CheckIn, 'dateKey'>
  checkInHabits!: Table<CheckInHabit, [string, string]>
  photos!: EntityTable<Photo, 'id'>
  monthlyRecaps!: EntityTable<MonthlyRecap, 'yearMonth'>
  journalEntries!: EntityTable<JournalEntry, 'id'>

  constructor() {
    super('Anikas2027LifeTracker')

    this.version(1).stores({
      profiles: 'id',
      habits: 'id, archivedAt, sortOrder',
      checkIns: 'dateKey, reflectionPromptId',
      checkInHabits: '[checkInDate+habitId], checkInDate, habitId',
      photos: 'id, checkInDate',
      monthlyRecaps: 'yearMonth',
    })

    this.version(2).stores({
      journalEntries: 'id, dateKey, createdAt',
    })
  }
}

export const database = new JournalDatabase()
