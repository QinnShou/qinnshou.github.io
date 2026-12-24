/* Original UI adaptations, not official/colour-matched artist colour cards. */
(function (scope) {
  const palettes = {
    light: { name: '暖纸', scheme: 'light', inspiration: '暖纸 · 砂色表面与深棕强调', inspirationEn: "Warm Paper · Sandy surfaces with deep brown accents", colors: {
      bg:'#D4C9B8', panel:'#E9DFD0', side:'#C5B7A3', raised:'#DDD1C0', line:'#998A78', control:'#554536', text:'#211911', muted:'#49392C', accent:'#61301F', gold:'#523707', 'button-text':'#FFFFFF', 'button-hover':'#783B28', hero:'#CBBDAA', 'slot-a':'#E6DACB', 'slot-b':'#D4C4B0', hover:'#DBC9B4', error:'#792B26', 'warning-bg':'#DDC696', 'error-bg':'#DDB9AD'
    }},
    sand: { name: '冰湖', scheme: 'light', inspiration: '冰湖 · 冷蓝灰与深海蓝强调', inspirationEn: "Glacier Lake · Cool blue-gray with deep blue accents", colors: {
      bg:'#BDCED3', panel:'#DFE8E8', side:'#A9BFC5', raised:'#C8D8DA', line:'#81999D', control:'#334D56', text:'#102029', muted:'#293F48', accent:'#07445A', gold:'#51380E', 'button-text':'#FFFFFF', 'button-hover':'#0C526A', hero:'#B2C7CB', 'slot-a':'#D5E1E1', 'slot-b':'#BDD0D2', hover:'#BDD4D7', error:'#792C2A', 'warning-bg':'#D6CAA8', 'error-bg':'#DABAB5'
    }},
    glacier: { name: '鸢尾', scheme: 'light', inspiration: '鸢尾 · 灰紫表面与深紫强调', inspirationEn: "Iris · Muted violet and deep purple", colors: {
      bg:'#CCC7D5', panel:'#E5E0E9', side:'#BBB2C7', raised:'#D7D0DF', line:'#988DA3', control:'#51435B', text:'#211927', muted:'#473A50', accent:'#512B60', gold:'#51380D', 'button-text':'#FFFFFF', 'button-hover':'#633675', hero:'#C2B8CC', 'slot-a':'#DED7E4', 'slot-b':'#CEC4D5', hover:'#D1C4D9', error:'#792B36', 'warning-bg':'#D9CCA8', 'error-bg':'#DDB9BE'
    }},
    'gray-light': { name: '浅灰', scheme: 'light', inspiration: '中性灰 · 雾面浅底与清楚的深色控件', inspirationEn: "Light Gray · Matte gray with crisp dark controls", colors: {
      bg:'#D9D9D9', panel:'#EFEFEF', side:'#CBCBCB', raised:'#E4E4E4', line:'#A5A5A5', control:'#696969', text:'#1C1C1C', muted:'#484848', accent:'#323232', gold:'#373737', 'button-text':'#F7F7F7', 'button-hover':'#484848', hero:'#C8C8C8', 'slot-a':'#E8E8E8', 'slot-b':'#D7D7D7', hover:'#D0D0D0', error:'#303030', 'warning-bg':'#D2D2D2', 'error-bg':'#BEBEBE'
    }},
    dark: { name: '深海', scheme: 'dark', inspiration: '深海 · 海军蓝表面与浅青强调', inspirationEn: "Deep Sea · Navy surfaces and pale cyan accents", colors: {
      bg:'#111C2B', panel:'#1C2D40', side:'#162438', raised:'#273D52', line:'#455D70', control:'#92ADBB', text:'#EDF4F5', muted:'#C2D1D8', accent:'#99D8E3', gold:'#E9C98F', 'button-text':'#10232D', 'button-hover':'#BDEBF0', hero:'#243B50', 'slot-a':'#2B4258', 'slot-b':'#203347', hover:'#304C60', error:'#F2B5AA', 'warning-bg':'#3E372A', 'error-bg':'#472D30'
    }},
    midnight: { name: '苔林', scheme: 'dark', inspiration: '苔林 · 森林绿表面与浅叶色强调', inspirationEn: "Moss · Forest green with pale leaf accents", colors: {
      bg:'#152019', panel:'#223127', side:'#1A291F', raised:'#2E4032', line:'#496052', control:'#96AC9C', text:'#F0F4E9', muted:'#C6D2C0', accent:'#C3DF9F', gold:'#E8C98F', 'button-text':'#1C2B19', 'button-hover':'#D9EDC1', hero:'#2A3E30', 'slot-a':'#304333', 'slot-b':'#23372A', hover:'#384E3B', error:'#F0B4A4', 'warning-bg':'#3D3928', 'error-bg':'#452D29'
    }},
    plum: { name: '绯夜', scheme: 'dark', inspiration: '绯夜 · 酒红表面与玫瑰色强调', inspirationEn: "Crimson Night · Wine red with rose accents", colors: {
      bg:'#251A20', panel:'#35262D', side:'#2C2026', raised:'#463139', line:'#624951', control:'#B09AA0', text:'#F7EEF0', muted:'#DDC9CD', accent:'#F0BCC0', gold:'#EACB9C', 'button-text':'#351C23', 'button-hover':'#F8D6D6', hero:'#433039', 'slot-a':'#49343B', 'slot-b':'#382830', hover:'#533D43', error:'#FFBAC0', 'warning-bg':'#46382E', 'error-bg':'#502E35'
    }},
    'graphite': { name: '深灰', scheme: 'dark', inspiration: '深灰 · 柔和石墨表面与低亮灰白文字', inspirationEn: "Graphite · Soft charcoal with muted white text", colors: {
      bg:'#242424', panel:'#2D2D2D', side:'#292929', raised:'#363636', line:'#555555', control:'#A5A5A5', text:'#D6D6D6', muted:'#BFBFBF', accent:'#C8C8C8', gold:'#C8C8C8', 'button-text':'#262626', 'button-hover':'#D5D5D5', hero:'#323232', 'slot-a':'#393939', 'slot-b':'#303030', hover:'#3D3D3D', error:'#D2D2D2', 'warning-bg':'#363636', 'error-bg':'#3B3B3B'
    }},
    'gray-dark': { name: '余烬', scheme: 'dark', inspiration: '余烬 · 暖炭表面与琥珀色强调', inspirationEn: "Ember · Warm charcoal with amber accents", colors: {
      bg:'#201D1A', panel:'#302B26', side:'#27231F', raised:'#403831', line:'#615449', control:'#B0A296', text:'#F6F0E9', muted:'#D9CCC0', accent:'#EBC69B', gold:'#EACB9C', 'button-text':'#302117', 'button-hover':'#F4DFC1', hero:'#3E342D', 'slot-a':'#443A32', 'slot-b':'#332C26', hover:'#50443A', error:'#F1B3A9', 'warning-bg':'#423829', 'error-bg':'#4C302C'
    }}
  };
  if (typeof module !== 'undefined') module.exports = palettes;
  else scope.ArsenalThemes = palettes;
})(globalThis);

