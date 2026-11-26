export function scrollToSection(id: string) {
  if (typeof window === 'undefined') return;
  const el = document.getElementById(id);
  if (el) {
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  if (window.location.hash) {
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
  }
}

export function consumeInitialHash() {
  if (typeof window === 'undefined' || !window.location.hash) return;
  const targetId = window.location.hash.slice(1);
  if (targetId) {
    const el = document.getElementById(targetId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }
  window.history.replaceState(null, '', window.location.pathname + window.location.search);
}
