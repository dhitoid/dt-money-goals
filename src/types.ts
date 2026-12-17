export type SpaceType = 'personal' | 'business'
export type TransactionType = 'income' | 'expense'

export interface FinanceTransaction {
  id: string
  title: string
  category: string
  source: string
  type: TransactionType
  amount: number
  date: string
  space: SpaceType
}

export interface Goal {
  id: string
  name: string
  target: number
  saved: number
  deadline: string
}