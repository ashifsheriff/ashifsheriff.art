// Contact form: sends messages to Ashif's email through FormSubmit (formsubmit.co).
// The first message ever sent triggers a one-time activation email from FormSubmit.

(() => {
  const ENDPOINT = 'https://formsubmit.co/ajax/ashif.sheriff@gmail.com';
  const form = document.getElementById('contactForm');
  if (!form) return;
  const status = document.getElementById('formStatus');
  const button = form.querySelector('button[type="submit"]');

  // arriving from a piece in the gallery: start the message for them
  const piece = new URLSearchParams(location.search).get('piece');
  const message = form.querySelector('textarea[name="message"]');
  if (piece && message && !message.value) {
    message.value = `Hello Ashif, I'd like to ask about ${piece.slice(0, 80)} from the gallery.`;
  }

  function show(text, ok) {
    status.textContent = text;
    status.style.color = ok ? 'green' : '#b3261e';
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }
    const data = Object.fromEntries(new FormData(form));
    if (data._honey) return; // spam bot filled the hidden field

    button.disabled = true;
    show('Sending…', true);
    try {
      const res = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          name: data.name,
          email: data.email,
          message: data.message,
          _subject: `ashifsheriff.art: message from ${data.name}`,
          _replyto: data.email,
          _template: 'table',
          _captcha: 'false',
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || String(body.success) === 'false') throw new Error(body.message || res.status);
      show('Thank you. Your message has been sent, and I’ll reply soon.', true);
      form.reset();
    } catch {
      show('Sorry, that didn’t send. Please email ashif.sheriff@gmail.com directly.', false);
    } finally {
      button.disabled = false;
    }
  });
})();
