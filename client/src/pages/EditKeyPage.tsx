import { type FormEvent, useState } from "react"
import { api, errorMessage } from "../api.ts"
import { BackLink } from "../components/BackLink.tsx"
import { PasswordGate } from "../components/PasswordGate.tsx"
import { useI18n } from "../i18n.tsx"
import { FIELD, FIELD_LABEL, FORM_ERROR, PAGE_NARROW, PAGE_TITLE } from "../layout.ts"
import { navigate } from "../router.tsx"
import { storeEditKey, storedPassword } from "../storage.ts"

/** Opens an award list for editing on a browser that did not create it. */
export function EditKeyPage() {
  const [password, setPassword] = useState<string | null>(storedPassword)
  const [key, setKey] = useState("")
  const [error, setError] = useState<unknown>(null)
  const { t } = useI18n()
  const [checking, setChecking] = useState(false)

  if (password === null) {
    return (
      <main className={PAGE_NARROW}>
        <div>
          <BackLink to="/">{t.common.back}</BackLink>
        </div>
        <PasswordGate onAccepted={setPassword} />
      </main>
    )
  }
  const activePassword = password

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setChecking(true)
    setError(null)
    try {
      const awardList = await api.lookupAwardList(key, activePassword)
      storeEditKey(awardList.id, key)
      navigate(`/lista/${awardList.id}/editar`)
    } catch (caught) {
      setError(caught)
    } finally {
      setChecking(false)
    }
  }

  return (
    <main className={PAGE_NARROW}>
      <div>
        <BackLink to="/">{t.common.back}</BackLink>
      </div>
      <form className="grid gap-5" onSubmit={handleSubmit}>
        <h1 className={PAGE_TITLE}>{t.editKey.title}</h1>
        <p className="text-fog">{t.editKey.intro}</p>
        <label className={FIELD}>
          <span className={FIELD_LABEL}>{t.editKey.field}</span>
          <input
            type="text"
            className="input text-lg tracking-[0.08em] tabular-nums"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            autoFocus
            required
            placeholder="XXXX-XXXX-XXXX"
            value={key}
            onChange={(event) => setKey(event.target.value)}
          />
        </label>
        {error !== null && (
          <p className={FORM_ERROR} role="alert">
            {errorMessage(error, t.errors)}
          </p>
        )}
        <button type="submit" className="button-primary" disabled={checking}>
          {checking ? t.editKey.looking : t.editKey.submit}
        </button>
      </form>
    </main>
  )
}
