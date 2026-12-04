import { getSupabaseAdmin } from '@/lib/supabase'

export type TimelineInsert = {
  case_id?: string | null
  client_id: string
  pillar: string
  actor_role: string
  event_type: string
  title: string
  status_badge: string
  source_system: string
  next_actor?: string | null
  payload?: Record<string, unknown>
}

export async function appendCaseTimeline(row: TimelineInsert) {
  const supabase = getSupabaseAdmin()
  const { data, error } = await supabase
    .from('case_timeline_events')
    .insert({
      case_id: row.case_id ?? null,
      client_id: row.client_id,
      pillar: row.pillar,
      actor_role: row.actor_role,
      event_type: row.event_type,
      title: row.title,
      status_badge: row.status_badge,
      source_system: row.source_system,
      next_actor: row.next_actor ?? null,
      payload: row.payload ?? {},
      is_seed_data: false,
    })
    .select('*')
    .single()
  if (error) throw new Error(error.message)
  return data
}
