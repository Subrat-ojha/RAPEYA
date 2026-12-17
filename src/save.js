export function load(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem('rapeya.' + key)) ?? fallback;
  } catch {
    return fallback;
  }
}
export function save(key, value) {
  try {
    localStorage.setItem('rapeya.' + key, JSON.stringify(value));
  } catch {
    /* A private window can still play for this session. */
  }
}
export function preference(id, change) {
  const field = document.getElementById(id);
  const stored = load(id, field.value);
  if ([...field.options].some((o) => o.value === stored)) field.value = stored;
  field.onchange = () => {
    save(id, field.value);
    change(field.value);
  };
  change(field.value);
  return field;
}
