import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import axios from 'axios'
import { useAuth as useClerkAuth, useClerk, useUser } from '@clerk/react'

import {
  registerTokenProvider,
  registerUnauthorizedHandler,
} from '../services/apiClient'
import * as authService from '../services/auth'
import type { User } from '../types'

interface AuthContextValue {
  user: User | null
  isAuthenticated: boolean
  isRestoringSession: boolean
  isWakingUp: boolean
  sessionRestoreError: string | null
  retryRestore: () => void
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const { isLoaded, isSignedIn, userId, getToken } = useClerkAuth()
  const { user: clerkUser } = useUser()
  const { signOut } = useClerk()

  const [user, setUser] = useState<User | null>(null)
  const [isSyncing, setIsSyncing] = useState<boolean>(false)
  const [isWakingUp, setIsWakingUp] = useState<boolean>(false)
  const [sessionRestoreError, setSessionRestoreError] = useState<string | null>(null)
  const [restoreTrigger, setRestoreTrigger] = useState<number>(0)

  const clerkUserRef = useRef(clerkUser)
  clerkUserRef.current = clerkUser

  const getTokenRef = useRef(getToken)
  getTokenRef.current = getToken

  const logout = useCallback(async () => {
    setUser(null)
    setSessionRestoreError(null)
    await signOut()
  }, [signOut])

  // Register Clerk session token provider on apiClient.
  // Do not auto-signOut Clerk on transient 401s (prevents OAuth redirect loops).
  useEffect(() => {
    registerTokenProvider(() => getTokenRef.current())
    registerUnauthorizedHandler(null)
    return () => {
      registerTokenProvider(null)
      registerUnauthorizedHandler(null)
    }
  }, [])

  const retryRestore = useCallback(() => {
    setSessionRestoreError(null)
    setIsWakingUp(false)
    setRestoreTrigger((n) => n + 1)
  }, [])

  // Sync authenticated Clerk user with Express /api/users/me -> MongoDB.
  // Keyed on stable primitives (isLoaded, isSignedIn, userId, restoreTrigger)
  // so Clerk user object updates never abort/restart an active sync.
  useEffect(() => {
    if (!isLoaded) {
      return
    }

    if (!isSignedIn || !userId) {
      setUser(null)
      setIsSyncing(false)
      setIsWakingUp(false)
      setSessionRestoreError(null)
      return
    }

    let cancelled = false
    const abortController = new AbortController()
    setIsSyncing(true)
    setSessionRestoreError(null)
    setIsWakingUp(false)

    const wakeTimer = setTimeout(() => {
      if (!cancelled) {
        setIsWakingUp(true)
      }
    }, 4000)

    async function waitForToken(): Promise<string | null> {
      for (let i = 0; i < 6; i++) {
        if (cancelled) return null
        try {
          const tok = await getTokenRef.current()
          if (tok) return tok
        } catch {
          // ignore transient token fetch error while Clerk finishes OAuth hydration
        }
        await new Promise((resolve) => setTimeout(resolve, 150))
      }
      return null
    }

    async function syncUser() {
      const token = await waitForToken()
      if (cancelled) return

      if (!token) {
        clearTimeout(wakeTimer)
        setIsWakingUp(false)
        setIsSyncing(false)
        setSessionRestoreError(
          'Your authentication session is still initializing. Please try again.',
        )
        return
      }

      const maxRetries = 3
      let attempt = 0

      while (!cancelled) {
        try {
          const me = await authService.fetchMe({
            timeout: 70000,
            signal: abortController.signal,
            headers: { Authorization: `Bearer ${token}` },
          })
          if (!cancelled) {
            clearTimeout(wakeTimer)
            setIsWakingUp(false)
            setUser(me)
            setSessionRestoreError(null)
            setIsSyncing(false)
          }
          return
        } catch (err: unknown) {
          if (cancelled) return

          if (
            axios.isCancel(err) ||
            (err instanceof Error && err.name === 'CanceledError')
          ) {
            return
          }

          if (axios.isAxiosError(err) && err.response?.status === 401) {
            clearTimeout(wakeTimer)
            setUser(null)
            setIsWakingUp(false)
            setIsSyncing(false)
            setSessionRestoreError(
              'Unable to verify your session with the server. Please retry or sign in again.',
            )
            return
          }

          if (axios.isAxiosError(err) && err.response) {
            clearTimeout(wakeTimer)
            setIsWakingUp(false)
            setIsSyncing(false)
            setSessionRestoreError(
              'Unable to restore session due to a server error. Please try again.',
            )
            return
          }

          if (attempt < maxRetries) {
            attempt++
            const backoffMs = Math.min(
              1000 * Math.pow(2, attempt - 1) + Math.random() * 200,
              5000,
            )
            await new Promise((resolve) => setTimeout(resolve, backoffMs))
          } else {
            clearTimeout(wakeTimer)
            setIsWakingUp(false)
            setIsSyncing(false)
            const cu = clerkUserRef.current
            if (cu) {
              setUser({
                id: cu.id,
                clerkUserId: cu.id,
                name: cu.fullName ?? cu.firstName ?? 'CareerPilot User',
                email: cu.primaryEmailAddress?.emailAddress ?? '',
                imageUrl: cu.imageUrl ?? null,
                created_at: new Date().toISOString(),
              })
            }
            setSessionRestoreError(
              'Unable to reach the server to sync your session. Please check your connection or try again.',
            )
            return
          }
        }
      }
    }

    void syncUser()

    return () => {
      cancelled = true
      abortController.abort()
      clearTimeout(wakeTimer)
    }
  }, [isLoaded, isSignedIn, userId, restoreTrigger])

  // Crucial: treat `isSignedIn && user === null && !sessionRestoreError` as
  // actively restoring so ProtectedRoute never redirects to /login on the
  // render frame before useEffect runs.
  const needsUserSync = Boolean(isLoaded && isSignedIn && user === null && !sessionRestoreError)
  const isRestoringSession = !isLoaded || (Boolean(isSignedIn) && (isSyncing || needsUserSync))
  const isAuthenticated = Boolean(isLoaded && isSignedIn && user !== null)

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated,
        isRestoringSession,
        isWakingUp,
        sessionRestoreError,
        retryRestore,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (context === null) {
    throw new Error('useAuth must be used inside AuthProvider')
  }
  return context
}
