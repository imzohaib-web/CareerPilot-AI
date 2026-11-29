import { SignIn, useAuth as useClerkAuth } from '@clerk/react'
import { Navigate } from 'react-router-dom'

import { AuthLayout } from '../components/auth/AuthLayout'
import { clerkAuthAppearance } from '../components/auth/clerkAppearance'
import { useAuth } from '../context/AuthContext'

export function LoginPage() {
  const { isAuthenticated, isRestoringSession } = useAuth()
  const { isSignedIn } = useClerkAuth()

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />
  }

  return (
    <AuthLayout title="Sign In" heading="Sign in to CareerPilot">
      {isSignedIn && isRestoringSession ? (
        <div className="flex flex-col items-center justify-center py-10 gap-3 text-[#57534E]">
          <div className="h-7 w-7 animate-spin rounded-full border-2 border-[#E3E0D8] border-t-[#181715]" />
          <span className="text-sm font-medium text-[#181715]">Completing sign-in…</span>
        </div>
      ) : (
        <div className="w-full">
          <SignIn
            routing="path"
            path="/login"
            signUpUrl="/signup"
            forceRedirectUrl="/dashboard"
            appearance={clerkAuthAppearance}
          />
        </div>
      )}
    </AuthLayout>
  )
}
