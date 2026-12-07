// Shop data: loads the live product list from the Google Sheet (via /api/products)
// and falls back to the built-in list in products.js if the sheet can't be read.

const Shop = (() => {
  const BUY_URL = /^https:\/\/(rzp\.io|pages\.razorpay\.com)\//i;
  const STATUSES = ['available', 'reserved', 'sold', 'hidden'];

  function normalise(p) {
    let status = String(p.status || '').trim().toLowerCase();
    if (!STATUSES.includes(status)) status = 'reserved';
    const images = Array.isArray(p.images)
      ? p.images
      : String(p.images || '').split(',').map(s => s.trim()).filter(Boolean);
    const price = Number(p.price);
    return {
      id: String(p.id || ''),
      name: String(p.name || ''),
      type: String(p.type || ''),
      price: Number.isFinite(price) && price > 0 ? price : null,
      status,
      buy_url: BUY_URL.test(p.buy_url || '') ? p.buy_url : '',
      images,
      description: String(p.description || ''),
      dimensions: String(p.dimensions || ''),
      material: String(p.material || ''),
    };
  }

  async function fetchLive() {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 4000);
    try {
      const res = await fetch('/api/products', { signal: ctrl.signal });
      if (!res.ok) return null;
      const data = await res.json();
      return Array.isArray(data) && data.length ? data : null;
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  async function load() {
    const live = await fetchLive();
    const source = live || (typeof PRODUCTS !== 'undefined' ? PRODUCTS : []);
    return source.map(normalise).filter(p => p.id && p.name && p.status !== 'hidden');
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, c => (
      { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
    ));
  }

  // Filenames are served from /images; full https links are used as-is.
  function img(src) {
    return /^https:\/\//i.test(src) ? src : `./images/${src}`;
  }

  function price(p) {
    return p.price ? `₹${p.price.toLocaleString('en-IN')}` : '';
  }

  // What the buyer can do with a piece, in one place.
  function action(p) {
    if (p.status === 'sold') {
      return { label: 'Sold', href: 'index.html#contact', cta: 'Ask about similar pieces',
               note: 'This piece has found a home. Similar work is sometimes available.' };
    }
    if (p.status === 'reserved') {
      return { label: 'Reserved', href: 'index.html#contact', cta: 'Ask to be told if it frees up',
               note: 'Someone is holding this piece for now.' };
    }
    if (p.buy_url) {
      return { label: 'Buy now', href: p.buy_url, buy: true,
               note: 'Free shipping within India · Secure payment by Razorpay' };
    }
    return { label: 'Enquire to buy', href: 'index.html#contact', cta: null,
             note: 'Free shipping within India' };
  }

  return { load, esc, img, price, action };
})();
