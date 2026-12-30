import React from 'react';
import { InputField } from '../ui/InputField';
import { SelectField } from '../ui/SelectField';
import type { FieldSpec } from '../../data/portfolioSchema';

/** Renders one portfolio field from its definition. */
export function PortfolioField({
  spec,
  value,
  error,
  onChange,
  onFocusNext,
}: {
  spec: FieldSpec;
  value: string;
  error?: string;
  onChange: (value: string) => void;
  onFocusNext?: () => void;
}) {
  const label = spec.required ? spec.label : `${spec.label} (optional)`;

  if (spec.kind === 'select') {
    return (
      <SelectField
        label={label}
        value={value}
        options={spec.options ?? []}
        placeholder="Select"
        onChange={onChange}
        error={error}
        hint={spec.hint}
      />
    );
  }

  if (spec.kind === 'multiline') {
    return (
      <InputField
        label={label}
        value={value}
        onChangeText={onChange}
        placeholder={spec.placeholder}
        multiline
        numberOfLines={3}
        textAlignVertical="top"
        maxLength={spec.maxLength}
        error={error}
        hint={spec.hint}
      />
    );
  }

  return (
    <InputField
      label={label}
      value={value}
      onChangeText={onChange}
      placeholder={spec.placeholder}
      keyboardType={spec.kind === 'number' ? 'decimal-pad' : spec.kind === 'date' ? 'numbers-and-punctuation' : 'default'}
      autoCapitalize={spec.kind === 'text' ? 'words' : 'none'}
      autoCorrect={false}
      maxLength={spec.maxLength ?? (spec.kind === 'date' ? 10 : undefined)}
      returnKeyType={onFocusNext ? 'next' : 'done'}
      onSubmitField={onFocusNext}
      error={error}
      hint={spec.hint}
    />
  );
}
