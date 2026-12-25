//
// Společné pomocné funkce pro texty (patra, skloňování).
//

// Název patra: 0 = Přízemí, 1 = 1. patro, -1 = 1. PP (podzemní podlaží).
export function floorLabel(floor, { short = false } = {}) {
  const n = Number(floor) || 0;
  if (n === 0) return 'Přízemí';
  if (n < 0) return `${Math.abs(n)}. PP`;
  return short ? `${n}. p.` : `${n}. patro`;
}

// České skloňování: 1 krok, 2–4 kroky, 0 a 5+ kroků.
export function czechPlural(n, one, few, many) {
  if (n === 1) return one;
  if (n >= 2 && n <= 4) return few;
  return many;
}

// Zaokrouhlení na jedno desetinné místo (pro úhly v odkazech).
export function round1(n) {
  return Math.round(Number(n) * 10) / 10;
}
