
import { supabase } from './supabase'

export type ContestRecord = {
  id: number
  title: string
  description: string | null
  organizer: string | null
  tags: string[] | null
  target: string[] | null
  participation_type: string | null
  eligibility_details: string | null
  region: string | null
  start_date: string | null
  deadline: string | null
  submission_type: string[] | null
  submission_requirements: string | null
  prize: string | null
  prize_amount: number | null
  participation_fee: string | null
  official_url: string | null
  image_url: string | null
  created_at: string | null
}

export async function getContests(): Promise<ContestRecord[]> {
  const { data, error } = await supabase
    .from('contests')
    .select('*')
    .order('id', { ascending: false })

  if (error) {
    throw new Error(error.message)
  }

  return (data ?? []) as ContestRecord[]
}
