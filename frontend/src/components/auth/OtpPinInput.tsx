import React, { useRef } from 'react'

interface OtpPinInputProps {
  value: string
  onChange: (next: string) => void
  disabled?: boolean
}

export const OtpPinInput: React.FC<OtpPinInputProps> = ({
  value,
  onChange,
  disabled = false,
}) => {
  const inputsRef = useRef<Array<HTMLInputElement | null>>([])
  const digits = Array.from({ length: 6 }, (_, i) => value[i] || '')

  const handleDigitChange = (idx: number, raw: string) => {
    const cleaned = raw.replace(/\D/g, '')
    if (!cleaned) {
      const next = digits.map((d, i) => (i === idx ? '' : d)).join('')
      onChange(next)
      return
    }
    if (cleaned.length > 1) {
      const merged = cleaned.slice(0, 6)
      onChange(merged)
      const focusIdx = Math.min(5, merged.length - 1)
      inputsRef.current[focusIdx]?.focus()
      return
    }
    const arr = [...digits]
    arr[idx] = cleaned
    onChange(arr.join(''))
    if (idx < 5) {
      inputsRef.current[idx + 1]?.focus()
    }
  }

  const handleKeyDown = (idx: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digits[idx] && idx > 0) {
      inputsRef.current[idx - 1]?.focus()
    }
    if (e.key === 'ArrowLeft' && idx > 0) {
      inputsRef.current[idx - 1]?.focus()
    }
    if (e.key === 'ArrowRight' && idx < 5) {
      inputsRef.current[idx + 1]?.focus()
    }
  }

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault()
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6)
    if (pasted) {
      onChange(pasted)
      inputsRef.current[Math.min(5, pasted.length - 1)]?.focus()
    }
  }

  return (
    <div className="grid grid-cols-6 gap-2 sm:gap-3" role="group" aria-label="6-digit OTP">
      {digits.map((digit, idx) => (
        <input
          key={idx}
          ref={(el) => {
            inputsRef.current[idx] = el
          }}
          type="text"
          inputMode="numeric"
          autoComplete={idx === 0 ? 'one-time-code' : 'off'}
          maxLength={6}
          disabled={disabled}
          value={digit}
          onChange={(e) => handleDigitChange(idx, e.target.value)}
          onKeyDown={(e) => handleKeyDown(idx, e)}
          onPaste={handlePaste}
          aria-label={`OTP digit ${idx + 1}`}
          className="h-12 sm:h-14 w-full rounded-xl border text-center font-mono text-xl font-bold focus:outline-none focus:ring-2"
          style={{
            backgroundColor: 'var(--bg-input)',
            color: 'var(--text-primary)',
            borderColor: digit ? 'var(--accent-primary)' : 'var(--border-subtle)',
          }}
        />
      ))}
    </div>
  )
}
