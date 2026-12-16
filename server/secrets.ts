/**
 * Award list ids, edit keys and the group password check.
 */

import { createHash, randomBytes, randomInt, timingSafeEqual } from "node:crypto"

/** 9 random bytes encode to 12 URL-safe base64 characters. */
const AWARD_LIST_ID_BYTES = 9

/**
 * Crockford's base32 alphabet: no I, L, O or U, so a key read aloud or copied
 * by hand cannot be mistaken for another.
 */
const EDIT_KEY_ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"
const EDIT_KEY_GROUPS = 3
const EDIT_KEY_GROUP_LENGTH = 4

export function newAwardListId(): string {
  return randomBytes(AWARD_LIST_ID_BYTES).toString("base64url")
}

/** A key such as `7KQ2-M9XD-4TRW`: 60 bits, enough for a friends' site. */
export function newEditKey(): string {
  const groups: string[] = []
  for (let group = 0; group < EDIT_KEY_GROUPS; group++) {
    let chars = ""
    for (let index = 0; index < EDIT_KEY_GROUP_LENGTH; index++) {
      chars += EDIT_KEY_ALPHABET[randomInt(EDIT_KEY_ALPHABET.length)]
    }
    groups.push(chars)
  }
  return groups.join("-")
}

/**
 * Canonical form of a key as typed: case, spaces and dashes do not matter, and
 * the letters Crockford's alphabet leaves out are read as the digits they look
 * like.
 */
export function normalizeEditKey(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[\s-]/g, "")
    .replace(/[IL]/g, "1")
    .replace(/O/g, "0")
}

/** Only the hash is stored, so a leaked database does not hand out edit access. */
export function hashEditKey(raw: string): string {
  return createHash("sha256").update(normalizeEditKey(raw)).digest("hex")
}

/** Constant-time comparison; hashing first makes both sides the same length. */
export function passwordMatches(candidate: string, expected: string): boolean {
  const candidateHash = createHash("sha256").update(candidate).digest()
  const expectedHash = createHash("sha256").update(expected).digest()
  return timingSafeEqual(candidateHash, expectedHash)
}
