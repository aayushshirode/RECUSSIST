import React from 'react'
import { Sparkles } from 'lucide-react'

interface BrandLogoProps {
  light?: boolean
  compact?: boolean
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ light = false, compact = false }) => {
  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-navy-800 via-navy-700 to-electric-500 flex items-center justify-center shadow-sm">
        <Sparkles className="h-5 w-5 text-white" />
      </div>
      <div className="leading-tight">
        <span
          className={`font-display text-lg font-extrabold tracking-tight ${
            light ? 'text-white' : 'text-navy-900'
          }`}
        >
          RECUSSIST
        </span>
        {!compact && (
          <p className={`text-[11px] font-medium ${light ? 'text-slate-300' : 'text-slate-500'}`}>
            Resume Intelligence
          </p>
        )}
      </div>
    </div>
  )
}
