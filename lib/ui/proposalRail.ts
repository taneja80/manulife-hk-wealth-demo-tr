export function proposalRailState(proposal: {
  rail_status?: string | null;
  status?: string | null;
}): string {
  return String(proposal.rail_status || proposal.status || 'Draft');
}

export function isDraftProposal(proposal: {
  rail_status?: string | null;
  status?: string | null;
}): boolean {
  return proposalRailState(proposal) === 'Draft';
}

export function canClientEsignProposal(proposal: {
  rail_status?: string | null;
  status?: string | null;
}): boolean {
  return proposalRailState(proposal) === 'Sent';
}

export function proposalsForSurface<T extends { rail_status?: string | null; status?: string | null }>(
  proposals: T[],
  surface: 'client' | 'advisor' | 'co_browse',
): T[] {
  if (surface !== 'client') return proposals;
  return proposals.filter((proposal) => !isDraftProposal(proposal));
}
