import { useEffect, useRef, useState } from 'react'
import { useReducedMotion } from 'framer-motion'
import { Pause, Play, Film } from 'lucide-react'

interface ProductShowcaseProps {
  webmSrc?: string
  mp4Src?: string
  posterSrc?: string
}

export function ProductShowcase({
  webmSrc = '/demo/careerpilot.webm',
  mp4Src = '/demo/careerpilot.mp4',
  posterSrc = '/demo/careerpilot-poster.png',
}: ProductShowcaseProps) {
  const prefersReducedMotion = useReducedMotion()
  const videoRef = useRef<HTMLVideoElement | null>(null)

  const [hasVideoAsset, setHasVideoAsset] = useState(false)
  const [hasPosterAsset, setHasPosterAsset] = useState(false)
  const [isPlaying, setIsPlaying] = useState(!prefersReducedMotion)

  // Probe optional media assets without triggering broken media UI or SPA HTML fallbacks.
  useEffect(() => {
    let cancelled = false

    async function checkAsset(url: string, expectedPrefix: string): Promise<boolean> {
      try {
        const res = await fetch(url, { method: 'HEAD' })
        if (!res.ok) return false
        const contentType = res.headers.get('content-type') ?? ''
        return contentType.startsWith(expectedPrefix)
      } catch {
        return false
      }
    }

    async function probeAssets() {
      const [webmOk, mp4Ok, posterOk] = await Promise.all([
        checkAsset(webmSrc, 'video/'),
        checkAsset(mp4Src, 'video/'),
        checkAsset(posterSrc, 'image/'),
      ])
      if (!cancelled) {
        setHasVideoAsset(webmOk || mp4Ok)
        setHasPosterAsset(posterOk)
      }
    }

    void probeAssets()
    return () => {
      cancelled = true
    }
  }, [webmSrc, mp4Src, posterSrc])

  const handleTogglePlayback = () => {
    const video = videoRef.current
    if (!video) return
    if (video.paused) {
      void video.play().catch(() => {})
      setIsPlaying(true)
    } else {
      video.pause()
      setIsPlaying(false)
    }
  }

  return (
    <aside
      aria-label="Product showcase"
      className="hidden md:flex md:w-1/2 lg:w-[54%] flex-col justify-center bg-[#F7F5F0] px-8 py-8 lg:px-14 xl:px-20"
    >
      <div className="mx-auto w-full max-w-[600px] space-y-6">
        <div className="space-y-2.5">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#E3E0D8] bg-[#FAF9F6] px-3 py-1 text-xs font-medium text-[#44403C]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#15803D]" aria-hidden="true" />
            <span>Evidence-driven readiness</span>
          </div>
          <h2 className="text-3xl lg:text-[36px] font-semibold tracking-tight text-[#181715] leading-[1.15]">
            Know what you can prove.
          </h2>
          <p className="text-sm lg:text-base text-[#57534E] leading-relaxed">
            Upload your resume. See your gaps. Prove your progress.
          </p>
        </div>

        {/* Media frame — ready for /public/demo/careerpilot.webm (+ MP4 & poster fallback) */}
        <div className="relative overflow-hidden rounded-xl border border-[#E3E0D8] bg-white shadow-card aspect-[16/10]">
          {hasVideoAsset && !prefersReducedMotion ? (
            <>
              <video
                ref={videoRef}
                className="h-full w-full object-cover"
                autoPlay
                muted
                loop
                playsInline
                poster={hasPosterAsset ? posterSrc : undefined}
                onPlay={() => setIsPlaying(true)}
                onPause={() => setIsPlaying(false)}
                onError={() => setHasVideoAsset(false)}
              >
                <source src={webmSrc} type="video/webm" />
                <source src={mp4Src} type="video/mp4" />
              </video>

              <button
                type="button"
                onClick={handleTogglePlayback}
                aria-label={isPlaying ? 'Pause product preview video' : 'Play product preview video'}
                className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-lg border border-[#D4D0C7] bg-white/95 px-2.5 py-1.5 text-xs font-medium text-[#181715] shadow-xs backdrop-blur-xs transition-colors hover:bg-[#FAF9F6]"
              >
                {isPlaying ? (
                  <>
                    <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Pause</span>
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Play</span>
                  </>
                )}
              </button>
            </>
          ) : hasPosterAsset ? (
            <img
              src={posterSrc}
              alt="CareerPilot AI product preview"
              className="h-full w-full object-cover"
              onError={() => setHasPosterAsset(false)}
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center bg-[#FAF9F6] px-6 text-center">
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg border border-[#E3E0D8] bg-white text-[#57534E]">
                <Film className="h-5 w-5" aria-hidden="true" />
              </div>
              <p className="text-sm font-medium text-[#181715]">
                Product walkthrough preview
              </p>
              <p className="mt-1 max-w-xs text-xs text-[#78716C]">
                Video walkthrough will appear here once media assets are added.
              </p>
            </div>
          )}
        </div>
      </div>
    </aside>
  )
}
