// Monochrome Inline Vector SVG Library — Zero Emoji Policy
(function () {
  const ATTRS = 'viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';

  const PATHS = {
    prism: '<polygon points="12 2 21 7 21 17 12 22 3 17 3 7 12 2" fill="url(#alcPrismGrad)" stroke="rgba(255,255,255,0.45)" stroke-width="1.2"/><path d="M12 2v20M3 7l9 5 9-5" stroke="rgba(255,255,255,0.5)" stroke-width="1"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    close: '<path d="M18 6L6 18M6 6l12 12"/>',
    home: '<path d="M3 10.5L12 3l9 7.5"/><path d="M5 9.5V20a1 1 0 001 1h12a1 1 0 001-1V9.5"/>',
    tag: '<path d="M20.5 13.5l-7 7a2 2 0 01-2.8 0L3 12.8V4h8.8l8.7 8.7a2 2 0 010 .8z"/><circle cx="7.5" cy="7.5" r="1.2"/>',
    wallet: '<rect x="3" y="6" width="18" height="13" rx="3"/><path d="M16 12.5h2.5"/>',
    shield: '<path d="M12 3l7 3v5c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6l7-3z"/>',
    shieldCheck: '<path d="M12 3l7 3v5c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6l7-3z"/><path d="M9 12l2 2 4-4"/>',
    alert: '<path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9L2.5 17.5A2 2 0 004.2 20.5h15.6a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z"/>',
    bang: '<path d="M12 6v8M12 18h.01"/>',
    arrowRight: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    arrowLeft: '<path d="M19 12H5M11 18l-6-6 6-6"/>',
    download: '<path d="M12 3v12M7 10l5 5 5-5"/><path d="M5 20h14"/>',
    arrowUpRight: '<path d="M7 17L17 7M8 7h9v9"/>',
    arrowUp: '<path d="M12 19V5M6 11l6-6 6 6"/>',
    send: '<path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z"/>',
    bell: '<path d="M18 8a6 6 0 10-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M13.7 21a2 2 0 01-3.4 0"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 20a8 8 0 0116 0"/>',
    users: '<path d="M16 21v-2a4 4 0 00-4-4H6a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 00-3-3.87"/><path d="M16 3.13a4 4 0 010 7.75"/>',
    cart: '<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M3 4h2l2.4 10.5a2 2 0 002 1.5h8.2a2 2 0 002-1.6L21 7H6.2"/>',
    check: '<path d="M5 13l4 4L19 7"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    sliders: '<path d="M4 6h16M4 12h16M4 18h16"/><circle cx="8" cy="6" r="2"/><circle cx="16" cy="12" r="2"/><circle cx="10" cy="18" r="2"/>',
    refresh: '<path d="M20 11A8 8 0 106.3 16.7"/><path d="M20 4v7h-7"/>',
    copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/>',
    bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z"/>',
    logout: '<path d="M16 17l5-5-5-5M21 12H9M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4"/>',
    trash: '<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/>',
    star: '<polygon points="12 2.5 15 8.7 21.8 9.6 16.8 14.3 18.1 21 12 17.7 5.9 21 7.2 14.3 2.2 9.6 9 8.7 12 2.5"/>',
    starFilled: '<polygon points="12 2.5 15 8.7 21.8 9.6 16.8 14.3 18.1 21 12 17.7 5.9 21 7.2 14.3 2.2 9.6 9 8.7 12 2.5" fill="currentColor" stroke="currentColor"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/>',
    book: '<path d="M4 19.5A2.5 2.5 0 016.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 014 19.5v-15A2.5 2.5 0 016.5 2z"/>',
    chevronDown: '<path d="M6 9l6 6 6-6"/>',
    chevronUp: '<path d="M18 15l-6-6-6 6"/>',
    package: '<path d="M16.5 9.4l-9-5.19M21 16V8a2 2 0 00-1-1.73l-7-4a2 2 0 00-2 0l-7 4A2 2 0 003 8v8a2 2 0 001 1.73l7 4a2 2 0 002 0l7-4A2 2 0 0021 16z"/><path d="M3.27 6.96L12 12.01l8.73-5.05M12 22.08V12"/>',
    message: '<path d="M21 11.5a8.38 8.38 0 01-.9 3.8 8.5 8.5 0 01-7.6 4.7 8.38 8.38 0 01-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 01-.9-3.8 8.5 8.5 0 014.7-7.6 8.38 8.38 0 013.8-.9h.5a8.48 8.48 0 018 8v.5z"/>',
    share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.59 13.51l6.83 3.98M15.41 6.51l-6.82 3.98"/>',
    google: '<path d="M21.35 11.1h-9.18v2.73h5.51c-.24 1.28-.96 2.36-2.04 3.09v2.56h3.3c1.93-1.78 3.04-4.4 3.04-7.5 0-.62-.06-1.22-.16-1.8z" fill="currentColor" stroke="none"/><path d="M12.17 22c2.75 0 5.06-.91 6.75-2.46l-3.3-2.56c-.91.61-2.08.97-3.45.97-2.66 0-4.91-1.79-5.71-4.2H3.06v2.64C4.74 19.73 8.19 22 12.17 22z" fill="currentColor" stroke="none"/><path d="M6.46 13.75a6.03 6.03 0 010-3.82V7.29H3.06a9.98 9.98 0 000 9.1l3.4-2.64z" fill="currentColor" stroke="none"/><path d="M12.17 5.73c1.5 0 2.84.51 3.9 1.52l2.92-2.92C17.22 2.68 14.92 1.7 12.17 1.7 8.19 1.7 4.74 3.97 3.06 7.29l3.4 2.64c.8-2.41 3.05-4.2 5.71-4.2z" fill="currentColor" stroke="none"/>'
  };

  window.Icons = {
    svg(name, cls = '') {
      const inner = PATHS[name] || PATHS.shield;
      return `<svg class="${cls}" ${ATTRS}>${inner}</svg>`;
    },
    starRow(avg, size = 13) {
      const rounded = Math.round(Number(avg || 0));
      let html = '<span class="star-row" aria-label="Peringkat ' + Number(avg || 0).toFixed(1) + ' dari 5">';
      for (let i = 1; i <= 5; i++) {
        const inner = i <= rounded ? PATHS.starFilled : PATHS.star;
        html += `<svg width="${size}" height="${size}" class="${i <= rounded ? 'star-on' : 'star-off'}" ${ATTRS}>${inner}</svg>`;
      }
      html += '</span>';
      return html;
    },
    brandImg(size = 26) {
      return `<img class="brand-badge-img" src="/assets/favicon-alcstamall.png" alt="Logo AlcstaMall" width="${size}" height="${size}" style="width:${size}px;height:${size}px">`;
    },
    prismLogo(size = 28) {
      return `<img class="brand-badge-img" src="/assets/favicon-alcstamall.png" alt="Logo AlcstaMall" width="${size}" height="${size}" style="width:${size}px;height:${size}px">`;
    }
  };
})();
