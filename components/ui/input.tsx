'use client';

import { forwardRef, type InputHTMLAttributes } from 'react';

/** Shared text input. Pair it with a <label htmlFor>. */
export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input(
  { className = '', ...props },
  ref,
) {
  return <input ref={ref} className={`field ${className}`.trim()} {...props} />;
});
