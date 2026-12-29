import type { AwardListSummary } from "../../shared/awardList.ts"
import { api } from "./api.ts"
import { storedEditKey } from "./storage.ts"

/** The public list this browser holds the edit key of, if any. */
export function findOwnList(awardLists: AwardListSummary[]): AwardListSummary | undefined {
  return awardLists.find((awardList) => storedEditKey(awardList.id) !== null)
}

/**
 * Whether this person already has a public list in the year, besides `exceptId`.
 * TRADEOFF: there are no accounts, so "this person" is whoever holds the edit
 * keys in this browser; enforcing it across devices needs a user identity.
 */
export async function hasOtherPublicList(year: number, exceptId: string | null): Promise<boolean> {
  const { awardLists } = await api.awardListsOfYear(year, [])
  return findOwnList(awardLists.filter((awardList) => awardList.id !== exceptId)) !== undefined
}
