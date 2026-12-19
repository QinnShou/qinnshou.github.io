// Apply before the stylesheet to avoid flashing the previous theme on reload.
(() => {
  const palettes=globalThis.ArsenalThemes;
  const defaultTheme='system';
  const systemScheme=window.matchMedia('(prefers-color-scheme: dark)');
  const validTheme=value=>value==='system' || Object.hasOwn(palettes,value);
  let theme=defaultTheme;
  try {const saved=localStorage.getItem('tenno-theme');if(validTheme(saved))theme=saved;} catch {}
  const apply=()=>{
    const resolved=theme==='system' ? (systemScheme.matches ? 'graphite' : 'gray-light') : theme;
    document.documentElement.dataset.theme=resolved;
    const palette=palettes[resolved];
    for(const [key,value]of Object.entries(palette.colors))document.documentElement.style.setProperty('--'+key,value);
    document.documentElement.style.colorScheme=palette.scheme;
    const meta=document.querySelector('meta[name="theme-color"]');
    if(meta)meta.content=palette.colors.bg;
    const select=document.getElementById('theme-select');
    if(select){
      const english=globalThis.WFI18n?.isEn ?? document.documentElement.lang.toLowerCase().startsWith('en');
      const description=english ? palette.inspirationEn : palette.inspiration;
      select.value=theme;
      select.title=(theme==='system' ? (english ? 'System · ' : '跟随系统 · ') : '')+description;
    }
  };
  window.addEventListener('storage', event => {
    if (event.key !== 'tenno-theme' && event.key !== null) return;
    theme = validTheme(event.newValue) ? event.newValue : defaultTheme;
    apply();
  });
  systemScheme.addEventListener('change',()=>{if(theme==='system')apply();});
  apply();
  document.addEventListener('DOMContentLoaded',()=>{
    apply();
    document.getElementById('theme-select').addEventListener('change',event=>{
      if(!validTheme(event.target.value))return;
      theme=event.target.value;apply();
      try {localStorage.setItem('tenno-theme',theme);} catch {}
    });
  });
})();

