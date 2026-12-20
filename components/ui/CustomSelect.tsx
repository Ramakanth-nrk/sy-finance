'use client'

import {
  KeyboardEvent as ReactKeyboardEvent,
  ReactNode,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react'
import { createPortal } from 'react-dom'
import { Check, ChevronDown, Search, X } from 'lucide-react'
import BrandLoader from '@/components/ui/BrandLoader'
import { cn } from '@/lib/utils'

export interface CustomSelectOption {
  value: string
  label: string
  disabled?: boolean
  description?: string
  keywords?: string
}

export interface CustomSelectProps {
  options: CustomSelectOption[]
  value?: string
  defaultValue?: string
  onChange?: (value: string) => void
  name?: string
  id?: string
  label?: string
  helperText?: string
  error?: string
  placeholder?: string
  required?: boolean
  disabled?: boolean
  loading?: boolean
  searchable?: boolean
  searchPlaceholder?: string
  emptyText?: string
  clearable?: boolean
  leadingIcon?: ReactNode
  fullWidth?: boolean
  size?: 'sm' | 'md' | 'lg'
  ariaLabel?: string
  className?: string
  triggerClassName?: string
  panelClassName?: string
}

interface PanelPosition {
  top: number
  left: number
  width: number
  maxHeight: number
  placement: 'bottom' | 'top'
}

export default function CustomSelect({
  options,
  value,
  defaultValue = '',
  onChange,
  name,
  id,
  label,
  helperText,
  error,
  placeholder = 'Select an option',
  required = false,
  disabled = false,
  loading = false,
  searchable = false,
  searchPlaceholder = 'Search options...',
  emptyText = 'No matching options found.',
  clearable = false,
  leadingIcon,
  fullWidth = true,
  size = 'lg',
  ariaLabel,
  className,
  triggerClassName,
  panelClassName,
}: CustomSelectProps) {
  const generatedId = useId()
  const controlId = id || `custom-select-${generatedId}`
  const labelId = `${controlId}-label`
  const listboxId = `${controlId}-listbox`

  const isControlled = value !== undefined
  const [internalValue, setInternalValue] = useState(defaultValue)
  const currentValue = isControlled ? value : internalValue

  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(-1)
  const [isMobileSheet, setIsMobileSheet] = useState(false)
  const [mounted, setMounted] = useState(false)
  const [position, setPosition] = useState<PanelPosition>({
    top: 0,
    left: 0,
    width: 240,
    maxHeight: 280,
    placement: 'bottom',
  })

  const triggerRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const searchInputRef = useRef<HTMLInputElement>(null)
  const hiddenInputRef = useRef<HTMLInputElement>(null)
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([])

  useEffect(() => {
    setMounted(true)
  }, [])

  // Support native form.reset() for uncontrolled usages (e.g. FormData forms)
  useEffect(() => {
    if (isControlled) return
    const form = triggerRef.current?.closest('form')
    if (!form) return
    const handleReset = () => {
      setInternalValue(defaultValue)
    }
    form.addEventListener('reset', handleReset)
    return () => form.removeEventListener('reset', handleReset)
  }, [isControlled, defaultValue])

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === currentValue) ?? null,
    [options, currentValue],
  )

  const filteredOptions = useMemo(() => {
    if (!searchable || !query.trim()) return options
    const q = query.trim().toLowerCase()
    return options.filter((opt) => {
      const haystack = `${opt.label} ${opt.description ?? ''} ${opt.keywords ?? ''}`.toLowerCase()
      return haystack.includes(q)
    })
  }, [options, searchable, query])

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current
    if (!trigger) return
    const rect = trigger.getBoundingClientRect()
    const viewportW = window.innerWidth
    const viewportH = window.innerHeight
    const mobile = viewportW < 640 && (searchable || options.length > 6)
    setIsMobileSheet(mobile)
    if (mobile) return

    const gap = 6
    const spaceBelow = viewportH - rect.bottom - 12
    const spaceAbove = rect.top - 12
    const placeTop = spaceBelow < 220 && spaceAbove > spaceBelow
    const maxHeight = Math.max(160, Math.min(320, placeTop ? spaceAbove - gap : spaceBelow - gap))
    const width = Math.max(rect.width, 180)
    const left = Math.max(12, Math.min(rect.left, viewportW - width - 12))
    const top = placeTop ? rect.top - gap : rect.bottom + gap

    setPosition({
      top,
      left,
      width,
      maxHeight,
      placement: placeTop ? 'top' : 'bottom',
    })
  }, [searchable, options.length])

  const closePanel = useCallback((returnFocus = false) => {
    setOpen(false)
    setQuery('')
    setActiveIndex(-1)
    if (returnFocus) {
      window.requestAnimationFrame(() => triggerRef.current?.focus())
    }
  }, [])

  const openPanel = useCallback(() => {
    if (disabled || loading) return
    updatePosition()
    setOpen(true)
    const selectedIdx = options.findIndex((o) => o.value === currentValue && !o.disabled)
    const firstEnabledIdx = options.findIndex((o) => !o.disabled)
    setActiveIndex(selectedIdx >= 0 ? selectedIdx : firstEnabledIdx)
  }, [disabled, loading, updatePosition, options, currentValue])

  const selectValue = useCallback(
    (nextVal: string) => {
      if (!isControlled) {
        setInternalValue(nextVal)
      }
      onChange?.(nextVal)
      closePanel(true)
    },
    [isControlled, onChange, closePanel],
  )

  // Focus search input when opening a searchable dropdown
  useEffect(() => {
    if (!open) return
    if (searchable) {
      const idTimer = window.setTimeout(() => {
        searchInputRef.current?.focus()
      }, 20)
      return () => window.clearTimeout(idTimer)
    }
  }, [open, searchable])

  // Keep active option visible during keyboard navigation
  useEffect(() => {
    if (!open || activeIndex < 0) return
    optionRefs.current[activeIndex]?.scrollIntoView({ block: 'nearest' })
  }, [open, activeIndex])

  // Outside click, escape, scroll/resize listeners
  useEffect(() => {
    if (!open) return

    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node | null
      if (!target) return
      if (triggerRef.current?.contains(target)) return
      if (panelRef.current?.contains(target)) return
      closePanel(false)
    }

    const handleReposition = (event: Event) => {
      if (panelRef.current && event.target instanceof Node && panelRef.current.contains(event.target)) {
        return
      }
      updatePosition()
    }

    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('touchstart', handlePointerDown)
    window.addEventListener('resize', handleReposition)
    window.addEventListener('scroll', handleReposition, true)

    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('touchstart', handlePointerDown)
      window.removeEventListener('resize', handleReposition)
      window.removeEventListener('scroll', handleReposition, true)
    }
  }, [open, closePanel, updatePosition])

  function moveActive(direction: 1 | -1) {
    if (filteredOptions.length === 0) return
    let idx = activeIndex
    for (let step = 0; step < filteredOptions.length; step++) {
      idx = (idx + direction + filteredOptions.length) % filteredOptions.length
      if (!filteredOptions[idx]?.disabled) {
        setActiveIndex(idx)
        return
      }
    }
  }

  function handleTriggerKeyDown(e: ReactKeyboardEvent<HTMLButtonElement>) {
    if (disabled || loading) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      if (!open) openPanel()
      else moveActive(1)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      if (!open) openPanel()
      else moveActive(-1)
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      if (!open) {
        openPanel()
      } else if (activeIndex >= 0 && filteredOptions[activeIndex] && !filteredOptions[activeIndex].disabled) {
        selectValue(filteredOptions[activeIndex].value)
      }
    } else if (e.key === 'Escape' && open) {
      e.preventDefault()
      closePanel(true)
    } else if (e.key === 'Tab' && open) {
      closePanel(false)
    }
  }

  function handlePanelKeyDown(e: ReactKeyboardEvent<HTMLDivElement>) {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      moveActive(1)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      moveActive(-1)
    } else if (e.key === 'Enter') {
      e.preventDefault()
      const opt = filteredOptions[activeIndex]
      if (opt && !opt.disabled) {
        selectValue(opt.value)
      }
    } else if (e.key === 'Escape') {
      e.preventDefault()
      closePanel(true)
    } else if (e.key === 'Tab') {
      closePanel(false)
    }
  }

  const sizeClasses =
    size === 'sm'
      ? 'h-[42px] px-3.5 text-sm'
      : size === 'md'
        ? 'min-h-[46px] px-3.5 py-2 text-sm'
        : 'min-h-[48px] px-4 py-2.5 text-sm'

  const showClear = clearable && Boolean(currentValue) && !disabled && !loading

  const panelContent = (
    <>
      {isMobileSheet && (
        <div className="px-4 pt-3 pb-2 border-b border-[#E2E8F0] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="mx-auto block h-1 w-10 rounded-full bg-slate-300 mb-2 sm:hidden" />
            <p className="text-sm font-bold text-[#172F55] truncate">
              {label || ariaLabel || placeholder}
            </p>
          </div>
          <button
            type="button"
            onClick={() => closePanel(true)}
            aria-label="Close options"
            className="grid h-8 w-8 place-items-center rounded-lg text-slate-500 hover:bg-[#F4F7FC] hover:text-[#172F55] cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>
      )}

      {searchable && (
        <div className="p-2.5 border-b border-[#E2E8F0] bg-[#F4F7FC]/60">
          <div className="relative flex items-center">
            <Search className="pointer-events-none absolute left-3 h-4 w-4 text-slate-500" />
            <input
              ref={searchInputRef}
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value)
                setActiveIndex(0)
              }}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              className="w-full h-9 pl-9 pr-8 rounded-lg border border-[#E2E8F0] bg-white text-sm text-[#172B4D] placeholder:text-slate-400 focus:border-[#00A878] focus:ring-2 focus:ring-[#00A878]/15 focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('')
                  searchInputRef.current?.focus()
                }}
                aria-label="Clear search"
                className="absolute right-2 p-1 text-slate-400 hover:text-[#172F55] cursor-pointer"
              >
                <X size={14} />
              </button>
            )}
          </div>
        </div>
      )}

      <div
        id={listboxId}
        role="listbox"
        aria-labelledby={label ? labelId : undefined}
        aria-label={!label ? ariaLabel || placeholder : undefined}
        className="overflow-y-auto p-1.5 space-y-0.5"
        style={{ maxHeight: isMobileSheet ? '55vh' : `${position.maxHeight}px` }}
      >
        {filteredOptions.length === 0 ? (
          <div className="px-3.5 py-6 text-center text-sm text-slate-500">
            {emptyText}
          </div>
        ) : (
          filteredOptions.map((opt, idx) => {
            const isSelected = opt.value === currentValue
            const isActive = idx === activeIndex
            return (
              <button
                key={`${opt.value}-${idx}`}
                ref={(el) => {
                  optionRefs.current[idx] = el
                }}
                type="button"
                role="option"
                aria-selected={isSelected}
                disabled={opt.disabled}
                onMouseEnter={() => {
                  if (!opt.disabled) setActiveIndex(idx)
                }}
                onClick={() => {
                  if (!opt.disabled) selectValue(opt.value)
                }}
                className={cn(
                  'w-full text-left px-3 py-2.5 rounded-[10px] flex items-center justify-between gap-3 text-sm transition-colors cursor-pointer min-h-[42px]',
                  isSelected
                    ? 'bg-[#00A878]/12 text-[#172F55] font-semibold'
                    : isActive
                      ? 'bg-[#F4F7FC] text-[#172B4D]'
                      : 'text-[#172B4D] hover:bg-[#F4F7FC]',
                  opt.disabled && 'opacity-45 cursor-not-allowed hover:bg-transparent',
                )}
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{opt.label}</span>
                  {opt.description && (
                    <span className="block text-xs text-slate-500 truncate mt-0.5">
                      {opt.description}
                    </span>
                  )}
                </span>
                {isSelected && <Check size={16} className="text-[#00A878] shrink-0" />}
              </button>
            )
          })
        )}
      </div>
    </>
  )

  return (
    <div className={cn(fullWidth ? 'w-full' : 'inline-block', 'min-w-0', className)}>
      {label && (
        <label
          id={labelId}
          htmlFor={controlId}
          className="block text-xs sm:text-sm font-semibold text-[#172F55] mb-1.5"
        >
          {label}
          {required && <span className="text-[#00A878] ml-0.5">*</span>}
        </label>
      )}

      {/* Hidden input preserves FormData submission & HTML required validity */}
      {name && (
        <input
          ref={hiddenInputRef}
          type="text"
          tabIndex={-1}
          aria-hidden="true"
          name={name}
          value={currentValue}
          required={required}
          onChange={() => undefined}
          className="sr-only pointer-events-none"
        />
      )}

      <div className="relative flex items-center">
        <button
          ref={triggerRef}
          id={controlId}
          type="button"
          role="combobox"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={listboxId}
          aria-labelledby={label ? labelId : undefined}
          aria-label={!label ? ariaLabel || placeholder : undefined}
          aria-required={required}
          aria-invalid={Boolean(error)}
          disabled={disabled}
          onClick={() => (open ? closePanel(false) : openPanel())}
          onKeyDown={handleTriggerKeyDown}
          className={cn(
            'w-full rounded-[12px] bg-white border border-[#E2E8F0] text-left flex items-center justify-between gap-2.5 transition-all duration-150 cursor-pointer',
            sizeClasses,
            'hover:border-[#172F55]/35',
            'focus-visible:outline-none focus-visible:border-[#00A878] focus-visible:ring-3 focus-visible:ring-[#00A878]/15',
            open && 'border-[#00A878] ring-3 ring-[#00A878]/15 shadow-xs',
            error && 'border-red-400 focus-visible:border-red-500 focus-visible:ring-red-500/15',
            disabled && 'bg-[#F4F7FC] text-slate-500 cursor-not-allowed opacity-75 hover:border-[#E2E8F0]',
            triggerClassName,
          )}
        >
          <span className="flex items-center gap-2.5 min-w-0 flex-1">
            {leadingIcon && (
              <span className="text-slate-500 shrink-0 flex items-center">{leadingIcon}</span>
            )}
            <span
              className={cn(
                'truncate block',
                selectedOption && selectedOption.value !== ''
                  ? 'text-[#172B4D] font-medium'
                  : selectedOption
                    ? 'text-[#172B4D]'
                    : 'text-slate-500',
              )}
            >
              {loading
                ? 'Loading...'
                : selectedOption
                  ? selectedOption.label
                  : placeholder}
            </span>
          </span>

          <span className="flex items-center gap-1.5 shrink-0">
            {loading && <BrandLoader variant="inline" />}
            {showClear && (
              <span
                role="button"
                tabIndex={-1}
                aria-label="Clear selection"
                onClick={(e) => {
                  e.stopPropagation()
                  selectValue('')
                }}
                className="p-1 rounded-md text-slate-400 hover:bg-[#F4F7FC] hover:text-[#172F55] transition-colors"
              >
                <X size={14} />
              </span>
            )}
            <ChevronDown
              size={17}
              className={cn(
                'text-slate-500 transition-transform duration-200',
                open && 'rotate-180 text-[#00A878]',
              )}
            />
          </span>
        </button>
      </div>

      {error ? (
        <p className="mt-1.5 text-xs font-medium text-red-600" role="alert">
          {error}
        </p>
      ) : helperText ? (
        <p className="mt-1.5 text-xs text-slate-500">{helperText}</p>
      ) : null}

      {mounted &&
        open &&
        createPortal(
          <>
            {isMobileSheet && (
              <div
                className="fixed inset-0 z-[9998] bg-[#172F55]/40 backdrop-blur-[2px] animate-in fade-in duration-150"
                onClick={() => closePanel(false)}
                aria-hidden="true"
              />
            )}
            <div
              ref={panelRef}
              onKeyDown={handlePanelKeyDown}
              style={
                isMobileSheet
                  ? undefined
                  : {
                      position: 'fixed',
                      top: position.placement === 'bottom' ? position.top : undefined,
                      bottom:
                        position.placement === 'top'
                          ? window.innerHeight - position.top
                          : undefined,
                      left: position.left,
                      width: position.width,
                    }
              }
              className={cn(
                'z-[9999] bg-white border border-[#E2E8F0] shadow-[0_14px_38px_rgba(23,47,85,0.16)] overflow-hidden',
                isMobileSheet
                  ? 'fixed inset-x-0 bottom-0 rounded-t-2xl animate-in slide-in-from-bottom-4 duration-200 pb-[env(safe-area-inset-bottom)]'
                  : 'rounded-[14px] animate-in fade-in zoom-in-95 duration-150',
                panelClassName,
              )}
            >
              {panelContent}
            </div>
          </>,
          document.body,
        )}
    </div>
  )
}
