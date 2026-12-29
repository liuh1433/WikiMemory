import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import 'glisse/styles.css'
import './index.css'
import './apple.css'
import './liquid.css'
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
