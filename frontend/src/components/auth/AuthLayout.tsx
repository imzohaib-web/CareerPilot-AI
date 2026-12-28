import { useEffect } from 'react'
import type { ReactNode } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { Compass } from 'lucide-react'

interface AuthLayoutProps {
  title: string
  heading: string
  subtitle: string
  children: ReactNode
}

export function AuthLayout({ title, heading, subtitle, children }: AuthLayoutProps) {
  const prefersReducedMotion = useReducedMotion()

  useEffect(() => {
    document.title = `${title} | CareerPilot`
  }, [title])

  return (
    <div className="landing-theme min-h-screen w-full flex items-center justify-center bg-[#F5F8EF] text-[#131612] antialiased selection:bg-[#08482D]/15 selection:text-[#131612] px-4 py-6">
      <style>{`
        input:-webkit-autofill,
        input:-webkit-autofill:hover,
        input:-webkit-autofill:focus,
        input:-webkit-autofill:active {
          -webkit-box-shadow: 0 0 0 1000px #ffffff inset !important;
          box-shadow: 0 0 0 1000px #ffffff inset !important;
          -webkit-text-fill-color: #131612 !important;
          caret-color: #131612 !important;
          transition: background-color 5000s ease-in-out 0s;
        }
      `}</style>

      <main id="main-content" className="w-full max-w-[430px]">
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: prefersReducedMotion ? 0 : 0.18, ease: 'easeOut' }}
          className="w-full rounded-[20px] border border-[#DEE5D3] bg-white px-6 py-7 sm:px-8 sm:py-8 shadow-[0_8px_30px_rgba(19,22,18,0.04)]"
        >
          <div className="flex flex-col items-center text-center mb-5">
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-[#F5F8EF] border border-[#DEE5D3]">
              <Compass className="h-5 w-5 text-[#08482D]" strokeWidth={2} aria-hidden="true" />
            </div>
            <h1 className="m-0 text-[24px] font-bold tracking-[-0.02em] leading-[1.2] text-[#131612]">
              {heading}
            </h1>
            <p className="mt-1.5 mb-0 text-[14px] leading-[1.45] text-[#555A53]">
              {subtitle}
            </p>
          </div>

          {children}
        </motion.div>
      </main>
    </div>
  )
}
