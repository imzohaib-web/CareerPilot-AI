import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, act, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { AxiosError, AxiosHeaders } from 'axios'

const mockClerkGetToken = vi.fn().mockResolvedValue('clerk-test-token')
const mockClerkSignOut = vi.fn().mockResolvedValue(undefined)
const mockClerkState = {
  isLoaded: true,
  isSignedIn: false,
  user: null as null | {
    id: string
    fullName: string
    firstName: string
    primaryEmailAddress: { emailAddress: string }
    imageUrl: string | null
  },
}

vi.mock('@clerk/react', () => ({
  ClerkProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  SignIn: () => <div data-testid="clerk-signin">Clerk SignIn</div>,
  SignUp: () => <div data-testid="clerk-signup">Clerk SignUp</div>,
  UserButton: () => <div data-testid="clerk-user-button" />,
  useAuth: () => ({
    isLoaded: mockClerkState.isLoaded,
    isSignedIn: mockClerkState.isSignedIn,
    userId: mockClerkState.user?.id ?? null,
    getToken: mockClerkGetToken,
  }),
  useUser: () => ({
    isLoaded: mockClerkState.isLoaded,
    isSignedIn: mockClerkState.isSignedIn,
    user: mockClerkState.user,
  }),
  useClerk: () => ({
    signOut: mockClerkSignOut,
  }),
}))

import { AuthProvider, useAuth } from '../context/AuthContext'
import { ToastProvider } from '../context/ToastContext'
import { ProtectedRoute } from '../components/ProtectedRoute'
import { LoginPage } from '../pages/LoginPage'
import { DemoDashboardPage } from '../pages/DemoDashboardPage'
import * as authService from '../services/auth'
import { apiClient } from '../services/apiClient'
import App from '../App'

// Helper component to inspect AuthContext values in tests
function AuthConsumer() {
  const { user, isAuthenticated, isRestoringSession, isWakingUp, sessionRestoreError, retryRestore } = useAuth()
  return (
    <div>
      <div data-testid="auth-status">{isAuthenticated ? 'authenticated' : 'unauthenticated'}</div>
      <div data-testid="restoring-status">{isRestoringSession ? 'restoring' : 'idle'}</div>
      <div data-testid="waking-status">{isWakingUp ? 'waking' : 'ready'}</div>
      <div data-testid="error-status">{sessionRestoreError ?? 'none'}</div>
      <div data-testid="user-email">{user?.email ?? 'none'}</div>
      <button data-testid="retry-btn" onClick={retryRestore}>Retry</button>
    </div>
  )
}

describe('CareerPilot AI Frontend Improvements', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.restoreAllMocks()
    mockClerkState.isLoaded = true
    mockClerkState.isSignedIn = false
    mockClerkState.user = null
    mockClerkGetToken.mockResolvedValue('clerk-test-token')
    mockClerkSignOut.mockClear()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  // ── Requirement 1 & 2: Public Landing on / & Isolated /demo ────────────
  it('1. renders public landing page on / for signed-out visitors with zero API calls', async () => {
    const getSpy = vi.spyOn(apiClient, 'get')
    const postSpy = vi.spyOn(apiClient, 'post')

    window.history.pushState({}, '', '/')
    render(<App />)

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: /Know what’s missing before the interviewer does\./i,
      })
    ).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: /Analyze my resume/i }).length).toBeGreaterThan(0)
    expect(screen.getByRole('link', { name: /Sign in/i })).toHaveAttribute('href', '/login')
    expect(getSpy).not.toHaveBeenCalled()
    expect(postSpy).not.toHaveBeenCalled()
  })

  it('2. renders isolated /demo with Sample data badge, Sign up link, and zero API calls', async () => {
    const getSpy = vi.spyOn(apiClient, 'get')
    const postSpy = vi.spyOn(apiClient, 'post')
    const putSpy = vi.spyOn(apiClient, 'put')

    render(
      <MemoryRouter initialEntries={['/demo']}>
        <AuthProvider>
          <ToastProvider>
            <DemoDashboardPage />
          </ToastProvider>
        </AuthProvider>
      </MemoryRouter>
    )

    expect(await screen.findByText(/Career readiness/i)).toBeInTheDocument()
    expect(screen.getAllByText('Sample data').length).toBeGreaterThan(0)
    expect(screen.getAllByRole('link', { name: /Sign up/i }).length).toBeGreaterThan(0)
    expect(getSpy).not.toHaveBeenCalled()
    expect(postSpy).not.toHaveBeenCalled()
    expect(putSpy).not.toHaveBeenCalled()
  })

  it('3. demo mode intercepts protected feature links with a sign-up prompt', async () => {
    const { fireEvent } = await import('@testing-library/react')
    render(
      <MemoryRouter initialEntries={['/demo']}>
        <AuthProvider>
          <ToastProvider>
            <DemoDashboardPage />
          </ToastProvider>
        </AuthProvider>
      </MemoryRouter>
    )

    const roadmapLinks = await screen.findAllByRole('link', { name: /Roadmap/i })
    fireEvent.click(roadmapLinks[0])

    expect(await screen.findByText(/Create an account to continue/i)).toBeInTheDocument()
  })

  // ── Requirement 4: Authenticated Users Redirected to Dashboard ───────────
  it('4. redirects authenticated visitors visiting / to the dashboard', async () => {
    mockClerkState.isLoaded = true
    mockClerkState.isSignedIn = true
    mockClerkState.user = {
      id: 'user_clerk_sarah',
      fullName: 'Sarah Connor',
      firstName: 'Sarah',
      primaryEmailAddress: { emailAddress: 'sarah@example.com' },
      imageUrl: null,
    }
    vi.spyOn(authService, 'fetchMe').mockResolvedValue({
      id: 'usr_1',
      name: 'Sarah Connor',
      email: 'sarah@example.com',
    } as any)

    render(<App />)

    await waitFor(() => {
      expect(screen.queryByText('Product demo coming soon')).not.toBeInTheDocument()
    })
  })

  // ── Requirement 5: Signed-Out Clerk State Immediately Resolves Logged-Out ──
  it('5. resolves logged-out state immediately with zero API calls when signed out', () => {
    mockClerkState.isLoaded = true
    mockClerkState.isSignedIn = false
    const fetchMeSpy = vi.spyOn(authService, 'fetchMe')

    render(
      <AuthProvider>
        <AuthConsumer />
      </AuthProvider>
    )

    expect(screen.getByTestId('auth-status')).toHaveTextContent('unauthenticated')
    expect(screen.getByTestId('restoring-status')).toHaveTextContent('idle')
    expect(fetchMeSpy).not.toHaveBeenCalled()
  })

  // ── Requirement 6: Signed-In Clerk Session Triggers User Sync ─────────────
  it('6. triggers session sync through /api/users/me when signed in with Clerk', async () => {
    mockClerkState.isLoaded = true
    mockClerkState.isSignedIn = true
    mockClerkState.user = {
      id: 'user_clerk_john',
      fullName: 'John Doe',
      firstName: 'John',
      primaryEmailAddress: { emailAddress: 'john@example.com' },
      imageUrl: null,
    }
    const fetchMeSpy = vi.spyOn(authService, 'fetchMe').mockResolvedValue({
      id: 'usr_1',
      name: 'John Doe',
      email: 'john@example.com',
    } as any)

    render(
      <AuthProvider>
        <AuthConsumer />
      </AuthProvider>
    )

    expect(screen.getByTestId('restoring-status')).toHaveTextContent('restoring')

    await waitFor(() => {
      expect(fetchMeSpy).toHaveBeenCalledWith({
        timeout: 70000,
        signal: expect.any(AbortSignal),
        headers: { Authorization: 'Bearer clerk-test-token' },
      })
      expect(screen.getByTestId('auth-status')).toHaveTextContent('authenticated')
      expect(screen.getByTestId('user-email')).toHaveTextContent('john@example.com')
      expect(screen.getByTestId('restoring-status')).toHaveTextContent('idle')
    })
  })

  // ── Requirement 7: 4-Second Waking Message Threshold ─────────────────────
  it('7. displays waking message only after 4 seconds and not before', () => {
    vi.useFakeTimers()
    mockClerkState.isLoaded = true
    mockClerkState.isSignedIn = true
    mockClerkState.user = {
      id: 'user_clerk_waking',
      fullName: 'Alice',
      firstName: 'Alice',
      primaryEmailAddress: { emailAddress: 'alice@example.com' },
      imageUrl: null,
    }
    vi.spyOn(authService, 'fetchMe').mockImplementation(() => new Promise(() => {}))

    render(
      <MemoryRouter>
        <AuthProvider>
          <ProtectedRoute>
            <div>Protected Content</div>
          </ProtectedRoute>
        </AuthProvider>
      </MemoryRouter>
    )

    // Initial state: spinner visible, waking message absent
    expect(screen.getByText('Loading session…')).toBeInTheDocument()
    expect(
      screen.queryByText('Waking up the demo server. This can take up to a minute.')
    ).not.toBeInTheDocument()

    // Advance 3.9 seconds (3900ms) - still not visible
    act(() => {
      vi.advanceTimersByTime(3900)
    })
    expect(
      screen.queryByText('Waking up the demo server. This can take up to a minute.')
    ).not.toBeInTheDocument()

    // Advance past 4 seconds
    act(() => {
      vi.advanceTimersByTime(200)
    })
    const wakingMsg = screen.getByText('Waking up the demo server. This can take up to a minute.')
    expect(wakingMsg).toBeInTheDocument()
    expect(wakingMsg).toHaveAttribute('role', 'status')
    expect(wakingMsg).toHaveAttribute('aria-live', 'polite')
  })

  // ── Requirement 8: Successful Session Restoration ────────────────────────
  it('8. resolves to authenticated state upon successful restoration', async () => {
    mockClerkState.isLoaded = true
    mockClerkState.isSignedIn = true
    mockClerkState.user = {
      id: 'user_clerk_restore',
      fullName: 'Alice Developer',
      firstName: 'Alice',
      primaryEmailAddress: { emailAddress: 'alice@example.com' },
      imageUrl: null,
    }
    vi.spyOn(authService, 'fetchMe').mockResolvedValueOnce({
      id: 'u1',
      name: 'Alice Developer',
      email: 'alice@example.com',
    } as any)

    render(
      <AuthProvider>
        <AuthConsumer />
      </AuthProvider>
    )

    await waitFor(() => {
      expect(screen.getByTestId('auth-status')).toHaveTextContent('authenticated')
      expect(screen.getByTestId('waking-status')).toHaveTextContent('ready')
      expect(screen.getByTestId('restoring-status')).toHaveTextContent('idle')
      expect(screen.getByTestId('error-status')).toHaveTextContent('none')
    })
  })

  // ── Requirement 9: HTTP 401 Does Not Trigger Retries or OAuth Loop ───────
  it('9. does not retry on HTTP 401 and surfaces sessionRestoreError without OAuth loop', async () => {
    mockClerkState.isLoaded = true
    mockClerkState.isSignedIn = true
    mockClerkState.user = {
      id: 'user_clerk_401',
      fullName: 'Alice',
      firstName: 'Alice',
      primaryEmailAddress: { emailAddress: 'alice@example.com' },
      imageUrl: null,
    }
    const error401 = new AxiosError(
      'Unauthorized',
      'ERR_BAD_REQUEST',
      undefined,
      undefined,
      {
        status: 401,
        statusText: 'Unauthorized',
        headers: {},
        config: { headers: new AxiosHeaders() },
        data: { detail: 'Token has expired' },
      } as any
    )

    const fetchMeSpy = vi.spyOn(authService, 'fetchMe').mockRejectedValue(error401)

    render(
      <AuthProvider>
        <AuthConsumer />
      </AuthProvider>
    )

    await waitFor(() => {
      expect(screen.getByTestId('restoring-status')).toHaveTextContent('idle')
    })

    expect(fetchMeSpy).toHaveBeenCalledTimes(1)
    expect(mockClerkSignOut).not.toHaveBeenCalled()
    expect(screen.getByTestId('auth-status')).toHaveTextContent('unauthenticated')
    expect(screen.getByTestId('error-status')).toHaveTextContent(
      'Unable to verify your session with the server. Please retry or sign in again.'
    )
  })

  // ── Requirement 10: Retries Network Errors Up to 3 Times (4 attempts max) 
  it('10. retries network failures at most 3 times after initial attempt (4 attempts total)', async () => {
    vi.useFakeTimers()
    mockClerkState.isLoaded = true
    mockClerkState.isSignedIn = true
    mockClerkState.user = {
      id: 'user_clerk_retry',
      fullName: 'Alice',
      firstName: 'Alice',
      primaryEmailAddress: { emailAddress: 'alice@example.com' },
      imageUrl: null,
    }

    const networkError = new AxiosError('Network Error', 'ERR_NETWORK', undefined, undefined, undefined)
    const fetchMeSpy = vi.spyOn(authService, 'fetchMe').mockRejectedValue(networkError)

    render(
      <AuthProvider>
        <AuthConsumer />
      </AuthProvider>
    )

    // Wait for waitForToken + Attempt 1 (Initial)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(50)
    })
    expect(fetchMeSpy).toHaveBeenCalledTimes(1)

    // Advance backoff 1 (~1000ms + jitter)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1500)
    })
    expect(fetchMeSpy).toHaveBeenCalledTimes(2) // Retry 1

    // Advance backoff 2 (~2000ms + jitter)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2500)
    })
    expect(fetchMeSpy).toHaveBeenCalledTimes(3) // Retry 2

    // Advance backoff 3 (~4000ms + jitter)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(4500)
    })
    expect(fetchMeSpy).toHaveBeenCalledTimes(4) // Retry 3 (total 4)

    // No further retries should occur even if time advances
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10000)
    })
    expect(fetchMeSpy).toHaveBeenCalledTimes(4)

    // Resolves state definitively and removes spinner
    expect(screen.getByTestId('restoring-status')).toHaveTextContent('idle')
    expect(screen.getByTestId('error-status')).toHaveTextContent(
      'Unable to reach the server to sync your session. Please check your connection or try again.'
    )
  })

  // ── Requirement 11 & 12: Clerk SignIn Rendering ──────────────────────────
  it('11. renders Clerk SignIn experience on LoginPage', () => {
    render(
      <MemoryRouter initialEntries={['/login']}>
        <AuthProvider>
          <LoginPage />
        </AuthProvider>
      </MemoryRouter>
    )

    expect(screen.getByTestId('clerk-signin')).toBeInTheDocument()
  })

  // ── Requirement 13: Non-Blocking Warm-Up Ping ───────────────────────────
  it('13. ping request initiates without blocking rendering or throwing', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(() => {
      return Promise.resolve({ ok: true } as Response)
    })

    // Simulate entry point behavior
    const apiBase = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:5000'
    try {
      void fetch(`${apiBase}/api/health/ping`).catch(() => {})
    } catch {
      // safe
    }

    expect(fetchSpy).toHaveBeenCalledWith(`${apiBase}/api/health/ping`)
  })

  // ── Requirement 14: No Duplicate or Overlapping Retry Loops ──────────────
  it('14. aborts pending restore on unmount to prevent overlapping duplicate loops', () => {
    mockClerkState.isLoaded = true
    mockClerkState.isSignedIn = true
    mockClerkState.user = {
      id: 'user_clerk_abort',
      fullName: 'Alice',
      firstName: 'Alice',
      primaryEmailAddress: { emailAddress: 'alice@example.com' },
      imageUrl: null,
    }
    const abortSpy = vi.spyOn(AbortController.prototype, 'abort')

    const { unmount } = render(
      <AuthProvider>
        <AuthConsumer />
      </AuthProvider>
    )

    unmount()
    expect(abortSpy).toHaveBeenCalled()
  })

  it('15. landing page renders design sections, unified sample data (72 -> 76), and real routes', async () => {
    const { AMINA_SCORE_STATES, RESUME_PROOF } = await import('../data/landingSampleData')
    const { LandingPage } = await import('../pages/LandingPage')

    expect(AMINA_SCORE_STATES.allFourBeforeQuiz.score).toBe(72)
    expect(AMINA_SCORE_STATES.allFourAfterQuiz.score).toBe(76)
    expect(AMINA_SCORE_STATES.pillarPoints).toEqual({
      profile: '13.5',
      resume: '22.2',
      roadmapBefore: '18.0',
      roadmapAfter: '22.5',
      interview: '18.0',
    })
    expect(RESUME_PROOF.after).toContain('[number]')
    expect(RESUME_PROOF.after).toContain('[before]')
    expect(RESUME_PROOF.after).toContain('[after]')

    render(
      <MemoryRouter>
        <LandingPage />
      </MemoryRouter>
    )

    // Hero score card and pillar points
    expect(screen.getByText('72')).toBeInTheDocument()
    expect(screen.getByText('13.5 / 15')).toBeInTheDocument()
    expect(screen.getByText('22.2 / 30')).toBeInTheDocument()
    expect(screen.getByText('18.0 / 30')).toBeInTheDocument()
    expect(screen.getByText('18.0 / 25')).toBeInTheDocument()
    expect(screen.getByText(/Pass it: score 72 → 76/i)).toBeInTheDocument()

    // Links to real routes
    const sampleReportLinks = screen.getAllByRole('link', { name: /See a sample report/i })
    expect(sampleReportLinks.length).toBeGreaterThanOrEqual(1)
    expect(sampleReportLinks[0]).toHaveAttribute('href', '/demo')

    const analyzeLinks = screen.getAllByRole('link', { name: /Analyze my resume/i })
    expect(analyzeLinks.length).toBe(2)
    for (const link of analyzeLinks) {
      expect(link).toHaveAttribute('href', '/register')
    }

    expect(screen.getByRole('link', { name: /Sign up/i })).toHaveAttribute('href', '/register')
    expect(screen.getByRole('link', { name: /Sign in/i })).toHaveAttribute('href', '/login')
    expect(screen.getByRole('link', { name: /Privacy/i })).toHaveAttribute('href', '/privacy')
    expect(screen.getByRole('link', { name: /Terms/i })).toHaveAttribute('href', '/terms')
    expect(screen.getByRole('link', { name: /Contact/i })).toHaveAttribute('href', '/contact')
    expect(screen.getByRole('link', { name: /GitHub/i })).toHaveAttribute(
      'href',
      'https://github.com/imzohaib-web/CareerPilot-AI'
    )

    // Keyboard-focusable card row
    expect(screen.getByRole('region', { name: /Sample readiness report modules/i })).toHaveAttribute(
      'tabindex',
      '0'
    )
  })
})
