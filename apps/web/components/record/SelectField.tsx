'use client'

import { Caption, FieldLabel } from '@liver-care/ui'
import { type ReactNode, useId } from 'react'
import { YStack } from 'tamagui'

/** Labelled native select in the TextField look, for lists too long for chips (record picker, lab keys). */
export function SelectField({
  label,
  value,
  onChange,
  placeholder,
  error,
  width,
  children,
}: {
  label: string
  value?: string
  onChange: (v?: string) => void
  placeholder: string
  error?: string
  width?: number
  children: ReactNode
}) {
  const id = useId()
  return (
    <YStack gap={6} width="100%" maxWidth={width ?? 360}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <select
        id={id}
        value={value ?? ''}
        aria-invalid={!!error}
        onChange={(e) => onChange(e.target.value || undefined)}
        style={{
          width: '100%',
          height: 44,
          borderRadius: 12,
          border: `1px solid var(${error ? '--danger' : '--control'})`,
          padding: '0 12px',
          fontFamily: 'inherit',
          fontSize: 15,
          color: 'var(--ink)',
          background: 'var(--surface)',
        }}
      >
        <option value="">{placeholder}</option>
        {children}
      </select>
      {error && (
        <Caption color="$danger" role="alert">
          {error}
        </Caption>
      )}
    </YStack>
  )
}
