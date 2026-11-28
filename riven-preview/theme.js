// Apply before the stylesheet to avoid flashing the previous theme on reload.
(() => {
  const palettes=globalThis.ArsenalThemes;
  const defaultTheme='gray-light';
  let theme=defaultTheme;
  try {const saved=localStorage.getItem('tenno-theme');if(Object.hasOwn(palettes,saved))theme=saved;} catch {}
  const apply=()=>{
    document.documentElement.dataset.theme=theme;
    const palette=palettes[theme];
    for(const [key,value]of Object.entries(palette.colors))document.documentElement.style.setProperty('--'+key,value);
    document.documentElement.style.colorScheme=palette.scheme;
    document.querySelector('meta[name="theme-color"]').content=palette.colors.bg;
    const select=document.getElementById('theme-select');
    if(select){select.value=theme;select.title=palette.inspiration;}
  };
  window.addEventListener('storage', event => {
    if (event.key !== 'tenno-theme' && event.key !== null) return;
    theme = Object.hasOwn(palettes, event.newValue) ? event.newValue : defaultTheme;
    apply();
  });
  apply();
  document.addEventListener('DOMContentLoaded',()=>{
    apply();
    document.getElementById('theme-select').addEventListener('change',event=>{
      if(!Object.hasOwn(palettes,event.target.value))return;
      theme=event.target.value;apply();
      try {localStorage.setItem('tenno-theme',theme);} catch {}
    });
  });
})();

