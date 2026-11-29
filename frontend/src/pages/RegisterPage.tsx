import { SignUp, useAuth as useClerkAuth } from '@clerk/react'
import { Navigate } from 'react-router-dom'

import { AuthLayout } from '../components/auth/AuthLayout'
import { clerkAuthAppearance } from '../components/auth/clerkAppearance'
import { useAuth } from '../context/AuthContext'

export function RegisterPage() {
  const { isAuthenticated, isRestoringSession } = useAuth()
  const { isSignedIn } = useClerkAuth()

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />
  }

  return (
    <AuthLayout title="Sign Up" heading="Create your CareerPilot account">
      {isSignedIn && isRestoringSession ? (
        <div className="flex flex-col items-center justify-center py-10 gap-3 text-[#57534E]">
          <div className="h-7 w-7 animate-spin rounded-full border-2 border-[#E3E0D8] border-t-[#181715]" />
          <span className="text-sm font-medium text-[#181715]">Completing sign-up…</span>
        </div>
      ) : (
        <div className="w-full">
          <SignUp
            routing="path"
            path="/signup"
            signInUrl="/login"
            forceRedirectUrl="/dashboard"
            appearance={clerkAuthAppearance}
          />
        </div>
      )}
    </AuthLayout>
  )
}
