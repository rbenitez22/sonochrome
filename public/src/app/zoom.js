/* Zoom view: hides the masthead and the settings column so the active view's card fills the window
   (for screen recordings). State is data-zoom on <main>, not saved: a reload shows the normal layout.
   Every [data-zoom-toggle] button toggles it; Esc leaves it. */

const ZOOM_IN = { label: 'Zoom', title: 'Zoom: hide the title and settings' };
const ZOOM_OUT = { label: 'Exit zoom', title: 'Exit zoom: show the title and settings (Esc)' };

const buttons = () => document.querySelectorAll('[data-zoom-toggle]');

export const isZoomed = () => document.querySelector('main').hasAttribute('data-zoom');

// Reflect the state on every toggle button: pressed, its screen-reader label and its tooltip.
function showState(on) {
  const t = on ? ZOOM_OUT : ZOOM_IN;
  buttons().forEach((b) => {
    b.setAttribute('aria-pressed', String(on));
    b.title = t.title;
    b.querySelector('.vh').textContent = t.label;
  });
}

export function setZoom(on) {
  if (on === isZoomed()) return;
  document.querySelector('main').toggleAttribute('data-zoom', on);
  showState(on);
  // The score, roll and canvases redraw for their new size on resize.
  window.dispatchEvent(new Event('resize'));
}

export function initZoom() {
  buttons().forEach((b) => b.addEventListener('click', () => setZoom(!isZoomed())));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && isZoomed()) setZoom(false); });
}
