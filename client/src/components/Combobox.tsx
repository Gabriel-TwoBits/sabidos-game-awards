/**
 * Text field with a suggestion list, following the WAI-ARIA combobox pattern:
 * arrows move through the options, Enter picks, Escape closes.
 */

import { type KeyboardEvent, type ReactNode, type Ref, useId, useState } from "react"

interface ComboboxProps<T> {
  label: string
  placeholder: string
  query: string
  onQueryChange: (query: string) => void
  options: readonly T[]
  optionKey: (option: T) => string
  renderOption: (option: T) => ReactNode
  onSelect: (option: T) => void
  /** Shown in the list instead of options: loading, empty or error text. */
  status: string | null
  inputRef?: Ref<HTMLInputElement>
  autoFocus?: boolean
}

const NO_ACTIVE_OPTION = -1

export function Combobox<T>({
  label,
  placeholder,
  query,
  onQueryChange,
  options,
  optionKey,
  renderOption,
  onSelect,
  status,
  inputRef,
  autoFocus = false,
}: ComboboxProps<T>) {
  const listId = useId()
  const [open, setOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(NO_ACTIVE_OPTION)

  const showList = open && (options.length > 0 || status !== null)
  const activeOption = options[activeIndex]

  function select(option: T) {
    onSelect(option)
    setOpen(false)
    setActiveIndex(NO_ACTIVE_OPTION)
  }

  const keyHandlers: Record<string, (event: KeyboardEvent<HTMLInputElement>) => void> = {
    ArrowDown: (event) => {
      event.preventDefault()
      setOpen(true)
      setActiveIndex((index) => Math.min(index + 1, options.length - 1))
    },
    ArrowUp: (event) => {
      event.preventDefault()
      setActiveIndex((index) => Math.max(index - 1, 0))
    },
    Enter: (event) => {
      if (!showList || activeOption === undefined) {
        return
      }
      event.preventDefault()
      select(activeOption)
    },
    Escape: () => setOpen(false),
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    const handler = keyHandlers[event.key]
    // Typing and every other key is the input's own business.
    if (handler === undefined) {
      return
    }
    handler(event)
  }

  return (
    <div className="relative">
      <input
        ref={inputRef}
        className="input"
        type="text"
        role="combobox"
        aria-label={label}
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={activeOption === undefined ? undefined : `${listId}-${activeIndex}`}
        autoComplete="off"
        spellCheck={false}
        autoFocus={autoFocus}
        placeholder={placeholder}
        value={query}
        onChange={(event) => {
          onQueryChange(event.target.value)
          setOpen(true)
          setActiveIndex(0)
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={handleKeyDown}
      />
      {/* Above the list form's sticky footer (z-20), which it would otherwise slide under. */}
      {showList && (
        <ul
          className="absolute inset-x-0 top-[calc(100%+0.25rem)] z-30 max-h-88 overflow-y-auto rounded-md border border-velvet-raised bg-velvet p-1 shadow-[0_1rem_2rem_rgb(5_7_30/0.6)]"
          id={listId}
          role="listbox"
          aria-label={label}
        >
          {options.map((option, index) => (
            <li
              key={optionKey(option)}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={index === activeIndex}
              className="flex cursor-pointer items-center gap-3 rounded-md p-2 aria-selected:bg-velvet-raised"
              // mousedown, not click: it fires before the input's blur closes the list.
              onMouseDown={(event) => {
                event.preventDefault()
                select(option)
              }}
              onMouseEnter={() => setActiveIndex(index)}
            >
              {renderOption(option)}
            </li>
          ))}
          {status !== null && <li className="px-2 py-3 text-fog">{status}</li>}
        </ul>
      )}
    </div>
  )
}
