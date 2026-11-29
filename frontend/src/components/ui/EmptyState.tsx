import React from 'react'

export interface EmptyStateProps extends React.HTMLAttributes<HTMLDivElement> {
  icon: React.ReactNode
  title: string
  description: string
  action?: React.ReactNode
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  action,
  className = '',
  ...props
}) => {
  return (
    <div
      className={`rounded-xl border border-dashed border-[#D4D0C7] bg-[#FAF9F6] p-8 sm:p-10 text-center flex flex-col items-center justify-center ${className}`}
      {...props}
    >
      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-white border border-[#E3E0D8] text-[#44403C] mb-3">
        {icon}
      </div>
      <h3 className="text-sm font-semibold text-[#181715] tracking-tight">{title}</h3>
      <p className="mt-1 text-xs text-[#57534E] max-w-sm leading-relaxed">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}
