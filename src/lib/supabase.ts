import { createClient } from '@supabase/supabase-js'

const supabaseUrl = 'https://kzvtvbwnmydtipipjhqf.supabase.co'
const supabaseKey = 'sb_publishable_61P-1a7RaOB6FNC9pJ5vYQ_Te8gR1Tf'

export const supabase = createClient(
  supabaseUrl,
  supabaseKey
)