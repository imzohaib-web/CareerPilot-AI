import React, { forwardRef } from 'react'
import { Loader2 } from 'lucide-react'

export type ButtonVariant = 'primary' | 'brand' | 'secondary' | 'ghost' | 'danger'
export type ButtonSize = 'sm' | 'md' | 'lg'

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
  isLoading?: boolean
  leftIcon?: React.ReactNode
  rightIcon?: React.ReactNode
}

const variantStyles: Record<ButtonVariant, string> = {
  primary:
    'bg-[#181715] text-white hover:bg-[#292524] active:bg-[#11100E] border border-transparent shadow-xs',
  brand:
    'bg-[#181715] text-white hover:bg-[#292524] active:bg-[#11100E] border border-transparent shadow-xs',
  secondary:
    'bg-white text-[#181715] hover:bg-[#FAF9F6] active:bg-[#F5F3EE] border border-[#D4D0C7] shadow-xs',
  ghost:
    'bg-transparent text-[#44403C] hover:bg-[#EFECE4]/70 hover:text-[#181715] active:bg-[#EFECE4] border border-transparent',
  danger:
    'bg-red-700 text-white hover:bg-red-800 active:bg-red-900 border border-transparent shadow-xs',
}

const sizeStyles: Record<ButtonSize, string> = {
  sm: 'text-xs px-3 py-1.5 gap-1.5 rounded-md min-h-[32px]',
  md: 'text-xs sm:text-sm px-3.5 py-2 gap-2 rounded-lg min-h-[36px]',
  lg: 'text-sm px-5 py-2.5 gap-2 rounded-lg min-h-[42px]',
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = 'primary',
      size = 'md',
      isLoading = false,
      leftIcon,
      rightIcon,
      disabled,
      className = '',
      children,
      ...props
    },
    ref
  ) => {
    const isDisabled = disabled || isLoading

    return (
      <button
        ref={ref}
        disabled={isDisabled}
        aria-busy={isLoading}
        className={`inline-flex items-center justify-center whitespace-nowrap font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#181715] focus-visible:ring-offset-2 focus-visible:ring-offset-white disabled:opacity-50 disabled:pointer-events-none select-none active:scale-[0.99] ${
          variantStyles[variant]
        } ${sizeStyles[size]} ${className}`}
        {...props}
      >
        {isLoading ? (
          <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />
        ) : (
          leftIcon && <span className="shrink-0" aria-hidden="true">{leftIcon}</span>
        )}
        <span>{children}</span>
        {!isLoading && rightIcon && (
          <span className="shrink-0" aria-hidden="true">{rightIcon}</span>
        )}
      </button>
    )
  }
)

Button.displayName = 'Button'
