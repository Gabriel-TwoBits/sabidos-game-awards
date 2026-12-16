import "@fontsource-variable/bricolage-grotesque/standard.css"
import "@fontsource/instrument-serif/400-italic.css"
import "./styles.css"
import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { App } from "./App.tsx"

const root = document.getElementById("root")
if (root === null) {
  throw new Error("index.html is missing the #root element")
}

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
