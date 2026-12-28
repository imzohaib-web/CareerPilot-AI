import { useCallback, useRef, useState } from 'react'

const NEAR_BOTTOM_THRESHOLD_PX = 120

/**
 * Manage independent auto-scroll for a bounded chat message container.
 *
 * Avoids scrolling `window` or using `behavior: 'smooth'` during high-frequency
 * token streaming, which otherwise fights layout growth and causes sticky
 * composers to jitter or flicker.
 */
export function useChatScroll() {
  const containerRef = useRef<HTMLDivElement>(null)
  const isNearBottomRef = useRef<boolean>(true)
  const [showScrollBottom, setShowScrollBottom] = useState(false)

  const handleScroll = useCallback(() => {
    const el = containerRef.current
    if (!el) return
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight
    const isNear = distanceFromBottom <= NEAR_BOTTOM_THRESHOLD_PX
    isNearBottomRef.current = isNear
    if (isNear) {
      setShowScrollBottom(false)
    }
  }, [])

  const scrollToBottomIfNear = useCallback(() => {
    const el = containerRef.current
    if (!el) return
    if (isNearBottomRef.current) {
      el.scrollTop = el.scrollHeight
    } else {
      setShowScrollBottom(true)
    }
  }, [])

  const scrollToBottom = useCallback(() => {
    const el = containerRef.current
    isNearBottomRef.current = true
    setShowScrollBottom(false)
    if (!el) return
    if (typeof el.scrollTo === 'function') {
      el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
    } else {
      el.scrollTop = el.scrollHeight
    }
  }, [])

  return {
    containerRef,
    isNearBottomRef,
    showScrollBottom,
    handleScroll,
    scrollToBottomIfNear,
    scrollToBottom,
  }
}
