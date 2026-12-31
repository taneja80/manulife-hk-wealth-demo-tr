export function pdfFilename(fullName: string) {
  return `Manulife_Proposal_${fullName.replace(/[^a-zA-Z0-9]+/g, '_')}.pdf`
}
