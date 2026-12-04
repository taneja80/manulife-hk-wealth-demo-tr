export type HealthClaimFlag = {
  status: string
  allow_status_flag_for_advisor: boolean
}

/** Open, advisor-visible requests. Private diagnosis, provider, and amount never enter this object. */
export function advisorHealthClaimSummary(rows: HealthClaimFlag[]) {
  const openCount = rows.filter((row) => row.allow_status_flag_for_advisor && row.status !== 'Paid').length
  return {
    hasOpenHealthRequest: openCount > 0,
    openCount,
  }
}
