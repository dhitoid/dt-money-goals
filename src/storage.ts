import type { FinanceTransaction, Goal } from './types'

const TRANSACTIONS_KEY = 'dtmg_transactions_v1'
const GOAL_KEY = 'dtmg_computer_goal_v1'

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

export function loadGoal(): Goal {
  try {
    const raw = localStorage.getItem(GOAL_KEY)
    if (raw) return JSON.parse(raw) as Goal
  } catch {
    // Use the default goal if stored data is invalid.
  }
  return { name: 'Dana komputer', target: 8_000_000, saved: 0, deadline: '' }
}

export function saveGoal(goal: Goal) {
  localStorage.setItem(GOAL_KEY, JSON.stringify(goal))
}