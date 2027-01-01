export function pdfFilename(fullName: string) {
  const cleaned = String(fullName || '')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
  return `Manulife_Proposal_${cleaned || 'Client'}.pdf`
}
