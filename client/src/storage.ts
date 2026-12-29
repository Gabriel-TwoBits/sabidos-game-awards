/**
 * What this browser remembers between visits: the group password, so it is
 * typed once, the edit key of every award list created or opened here, and
 * the language picked by hand.
 */

const PASSWORD_KEY = "sabidos-game-awards:group-password"
const EDIT_KEYS_KEY = "sabidos-game-awards:edit-keys"
const LOCALE_KEY = "sabidos-game-awards:locale"

/** localStorage throws in some private modes; the site still works, it just forgets. */
function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

function write(key: string, value: string | null): void {
  try {
    if (value === null) {
      window.localStorage.removeItem(key)
    } else {
      window.localStorage.setItem(key, value)
    }
  } catch (error) {
    console.warn("localStorage unavailable", error)
  }
}

export function storedPassword(): string | null {
  return read(PASSWORD_KEY)
}

export function storePassword(password: string | null): void {
  write(PASSWORD_KEY, password)
}

function editKeys(): Record<string, string> {
  const raw = read(EDIT_KEYS_KEY)
  if (raw === null) {
    return {}
  }
  try {
    const parsed: unknown = JSON.parse(raw)
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
      return {}
    }
    const keys: Record<string, string> = {}
    for (const [awardListId, key] of Object.entries(parsed)) {
      if (typeof key === "string") {
        keys[awardListId] = key
      }
    }
    return keys
  } catch {
    return {}
  }
}

export function storedEditKey(awardListId: string): string | null {
  return editKeys()[awardListId] ?? null
}

export function storeEditKey(awardListId: string, key: string): void {
  write(EDIT_KEYS_KEY, JSON.stringify({ ...editKeys(), [awardListId]: key }))
}

export function forgetEditKey(awardListId: string): void {
  const { [awardListId]: _forgotten, ...others } = editKeys()
  write(EDIT_KEYS_KEY, JSON.stringify(others))
}

/**
 * Every key held here, safe to send in a header. Keys are kept as typed, and
 * the server ignores the spacing this strips.
 */
export function storedEditKeys(): string[] {
  return Object.values(editKeys()).map((key) => key.replace(/[^\w-]/g, ""))
}

/** Whether this browser holds anything that grants writing: the password or an edit key. */
export function hasStoredSecrets(): boolean {
  return storedPassword() !== null || Object.keys(editKeys()).length > 0
}

/** Removes the password and every edit key; the language picked stays. */
export function forgetStoredSecrets(): void {
  write(PASSWORD_KEY, null)
  write(EDIT_KEYS_KEY, null)
}

export function storedLocale(): string | null {
  return read(LOCALE_KEY)
}

export function storeLocale(locale: string): void {
  write(LOCALE_KEY, locale)
}
