import { type FormEvent, useState } from "react"
import { api, errorMessage } from "../api.ts"
import { useI18n } from "../i18n.tsx"
import { FIELD, FIELD_LABEL, FORM_ERROR } from "../layout.ts"
import { storePassword } from "../storage.ts"

interface PasswordGateProps {
  onAccepted: (password: string) => void
}

/** Asked once per browser, before anything is created or edited. */
export function PasswordGate({ onAccepted }: PasswordGateProps) {
  const [password, setPassword] = useState("")
  const [error, setError] = useState<unknown>(null)
  const { t } = useI18n()
  const [checking, setChecking] = useState(false)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setChecking(true)
    setError(null)
    try {
      await api.checkPassword(password)
      storePassword(password)
      onAccepted(password)
    } catch (caught) {
      setError(caught)
    } finally {
      setChecking(false)
    }
  }

  return (
    <form className="grid gap-5" onSubmit={handleSubmit}>
      <h1 className="text-[1.953rem] leading-tight font-bold">{t.password.title}</h1>
      <p className="text-fog">{t.password.intro}</p>
      <label className={FIELD}>
        <span className={FIELD_LABEL}>{t.password.field}</span>
        <input
          className="input"
          type="password"
          autoComplete="current-password"
          autoFocus
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
      </label>
      {error !== null && (
        <p className={FORM_ERROR} role="alert">
          {errorMessage(error, t.errors)}
        </p>
      )}
      <button type="submit" className="button-primary" disabled={checking}>
        {checking ? t.password.checking : t.password.submit}
      </button>
    </form>
  )
}
