const screen = document.getElementById('loading');
const bar = screen.querySelector('progress');
const label = screen.querySelector('span');
const percent = screen.querySelector('strong');

// Each step represents completed work, not an estimate of time remaining.
export function loading(step, message, fraction = 0) {
  const value = Math.floor(100 * (step + fraction) / bar.max);
  if (bar.value !== step + fraction) bar.value = step + fraction;
  if (percent.textContent !== `${value}%`) percent.textContent = `${value}%`;
  if (label.textContent !== message) label.textContent = message;
}

// Yield before synchronous mesh work without waiting on a GPU animation frame.
export async function beforeMeshes(step, message) {
  loading(step, message);
  await new Promise(resolve => setTimeout(resolve, 0));
}

export function ready() {
  loading(bar.max, 'Village ready');
  screen.dispatchEvent(new Event('ready'));
  requestAnimationFrame(() => screen.remove());
}
