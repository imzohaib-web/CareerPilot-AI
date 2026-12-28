import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { ClerkProvider } from '@clerk/react'
import '@fontsource-variable/inter'
import './index.css'
import App from './App.tsx'

const CLERK_PUBLISHABLE_KEY = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY

// Fire-and-forget server wake-up ping as early as possible on app load
try {
  const apiBase = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:5000'
  void fetch(`${apiBase}/api/health/ping`).catch(() => {})
} catch {
  // Fire-and-forget ping must never interrupt initialization
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ClerkProvider publishableKey={CLERK_PUBLISHABLE_KEY} afterSignOutUrl="/">
      <App />
    </ClerkProvider>
  </StrictMode>,
)
