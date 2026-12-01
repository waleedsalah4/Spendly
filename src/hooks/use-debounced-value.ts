import { useEffect, useState } from 'react';

/**
 * Returns `value` once it has stopped changing for `delay` milliseconds.
 *
 * Used by the DB-backed search (decision 25): the text input stays responsive
 * because it renders the immediate value, while the value that reaches SQLite is
 * debounced. In-memory filtering must not use this — a debounce there would only
 * add input lag.
 */
export function useDebouncedValue<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);

  return debounced;
}
