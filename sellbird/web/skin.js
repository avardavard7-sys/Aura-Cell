// Aura presentation defaults. Existing explicit selections always win.
try {
  if (!localStorage.getItem('sellbird-theme') && !localStorage.getItem('harvey-theme'))
    localStorage.setItem('sellbird-theme','dark');
} catch {}
