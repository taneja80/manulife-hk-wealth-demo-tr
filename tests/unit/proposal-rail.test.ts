import { describe, expect, it } from 'vitest';
import {
  canClientEsignProposal,
  isDraftProposal,
  proposalRailState,
  proposalsForSurface,
} from '@/lib/ui/proposalRail';

describe('proposal rail visibility', () => {
  const draft = { id: 'draft', rail_status: 'Draft', status: 'Draft' };
  const sent = { id: 'sent', rail_status: 'Sent', status: 'Sent' };
  const signed = { id: 'signed', rail_status: 'Client Approved', status: 'Approved' };

  it('reads rail_status before the legacy status field', () => {
    expect(proposalRailState({ rail_status: 'Sent', status: 'Draft' })).toBe('Sent');
    expect(proposalRailState({ status: 'Draft' })).toBe('Draft');
  });

  it('lets a client e-sign only a proposal that has been sent', () => {
    expect(canClientEsignProposal(draft)).toBe(false);
    expect(canClientEsignProposal(sent)).toBe(true);
    expect(canClientEsignProposal(signed)).toBe(false);
    expect(isDraftProposal(draft)).toBe(true);
  });

  it('hides unsent drafts from the client approvals list and keeps them on the advisor surface', () => {
    const proposals = [draft, sent, signed];
    expect(proposalsForSurface(proposals, 'client').map((proposal) => proposal.id)).toEqual(['sent', 'signed']);
    expect(proposalsForSurface(proposals, 'advisor').map((proposal) => proposal.id)).toEqual([
      'draft',
      'sent',
      'signed',
    ]);
  });
});
