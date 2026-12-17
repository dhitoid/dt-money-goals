import type { FinanceTransaction, Goal } from './types'

const TRANSACTIONS_KEY = 'dtmg_transactions_v1'
const GOAL_KEY = 'dtmg_computer_goal_v1'
const GOALS_KEY = 'dtmg_goals_v1'

export function loadTransactions(): FinanceTransaction[] {
  try {
    const raw = localStorage.getItem(TRANSACTIONS_KEY)
    return raw ? JSON.parse(raw) as FinanceTransaction[] : []
  } catch {
    return []
  }
}

export function saveTransactions(items: FinanceTransaction[]) {
  localStorage.setItem(TRANSACTIONS_KEY, JSON.stringify(items))
}

export function loadGoals(): Goal[] {
  try {
    const rawGoals = localStorage.getItem(GOALS_KEY)

    if (rawGoals) {
      return JSON.parse(rawGoals) as Goal[]
    }

    // Migrasi otomatis target lama tanpa menghapus data aslinya.
    const oldRaw = localStorage.getItem(GOAL_KEY)

    if (oldRaw) {
      const oldGoal = JSON.parse(oldRaw) as Omit<Goal, 'id'>

      const migrated: Goal[] = [{
        ...oldGoal,
        id: crypto.randomUUID(),
      }]

      localStorage.setItem(GOALS_KEY, JSON.stringify(migrated))
      return migrated
    }
  } catch {
    // Gunakan target default jika data tidak valid.
  }

  return [{
    id: crypto.randomUUID(),
    name: 'Dana komputer',
    target: 8_000_000,
    saved: 0,
    deadline: '',
  }]
}

export function saveGoals(goals: Goal[]) {
  localStorage.setItem(GOALS_KEY, JSON.stringify(goals))
}

// Kompatibilitas untuk kode lama selama proses upgrade.
export function loadGoal(): Goal {
  return loadGoals()[0] ?? {
    id: crypto.randomUUID(),
    name: 'Dana komputer',
    target: 8_000_000,
    saved: 0,
    deadline: '',
  }
}

export function saveGoal(goal: Goal) {
  const goals = loadGoals()
  const exists = goals.some(item => item.id === goal.id)

  const next = exists
    ? goals.map(item => item.id === goal.id ? goal : item)
    : [...goals, goal]

  saveGoals(next)
}