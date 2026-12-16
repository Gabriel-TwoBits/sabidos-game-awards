import { type FormEvent, useState } from "react"
import { api, errorMessage } from "../api.ts"
import { FIELD, FIELD_LABEL, FORM_ERROR } from "../layout.ts"
import { storePassword } from "../storage.ts"

interface PasswordGateProps {
  onAccepted: (password: string) => void
}

/** Asked once per browser, before anything is created or edited. */
export function PasswordGate({ onAccepted }: PasswordGateProps) {
  const [password, setPassword] = useState("")
  const [error, setError] = useState<string | null>(null)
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
      setError(errorMessage(caught))
    } finally {
      setChecking(false)
    }
  }

  return (
    <form className="grid gap-5" onSubmit={handleSubmit}>
      <h1 className="text-[1.953rem] leading-tight font-bold">Senha do grupo</h1>
      <p className="text-fog">Para criar ou editar uma lista, digite a senha que circulou no grupo.</p>
      <label className={FIELD}>
        <span className={FIELD_LABEL}>Senha</span>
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
          {error}
        </p>
      )}
      <button type="submit" className="button-primary" disabled={checking}>
        {checking ? "Conferindo…" : "Continuar"}
      </button>
    </form>
  )
}
