// Apply before the stylesheet to avoid flashing the previous theme on reload.
(() => {
  const systemMotion=matchMedia('(prefers-reduced-motion: reduce)');
  const motionKey='tenno-motion';
  let preference;
  try {preference=localStorage.getItem(motionKey);} catch {}
  const motion=globalThis.TennoMotion=new EventTarget();
  const english=document.documentElement.lang.toLowerCase().startsWith('en');
  let button;
  function syncMotion(){
    const reduced=preference==='off'||(preference!=='on'&&systemMotion.matches);
    const changed=motion.matches!==reduced;
    motion.matches=reduced;
    document.documentElement.dataset.motion=reduced?'off':'on';
    if(button){
      button.setAttribute('aria-pressed',String(!reduced));
      button.title=english?(reduced?'Enable animations':'Disable animations'):(reduced?'开启动效':'关闭动效');
    }
    if(changed)motion.dispatchEvent(new Event('change'));
  }
  syncMotion();
  systemMotion.addEventListener('change',syncMotion);
  window.addEventListener('storage',event=>{
    if(event.key===motionKey||event.key===null){preference=event.newValue;syncMotion();}
  });
  document.addEventListener('DOMContentLoaded',()=>{
    const picker=document.querySelector('.site-topbar .theme-picker');
    const language=document.querySelector('.site-topbar .language-switch');
    if(!picker||!language)return;
    const tools=document.createElement('div');
    tools.className='site-controls';
    button=document.createElement('button');
    button.type='button';
    button.className='motion-switch';
    button.setAttribute('aria-label',english?'Animations':'动态效果');
    button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8h4M1 12h6M3 16h4M10 5v14l11-7z"/><path class="motion-slash" d="M3 3l18 18"/></svg>';
    button.addEventListener('click',()=>{
      preference=motion.matches?'on':'off';
      try {localStorage.setItem(motionKey,preference);} catch {}
      syncMotion();
    });
    syncMotion();
    picker.before(tools);
    tools.append(createPalettePicker(picker),button,language);
  });
  const palettes=globalThis.ArsenalThemes;
  const defaultTheme='system';
  const systemScheme=window.matchMedia('(prefers-color-scheme: dark)');
  const systemPalette=()=>systemScheme.matches?'graphite':'gray-light';
  let updateSwatches;
  function createPalettePicker(picker){
    const select=picker.querySelector('select');
    picker.hidden=true;
    picker.style.display='none';
    const box=document.createElement('div');
    box.className='palette-picker';
    const trigger=document.createElement('button');
    trigger.type='button';
    trigger.className='palette-trigger';
    trigger.textContent='Text';
    const grid=document.createElement('div');
    grid.id='theme-swatches';
    grid.hidden=true;
    grid.setAttribute('role','group');
    grid.setAttribute('aria-label',select.getAttribute('aria-label'));
    trigger.setAttribute('aria-controls',grid.id);
    function show(open){
      grid.hidden=!open;
      trigger.setAttribute('aria-expanded',String(open));
      if(open)grid.querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
    }
    trigger.addEventListener('click',()=>show(grid.hidden));
    box.addEventListener('keydown',event=>{
      if(event.key==='Escape'&&!grid.hidden){
        event.preventDefault();
        show(false);
        trigger.focus();
      }
    });
    document.addEventListener('pointerdown',event=>{if(!box.contains(event.target))show(false);});
    box.addEventListener('focusout',event=>{if(!box.contains(event.relatedTarget))show(false);});
    for(const option of select.options){
      const tile=document.createElement('button');
      tile.type='button';
      tile.dataset.palette=option.value;
      tile.setAttribute('aria-label',option.label);
      tile.textContent=option.value==='system'?option.label:'Text';
      tile.addEventListener('click',()=>{
        select.value=option.value;
        select.dispatchEvent(new Event('change',{bubbles:true}));
        show(false);
        trigger.focus({preventScroll:true});
      });
      grid.append(tile);
    }
    // Small previews only. Keep the page and text on the original palette.
    const previewBg={dark:'#234D79',midnight:'#29593F',plum:'#70364E','gray-dark':'#70472D',graphite:'#484848'};
    updateSwatches=()=>{
      const name=select.getAttribute('aria-label')+' · '+select.selectedOptions[0].label;
      trigger.setAttribute('aria-label',name);
      trigger.title=name;
      for(const tile of grid.children){
        const value=tile.dataset.palette;
        const palette=palettes[value==='system'?systemPalette():value];
        const background=previewBg[value]||palette.colors.bg;
        tile.style.backgroundColor=background;
        if(value===theme)trigger.style.backgroundColor=previewBg[document.documentElement.dataset.theme]||palette.colors.bg;
        tile.style.color=palette.colors.text;
        tile.title=value==='system'?tile.getAttribute('aria-label'):(english?palette.inspirationEn:palette.inspiration);
        tile.setAttribute('aria-pressed',String(value===theme));
      }
    };
    box.append(trigger,grid,picker);
    show(false);
    return box;
  }
  const validTheme=value=>value==='system' || Object.hasOwn(palettes,value);
  let theme=defaultTheme;
  try {const saved=localStorage.getItem('tenno-theme');if(validTheme(saved))theme=saved;} catch {}
  const apply=()=>{
    const resolved=theme==='system' ? systemPalette() : theme;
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
      updateSwatches?.();
    }
  };
  window.addEventListener('storage', event => {
    if (event.key !== 'tenno-theme' && event.key !== null) return;
    theme = validTheme(event.newValue) ? event.newValue : defaultTheme;
    apply();
  });
  systemScheme.addEventListener('change',()=>{if(theme==='system')apply();else updateSwatches?.();});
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

