import type { HkTaxOptimizationResult } from '@/lib/types'

const QDAP_TVC_CAP_PER_TAXPAYER = 60000
const VHIS_CAP_PER_INSURED = 8000

export function calculateHkTaxOptimization({
  annualIncomeHkd,
  isJointHousehold = false,
  eligibleVhisMembers = 1,
  existingTvcContributionHkd = 0,
  existingQdapPremiumHkd = 0,
  existingVhisPremiumHkd = 0,
}: {
  annualIncomeHkd: number
  isJointHousehold?: boolean
  eligibleVhisMembers?: number
  existingTvcContributionHkd?: number
  existingQdapPremiumHkd?: number
  existingVhisPremiumHkd?: number
}): HkTaxOptimizationResult {
  const marginalRate =
    annualIncomeHkd >= 600000 ? 0.17 : annualIncomeHkd >= 400000 ? 0.14 : annualIncomeHkd >= 250000 ? 0.1 : 0.06

  const taxpayers = isJointHousehold ? 2 : 1
  const maxQdapTvcCap = QDAP_TVC_CAP_PER_TAXPAYER * taxpayers
  const currentQdapTvcUsedHkd = Math.min(maxQdapTvcCap, existingTvcContributionHkd + existingQdapPremiumHkd)
  const remainingQdapTvcCapHkd = Math.max(0, maxQdapTvcCap - currentQdapTvcUsedHkd)

  const maxVhisCap = VHIS_CAP_PER_INSURED * Math.max(1, eligibleVhisMembers)
  const currentVhisUsedHkd = Math.min(maxVhisCap, existingVhisPremiumHkd)
  const remainingVhisCapHkd = Math.max(0, maxVhisCap - currentVhisUsedHkd)

  const potentialQdapTvcTaxSavingHkd = Math.round(remainingQdapTvcCapHkd * marginalRate)
  const potentialVhisTaxSavingHkd = Math.round(remainingVhisCapHkd * marginalRate)

  return {
    marginalTaxRatePct: Math.round(marginalRate * 100),
    currentQdapTvcUsedHkd,
    remainingQdapTvcCapHkd,
    potentialQdapTvcTaxSavingHkd,
    currentVhisUsedHkd,
    eligibleVhisMembers,
    remainingVhisCapHkd,
    potentialVhisTaxSavingHkd,
    totalPotentialTaxSavingHkd: potentialQdapTvcTaxSavingHkd + potentialVhisTaxSavingHkd,
  }
}
