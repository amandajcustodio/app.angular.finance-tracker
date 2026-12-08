// Aplica o tema antes do Angular carregar, para a tela não piscar em claro.
// Arquivo separado (e não inline) porque a CSP só permite scripts do próprio site.
// A preferência é gerenciada depois pelo ThemeService (src/app/core/services/theme.service.ts).
(function () {
  var pref = 'system';
  try {
    pref = localStorage.getItem('financeflow.theme') || 'system';
  } catch (e) {
    // armazenamento indisponível: segue o sistema
  }
  var dark = pref === 'dark' || (pref !== 'light' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  if (dark) document.documentElement.classList.add('dark');
})();
