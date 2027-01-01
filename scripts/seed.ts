import { readFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { createClient } from '@supabase/supabase-js'
import { SEED_BATTLECARDS } from '../data/seed-battlecards'
import { SEED_PERSONAS } from '../data/seed-hk-personas'

function loadEnvLocal() {
  const path = resolve(process.cwd(), '.env.local')
  if (!existsSync(path)) return
  for (const line of readFileSync(path, 'utf8').split('\n')) {
    const match = line.match(/^([A-Z0-9_]+)\s*=\s*(.*)$/)
    if (!match || process.env[match[1]]) continue
    process.env[match[1]] = match[2].replace(/^['"]|['"]$/g, '')
  }
}

function sqlValue(value: unknown): string {
  if (value === null || value === undefined) return 'null'
  if (typeof value === 'number') return Number.isFinite(value) ? String(value) : 'null'
  if (typeof value === 'boolean') return value ? 'true' : 'false'
  if (Array.isArray(value)) {
    if (value.every((item) => typeof item === 'string')) return `ARRAY[${value.map((item) => sqlValue(item)).join(', ')}]::text[]`
    return `'${JSON.stringify(value).replaceAll("'", "''")}'::jsonb`
  }
  if (typeof value === 'object') return `'${JSON.stringify(value).replaceAll("'", "''")}'::jsonb`
  return `'${String(value).replaceAll("'", "''")}'`
}

function insertSql(table: string, rows: Array<Record<string, unknown>>) {
  if (rows.length === 0) return ''
  const columns = Object.keys(rows[0])
  const values = rows.map((row) => `(${columns.map((column) => sqlValue(row[column])).join(', ')})`).join(',\n')
  return `insert into ${table} (${columns.join(', ')}) values\n${values};\n`
}

function normalizeHoldingRows() {
  return SEED_PERSONAS.flatMap((person) =>
    person.holdings.map((row) => ({
      ...row,
      client_id: person.id,
      maturity_date: row.maturity_date ?? null,
    })),
  )
}

function normalizeNoteRows() {
  return SEED_PERSONAS.flatMap((person) =>
    person.crm_notes.map((row) => ({
      ...row,
      client_id: person.id,
      is_seed_data: true,
    })),
  )
}

if (process.argv.includes('--sql')) {
  const seedIdsSql = SEED_PERSONAS.map((person) => sqlValue(person.id)).join(', ')
  const clientRows = SEED_PERSONAS.map((person) => ({
    id: person.id, full_name: person.full_name, age: person.age, cohort: person.cohort, occupation: person.occupation,
    household_summary: person.household_summary, annual_income_hkd: person.annual_income_hkd, risk_profile: person.risk_profile,
    preferred_currency: person.preferred_currency, days_since_last_contact: person.days_since_last_contact,
    digital_intent_score: person.digital_intent_score, lapse_risk_flag: person.lapse_risk_flag, is_seed_data: true,
  }))
  const sql = [
    `delete from clients where id in (${seedIdsSql});`,
    'delete from competitor_battlecards where id is not null;',
    insertSql('clients', clientRows),
    insertSql('holdings', normalizeHoldingRows()),
    insertSql('policies', SEED_PERSONAS.flatMap((person) => person.policies.map((row) => ({ ...row, client_id: person.id })))),
    insertSql('goals', SEED_PERSONAS.flatMap((person) => person.goals.map((row) => ({ ...row, client_id: person.id })))),
    insertSql('crm_notes', normalizeNoteRows()),
    insertSql('proposals', SEED_PERSONAS.flatMap((person) => person.proposals.map((row) => ({ ...row, client_id: person.id, is_seed_data: true })))),
    insertSql('competitor_battlecards', SEED_BATTLECARDS.map((card) => ({ ...card }))),
  ].join('\n')
  process.stdout.write(sql)
  process.exit(0)
}

loadEnvLocal()

const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL
const key = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!url || !key) {
  console.error('Missing runtime secrets: SUPABASE_URL (or NEXT_PUBLIC_SUPABASE_URL) and SUPABASE_SERVICE_ROLE_KEY')
  process.exit(1)
}

const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })

async function main() {
  const seedIds = SEED_PERSONAS.map((person) => person.id)
  const { error: deleteClientsError } = await supabase.from('clients').delete().in('id', seedIds)
  if (deleteClientsError) throw new Error(deleteClientsError.message)
  const { error: deleteCardsError } = await supabase.from('competitor_battlecards').delete().not('id', 'is', null)
  if (deleteCardsError) throw new Error(deleteCardsError.message)

  const { error: clientError } = await supabase.from('clients').insert(
    SEED_PERSONAS.map((person) => ({
      id: person.id,
      full_name: person.full_name,
      age: person.age,
      cohort: person.cohort,
      occupation: person.occupation,
      household_summary: person.household_summary,
      annual_income_hkd: person.annual_income_hkd,
      risk_profile: person.risk_profile,
      preferred_currency: person.preferred_currency,
      days_since_last_contact: person.days_since_last_contact,
      digital_intent_score: person.digital_intent_score,
      lapse_risk_flag: person.lapse_risk_flag,
      is_seed_data: true,
    })),
  )
  if (clientError) throw new Error(clientError.message)

  const holdings = normalizeHoldingRows()
  const policies = SEED_PERSONAS.flatMap((person) => person.policies.map((policy) => ({ ...policy, client_id: person.id })))
  const goals = SEED_PERSONAS.flatMap((person) => person.goals.map((item) => ({ ...item, client_id: person.id })))
  const notes = normalizeNoteRows()
  const proposals = SEED_PERSONAS.flatMap((person) => person.proposals.map((item) => ({ ...item, client_id: person.id, is_seed_data: true })))

  const batches: Array<[string, unknown[]]> = [
    ['holdings', holdings],
    ['policies', policies],
    ['goals', goals],
    ['crm_notes', notes],
    ['proposals', proposals],
    ['competitor_battlecards', SEED_BATTLECARDS],
  ]
  for (const [table, rows] of batches) {
    if (rows.length === 0) continue
    const { error } = await supabase.from(table).insert(rows as never)
    if (error) throw new Error(`${table}: ${error.message}`)
  }

  console.log(`Seeded ${SEED_PERSONAS.length} HK personas, ${holdings.length} holdings, ${policies.length} policies, ${proposals.length} proposals, ${SEED_BATTLECARDS.length} battlecards.`)
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error)
  process.exit(1)
})
