import { useEffect, useState } from 'react';

// Поиск не дёргает API на каждую букву — ждём паузу в наборе.
export function useDebounced(value, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}
