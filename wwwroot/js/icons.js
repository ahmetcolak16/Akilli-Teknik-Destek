// Tek kalınlıkta çizgi simgeler (24 birimlik ızgara).
const paths = {
  ariza:'M12 8v5M12 16.500v.01M4.600 19.500h14.800a1.600 1.600 0 0 0 1.400-2.400L13.400 4.300a1.600 1.600 0 0 0-2.800 0L3.200 17.100a1.600 1.600 0 0 0 1.400 2.400z',
  rapor:'M4 20V10M10 20V4M16 20v-7M22 20H2',
  cihaz:'M4 4h16v12H4zM9 20h6M12 16v4',
  teknisyen:'M14.700 6.300a1 1 0 0 0 0 1.400l1.600 1.600a1 1 0 0 0 1.400 0l3.700-3.700a6 6 0 0 1-7.900 7.900L6.600 20.400a2.100 2.100 0 0 1-3-3l6.900-6.900a6 6 0 0 1 7.900-7.900z',
  kullanici:'M16 20v-1.500a3.500 3.500 0 0 0-3.500-3.500h-5A3.500 3.500 0 0 0 4 18.500V20M10 11.500A3.750 3.750 0 1 0 10 4a3.750 3.750 0 0 0 0 7.500zM21 20v-1.500a3.500 3.500 0 0 0-2.600-3.400M15.500 4.200a3.750 3.750 0 0 1 0 7.100',
  cikis:'M10 20H5V4h5M15.500 16.500 20 12l-4.500-4.500M20 12H10', ara:'M10.500 17.500a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM15.600 15.600 21 21',
  filtre:'M3 6h18M7 12h10M10 18h4', ekle:'M5 12h14M12 5v14', kapat:'M18 6 6 18M6 6l12 12', geri:'M19 12H5M11 6l-6 6 6 6', ileri:'M5 12h14M13 6l6 6-6 6',
  onceki:'m14.500 6-6 6 6 6', sonraki:'m9.500 6 6 6-6 6', ac:'m7 10 5 5 5-5', onay:'m4.500 12.500 5 5 10-11',
  uyari:'M12 7.500v5M12 16v.01M12 21.500a9.500 9.500 0 1 0 0-19 9.500 9.500 0 0 0 0 19z',
  duzenle:'M16.500 3.500a2.100 2.100 0 0 1 3 0l1 1a2.100 2.100 0 0 1 0 3L8 20l-5 1 1-5zM14 6l4 4',
  sil:'M4 6.500h16M18 6.500V20H6V6.500M9 6.500V3.500h6v3M10 11v5M14 11v5',
  takvim:'M4 5h16v16H4zM4 10h16M8.500 2.500V7M15.500 2.500V7', eposta:'M3 5h18v14H3zM3.500 6l8.500 7 8.500-7', kilit:'M5 11h14v10H5zM8 11V7.500a4 4 0 0 1 8 0V11M12 15v2.500',
  kisi:'M19 21v-1.500a4.500 4.500 0 0 0-4.500-4.500h-5A4.500 4.500 0 0 0 5 19.500V21M12 11.500a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  goster:'M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  gizle:'M10.500 5.600c.5-.1 1-.1 1.500-.1 6 0 9.500 6.500 9.500 6.500a17 17 0 0 1-2.200 3M6.300 7.200A16.500 16.500 0 0 0 2.500 12S6 18.500 12 18.500c1.800 0 3.300-.6 4.700-1.400M9.900 9.900a3 3 0 0 0 4.200 4.200M3.500 3.500l17 17',
  denge:'M12 4v16M7 20h10M5 7h14M5 7l-3 7a3.200 3.200 0 0 0 6 0zM19 7l-3 7a3.200 3.200 0 0 0 6 0z', sirala:'m8 9 4-4 4 4M8 15l4 4 4-4', artan:'m7 14 5-5 5 5', azalan:'m7 10 5 5 5-5',
  bilgisayar:'M3 4h12v10H3zM6.500 18h5M9 14v4M18.500 4H21v16h-4V4z', dizustu:'M5 5h14v10H5zM2 19h20', yazici:'M7 8V3h10v5M7 17H3V8h18v9h-4M7 13.500h10V21H7zM17.500 11v.01',
  sunucu:'M4 3h16v7H4zM4 14h16v7H4zM8 6.500v.01M8 17.500v.01M12 6.500h4.500M12 17.500h4.500', projeksiyon:'M2.500 7h19v10h-19zM15 14.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5zM6 12h3M6 17v3M18 17v3',
  ag:'M3 9h18v7H3zM7 12.500v.01M11 12.500v.01M15 12.500h2.500M7 16v4M17 16v4M12 9V4', kablosuz:'M2.500 9.500a14 14 0 0 1 19 0M6 13a9 9 0 0 1 12 0M9.300 16.500a4.200 4.200 0 0 1 5.400 0M12 20v.01',
  kamera:'M3 7l14-3 1.500 6-14 3zM8.500 12.200V17H4M18 5.500l3-.6.8 3.200-3 .7', telefon:'M5 3h4.500l1.500 5-2.500 1.700a12 12 0 0 0 5.800 5.800L16 13l5 1.500V19a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2z',
  ekran:'M2.500 4h19v12.500h-19zM8 20.500h8', guc:'M13 2.500 5 13.500h6l-1 8 8-11h-6z'
};
export const icon = (name, size = 18) => `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor"
  stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]}"/></svg>`;

// Marka: tek bir hattın çizdiği "a" harfi. Hattın kapandığı yerde bir istasyon durur.
export const mark = (size = 34) => `<svg class="mark" width="${size}" height="${size}" viewBox="0 0 40 40" fill="none" aria-hidden="true">
  <rect class="mark-tile" width="40" height="40" rx="9"/>
  <path class="mark-line" d="M11 10.500h11.500l5.500 5.500v14" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>
  <path class="mark-line" d="M28 20H15.500L11 24.500v1.500l4 4H23" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>
  <circle class="mark-stop" cx="28" cy="30" r="4.750" stroke-width="3"/></svg>`;
export const brand = size => `<span class="brand">${mark(size)}<span>Akıllı Teknik Destek</span></span>`;
