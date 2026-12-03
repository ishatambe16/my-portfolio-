# Isha Tambe — Portfolio

## Run locally
1. Open this folder in Antigravity or VS Code.
2. Open `index.html` using Live Server / preview.
3. Keep the `frames`, `assets`, `styles.css`, `script.js`, and `.nojekyll` paths unchanged.

## Included
- Burgundy Editorial design preserving Isha's identity, portrait, and `PORTFOLIO` backdrop
- Self-contained CSS (`styles.css`) with zero external CSS framework build dependencies
- Responsive navigation (desktop + mobile drawer) with active section highlighting
- 30 supplied JPG frames in `frames/` (`ezgif-frame-001.jpg` to `ezgif-frame-030.jpg`)
- Optimized full-screen hero canvas that preloads anchor frames first, crossfades smoothly over ~6.2s, and pauses when off-screen
- Local SVG project visuals in `assets/`
- SEO metadata, Open Graph tags, inline SVG favicon, and `.nojekyll` for GitHub Pages

## Notes before publishing
- The contact form currently runs in preview mode because it is not connected to a mail backend. To receive real emails on GitHub Pages, create a free Formspree endpoint and add `action="https://formspree.io/f/YOUR_FORM_ID" method="POST"` to `<form id="contact-form">` in `index.html`.
- Update `og:url` and absolute image URLs in `index.html` if desired once your GitHub Pages URL is live.
