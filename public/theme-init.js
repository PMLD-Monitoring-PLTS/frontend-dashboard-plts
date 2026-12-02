try {
  if (JSON.parse(localStorage.getItem('solarpulse.prefs') || '{}').theme === 'dark') {
    document.documentElement.dataset.theme = 'dark'
  }
} catch (e) {}
