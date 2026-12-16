import { type FormEvent, useState } from "react"
import { api, errorMessage } from "../api.ts"
import { BackLink } from "../components/BackLink.tsx"
import { navigate } from "../router.tsx"
import { storeEditKey } from "../storage.ts"

/** Opens an award list for editing on a browser that did not create it. */
export function EditKeyPage() {
  const [key, setKey] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [checking, setChecking] = useState(false)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setChecking(true)
    setError(null)
    try {
      const awardList = await api.lookupAwardList(key)
      storeEditKey(awardList.id, key)
      navigate(`/lista/${awardList.id}/editar`)
    } catch (caught) {
      setError(errorMessage(caught))
    } finally {
      setChecking(false)
    }
  }

  return (
    <main className="page page-narrow">
      <BackLink to="/">Voltar</BackLink>
      <form className="gate" onSubmit={handleSubmit}>
        <h1 className="gate-title">Editar minha lista</h1>
        <p className="gate-text">Digite a chave de edição que apareceu quando você salvou a lista.</p>
        <label className="field">
          <span className="field-label">Chave de edição</span>
          <input
            type="text"
            className="input-key"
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
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="button-primary" disabled={checking}>
          {checking ? "Procurando…" : "Abrir lista"}
        </button>
      </form>
    </main>
  )
}
