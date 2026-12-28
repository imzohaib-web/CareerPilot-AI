import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'

const mockGetToken = vi.fn()
const mockSignOut = vi.fn()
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
  SignIn: () => <div data-testid="clerk-signin">Clerk SignIn Widget</div>,
  SignUp: () => <div data-testid="clerk-signup">Clerk SignUp Widget</div>,
  UserButton: () => <div data-testid="clerk-user-button">UserButton</div>,
  useAuth: () => ({
    isLoaded: mockClerkState.isLoaded,
    isSignedIn: mockClerkState.isSignedIn,
    userId: mockClerkState.user?.id ?? null,
    getToken: mockGetToken,
  }),
  useUser: () => ({
    isLoaded: mockClerkState.isLoaded,
    isSignedIn: mockClerkState.isSignedIn,
    user: mockClerkState.user,
  }),
  useClerk: () => ({
    signOut: mockSignOut,
  }),
}))

import { AuthProvider, useAuth } from '../context/AuthContext'
import { ProtectedRoute } from '../components/ProtectedRoute'
import { LoginPage } from '../pages/LoginPage'
import { RegisterPage } from '../pages/RegisterPage'
import { apiClient, getSessionToken } from '../services/apiClient'
import * as authService from '../services/auth'

function AuthProbe() {
  const { user, isAuthenticated, isRestoringSession, logout } = useAuth()
  return (
    <div>
      <span data-testid="auth-flag">{String(isAuthenticated)}</span>
      <span data-testid="restoring-flag">{String(isRestoringSession)}</span>
      <span data-testid="user-email">{user?.email ?? 'none'}</span>
      <button onClick={() => void logout()}>Logout</button>
    </div>
  )
}

describe('Clerk Frontend Auth Integration', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    mockClerkState.isLoaded = true
    mockClerkState.isSignedIn = false
    mockClerkState.user = null
    mockGetToken.mockReset()
    mockSignOut.mockReset()
  })

  it('renders Clerk SignIn and SignUp experiences on /login and /signup', () => {
    render(
      <MemoryRouter initialEntries={['/login']}>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/signup" element={<RegisterPage />} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>,
    )
    expect(screen.getByTestId('clerk-signin')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /Sign in to CareerPilot/i })).toBeInTheDocument()
    expect(screen.getByText(/Continue your journey towards a stronger career\./i)).toBeInTheDocument()

    render(
      <MemoryRouter initialEntries={['/signup']}>
        <AuthProvider>
          <Routes>
            <Route path="/signup" element={<RegisterPage />} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>,
    )
    expect(screen.getByTestId('clerk-signup')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /Create your CareerPilot account/i })).toBeInTheDocument()
  })

  it('shows loading state while Clerk is restoring session and redirects when unauthenticated', () => {
    mockClerkState.isLoaded = false
    const { rerender } = render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <AuthProvider>
          <Routes>
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <div>Secret Dashboard</div>
                </ProtectedRoute>
              }
            />
            <Route path="/login" element={<div>Login Target</div>} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>,
    )

    expect(screen.getByText(/Loading session/i)).toBeInTheDocument()

    mockClerkState.isLoaded = true
    mockClerkState.isSignedIn = false
    rerender(
      <MemoryRouter initialEntries={['/dashboard']}>
        <AuthProvider>
          <Routes>
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <div>Secret Dashboard</div>
                </ProtectedRoute>
              }
            />
            <Route path="/login" element={<div>Login Target</div>} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>,
    )

    expect(screen.getByText('Login Target')).toBeInTheDocument()
  })

  it('syncs /api/users/me and registers Clerk token provider on Axios', async () => {
    mockClerkState.isLoaded = true
    mockClerkState.isSignedIn = true
    mockClerkState.user = {
      id: 'user_clerk_1',
      fullName: 'Ada Lovelace',
      firstName: 'Ada',
      primaryEmailAddress: { emailAddress: 'ada@example.com' },
      imageUrl: null,
    }
    mockGetToken.mockResolvedValue('clerk-jwt-abc')

    vi.spyOn(authService, 'fetchMe').mockResolvedValue({
      id: 'mongo_id_1',
      clerkUserId: 'user_clerk_1',
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      created_at: '2026-01-01T00:00:00Z',
    })

    render(
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>,
    )

    await waitFor(() => {
      expect(screen.getByTestId('auth-flag')).toHaveTextContent('true')
    })
    expect(screen.getByTestId('user-email')).toHaveTextContent('ada@example.com')

    // Token provider is wired for Axios / streamClient
    const token = await getSessionToken()
    expect(token).toBe('clerk-jwt-abc')
    expect(apiClient.defaults.headers['Content-Type']).toBe('application/json')
  })

  it('prevents OAuth dashboard-to-login redirect loop while user sync is pending', async () => {
    mockClerkState.isLoaded = true
    mockClerkState.isSignedIn = true
    mockClerkState.user = {
      id: 'user_oauth_1',
      fullName: 'OAuth User',
      firstName: 'OAuth',
      primaryEmailAddress: { emailAddress: 'oauth@example.com' },
      imageUrl: null,
    }
    mockGetToken.mockResolvedValue('oauth-jwt-token')

    let resolveSync!: (u: any) => void
    vi.spyOn(authService, 'fetchMe').mockImplementation(
      () => new Promise((resolve) => { resolveSync = resolve }),
    )

    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <AuthProvider>
          <Routes>
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <div data-testid="dashboard-content">Dashboard Ready</div>
                </ProtectedRoute>
              }
            />
            <Route path="/login" element={<div data-testid="login-page">Login Page</div>} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>,
    )

    // Must show Loading session and NEVER redirect to /login
    expect(screen.getByText(/Loading session/i)).toBeInTheDocument()
    expect(screen.queryByTestId('login-page')).not.toBeInTheDocument()

    // Once /api/users/me resolves, dashboard renders directly
    await waitFor(() => expect(typeof resolveSync).toBe('function'))
    resolveSync({
      id: 'mongo_oauth_1',
      clerkUserId: 'user_oauth_1',
      name: 'OAuth User',
      email: 'oauth@example.com',
      created_at: '2026-01-01T00:00:00Z',
    })

    await waitFor(() => {
      expect(screen.getByTestId('dashboard-content')).toBeInTheDocument()
    })
    expect(screen.queryByTestId('login-page')).not.toBeInTheDocument()
  })
})
