/**
 * The page's language: the one picked by hand on this browser, else the first
 * of the browser's preferred languages the site speaks, else English.
 */

import { type ReactNode, createContext, use, useEffect, useMemo, useState } from "react"
import { LOCALES, type Locale, MESSAGES, type Messages } from "./messages.ts"
import { storeLocale, storedLocale } from "./storage.ts"

const FALLBACK_LOCALE: Locale = "en"

function isLocale(value: string | null): value is Locale {
  return LOCALES.some((locale) => locale === value)
}

/** "pt", "pt-BR" and "pt-PT" all read the Brazilian text; "en-GB" reads English. */
function matchLocale(languageTag: string): Locale | null {
  const language = languageTag.toLowerCase().split("-")[0]
  return LOCALES.find((locale) => locale.toLowerCase().split("-")[0] === language) ?? null
}

function detectLocale(): Locale {
  const stored = storedLocale()
  if (isLocale(stored)) {
    return stored
  }
  for (const tag of navigator.languages) {
    const match = matchLocale(tag)
    if (match !== null) {
      return match
    }
  }
  return FALLBACK_LOCALE
}

interface I18n {
  locale: Locale
  t: Messages
  setLocale: (locale: Locale) => void
  /** A calendar day stored as UTC midnight, written out in full. */
  formatDate: (day: Date) => string
  /** "A, B e C" or "A, B and C". */
  formatList: (items: string[]) => string
}

const I18nContext = createContext<I18n | null>(null)

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(detectLocale)

  useEffect(() => {
    document.documentElement.lang = locale
  }, [locale])

  const value = useMemo<I18n>(() => {
    const dates = new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: "UTC" })
    const lists = new Intl.ListFormat(locale, { type: "conjunction" })
    return {
      locale,
      t: MESSAGES[locale],
      setLocale: (next) => {
        storeLocale(next)
        setLocaleState(next)
      },
      formatDate: (day) => dates.format(day),
      formatList: (items) => lists.format(items),
    }
  }, [locale])

  return <I18nContext value={value}>{children}</I18nContext>
}

export function useI18n(): I18n {
  const i18n = use(I18nContext)
  if (i18n === null) {
    throw new Error("useI18n needs an I18nProvider above it")
  }
  return i18n
}

/** Two-letter buttons, each labelled with its language's own name. */
export function LanguageSwitch() {
  const { locale, setLocale, t } = useI18n()
  return (
    <div className="flex gap-0.5 rounded-full border border-velvet-raised bg-stage/80 p-0.5 text-sm" role="group" aria-label={t.languageSwitch}>
      {LOCALES.map((option) => (
        <button
          key={option}
          type="button"
          lang={option}
          className="cursor-pointer rounded-full px-2.5 py-1 font-semibold text-fog aria-pressed:bg-velvet-raised aria-pressed:text-paper"
          aria-pressed={option === locale}
          aria-label={MESSAGES[option].languageName}
          onClick={() => setLocale(option)}
        >
          {option.split("-")[0]?.toUpperCase()}
        </button>
      ))}
    </div>
  )
}
