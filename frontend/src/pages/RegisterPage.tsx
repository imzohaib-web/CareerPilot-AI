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
    <AuthLayout
      title="Sign Up"
      heading="Create your CareerPilot account"
      subtitle="Upload your resume, see your gaps, and build your plan."
    >
      {isSignedIn && isRestoringSession ? (
        <div className="flex flex-col items-center justify-center py-10 gap-3 text-[#555A53]">
          <div className="h-7 w-7 animate-spin rounded-full border-2 border-[#DEE5D3] border-t-[#08482D]" />
          <span className="text-sm font-medium text-[#131612]">Completing sign-up…</span>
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
