import './privacy-policy.css';
import { PRIVACY_POLICY } from './privacy-content.js';

const LANGUAGES = ['fr', 'en'];

function detectLanguage() {
  const requested = new URLSearchParams(window.location.search).get('lang');
  if (LANGUAGES.includes(requested)) return requested;
  return navigator.language?.toLowerCase().startsWith('fr') ? 'fr' : 'en';
}

function createElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text) element.textContent = text;
  return element;
}

function renderSection(section) {
  const article = createElement('section', 'privacy-section');
  article.append(createElement('h2', '', section.title));

  section.paragraphs?.forEach((paragraph) => {
    article.append(createElement('p', '', paragraph));
  });

  if (section.items?.length) {
    const list = createElement('ul', 'privacy-list');
    section.items.forEach((item) => list.append(createElement('li', '', item)));
    article.append(list);
  }

  if (section.links?.length) {
    const list = createElement('ul', 'privacy-links');
    section.links.forEach(({ label, href }) => {
      const item = createElement('li');
      const anchor = createElement('a', '', label);
      anchor.href = href;
      if (href.startsWith('https://')) {
        anchor.target = '_blank';
        anchor.rel = 'noopener noreferrer';
      }
      item.append(anchor);
      list.append(item);
    });
    article.append(list);
  }

  return article;
}

function renderPolicy(language) {
  const content = PRIVACY_POLICY[language];
  const root = document.getElementById('privacy-root');
  root.replaceChildren();

  document.documentElement.lang = language;
  document.title = content.title;

  const intro = createElement('header', 'privacy-intro');
  intro.append(
    createElement('h1', '', content.heading),
    createElement('p', 'privacy-updated', `${content.updatedLabel} : ${content.updatedDate}`),
    createElement('p', 'privacy-lead', content.intro),
  );
  root.append(intro, ...content.sections.map(renderSection));

  const back = createElement('a', 'privacy-back', content.backLabel);
  back.href = '/';
  root.append(back);

  document.querySelectorAll('[data-lang]').forEach((button) => {
    const active = button.dataset.lang === language;
    button.setAttribute('aria-pressed', String(active));
  });
}

function setLanguage(language) {
  const url = new URL(window.location.href);
  url.searchParams.set('lang', language);
  window.history.replaceState(null, '', url);
  renderPolicy(language);
}

document.querySelectorAll('[data-lang]').forEach((button) => {
  button.addEventListener('click', () => setLanguage(button.dataset.lang));
});

renderPolicy(detectLanguage());
