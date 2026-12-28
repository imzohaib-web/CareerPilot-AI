import React from 'react'

export type BadgeVariant =
  | 'default'
  | 'brand'
  | 'success'
  | 'warning'
  | 'danger'
  | 'info'
  | 'neutral'

export type BadgeSize = 'sm' | 'md'

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant
  size?: BadgeSize
  dot?: boolean
  icon?: React.ReactNode
}

const variantStyles: Record<
  BadgeVariant,
  { container: string; dot: string; text: string }
> = {
  default: {
    container: 'bg-[#F5F3EE] text-[#44403C] border-[#E3E0D8]',
    dot: 'bg-[#78716C]',
    text: 'text-[#44403C]',
  },
  brand: {
    container: 'bg-[#F5F3EE] text-[#181715] border-[#D4D0C7]',
    dot: 'bg-[#181715]',
    text: 'text-[#181715]',
  },
  success: {
    container: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    dot: 'bg-emerald-600',
    text: 'text-emerald-800',
  },
  warning: {
    container: 'bg-amber-50 text-amber-900 border-amber-200',
    dot: 'bg-amber-600',
    text: 'text-amber-900',
  },
  danger: {
    container: 'bg-red-50 text-red-800 border-red-200',
    dot: 'bg-red-600',
    text: 'text-red-800',
  },
  info: {
    container: 'bg-[#FAF9F6] text-[#44403C] border-[#E3E0D8]',
    dot: 'bg-[#57534E]',
    text: 'text-[#44403C]',
  },
  neutral: {
    container: 'bg-white text-[#44403C] border-[#E3E0D8]',
    dot: 'bg-[#A8A29E]',
    text: 'text-[#44403C]',
  },
}

const sizeStyles: Record<BadgeSize, string> = {
  sm: 'text-[11px] px-2 py-0.5 gap-1.5 rounded-md font-medium',
  md: 'text-xs px-2.5 py-1 gap-1.5 rounded-md font-medium',
}

export const Badge: React.FC<BadgeProps> = ({
  variant = 'default',
  size = 'md',
  dot = false,
  icon,
  className = '',
  children,
  ...props
}) => {
  const styles = variantStyles[variant]

  return (
    <span
      className={`inline-flex items-center border select-none whitespace-nowrap ${
        styles.container
      } ${sizeStyles[size]} ${className}`}
      {...props}
    >
      {dot && (
        <span
          className={`h-1.5 w-1.5 rounded-full shrink-0 ${styles.dot}`}
          aria-hidden="true"
        />
      )}
      {icon && <span className="shrink-0" aria-hidden="true">{icon}</span>}
      <span>{children}</span>
    </span>
  )
}

export const StatusPill = Badge
