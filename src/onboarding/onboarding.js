import { translate } from '../i18n/translations.js';
import { createSafeStorage } from '../storage/safe-storage.js';

export const ONBOARDING_STORAGE_KEY = 'pulze.onboarding.v1';

export function isOnboardingComplete(storage) {
  return createSafeStorage(storage).getItem(ONBOARDING_STORAGE_KEY) === 'completed';
}

export function completeOnboarding(storage) {
  createSafeStorage(storage).setItem(ONBOARDING_STORAGE_KEY, 'completed');
}

const SCREENS = [
  { title: 'onboarding.welcomeTitle', body: 'onboarding.welcomeBody', visual: 'brand' },
  { title: 'onboarding.howTitle', body: 'onboarding.howBody', visual: 'groups' },
  { title: 'onboarding.tapTitle', body: 'onboarding.tapBody', visual: 'tap' },
  { title: 'onboarding.comboTitle', body: 'onboarding.comboBody', visual: 'combo' },
];

const GROUP_COLORS = ['violet', 'cyan', 'violet', 'cyan', 'violet', 'cyan', 'violet', 'cyan', 'violet'];

function renderVisual(kind) {
  if (kind === 'groups') {
    return `<div class="onboarding__grid" aria-hidden="true">${GROUP_COLORS.map(
      (color) => `<span class="onboarding__block onboarding__block--${color}"></span>`,
    ).join('')}</div>`;
  }
  if (kind === 'tap') {
    return `<div class="onboarding__grid onboarding__grid--tap" aria-hidden="true">${[0, 1, 2]
      .map(() => '<span class="onboarding__block onboarding__block--violet"></span>')
      .join('')}<span class="onboarding__pointer">☝</span></div>`;
  }
  if (kind === 'combo') {
    return '<div class="onboarding__combo" aria-hidden="true"><span>×2</span><span>×3</span><strong>×4</strong></div>';
  }
  return '<div class="onboarding__logo" aria-hidden="true"><span></span><span></span><span></span></div>';
}

/**
 * Shows the first-launch overlay. Skipping or finishing both mark it complete.
 */
export function showOnboarding(doc, { language = 'en', storage, onDone = () => {} } = {}) {
  const t = (key) => translate(language, key);
  const dialog = doc.createElement('dialog');
  dialog.className = 'onboarding';
  dialog.setAttribute('aria-label', t('onboarding.label'));
  dialog.innerHTML = `
    <div class="onboarding__card">
      <button class="onboarding__skip" type="button">${t('onboarding.skip')}</button>
      <div class="onboarding__slides">
        ${SCREENS.map(
          (screen, index) => `
          <section class="onboarding__slide" ${index === 0 ? '' : 'hidden'}>
            ${renderVisual(screen.visual)}
            <h2 class="onboarding__title">${t(screen.title)}</h2>
            <p class="onboarding__body">${t(screen.body)}</p>
          </section>`,
        ).join('')}
      </div>
      <div class="onboarding__dots" aria-hidden="true">
        ${SCREENS.map((_, index) => `<span class="onboarding__dot${index === 0 ? ' is-active' : ''}"></span>`).join('')}
      </div>
      <button class="play-button onboarding__next" type="button">${t('onboarding.next')}</button>
    </div>
  `;
  doc.body.appendChild(dialog);

  let index = 0;
  const slides = [...dialog.querySelectorAll('.onboarding__slide')];
  const dots = [...dialog.querySelectorAll('.onboarding__dot')];
  const nextButton = dialog.querySelector('.onboarding__next');

  const finish = () => {
    completeOnboarding(storage);
    dialog.close();
    dialog.remove();
    onDone();
  };

  const show = (nextIndex) => {
    index = nextIndex;
    slides.forEach((slide, slideIndex) => {
      slide.hidden = slideIndex !== index;
    });
    dots.forEach((dot, dotIndex) => dot.classList.toggle('is-active', dotIndex === index));
    nextButton.textContent = index === SCREENS.length - 1 ? t('onboarding.play') : t('onboarding.next');
  };

  dialog.querySelector('.onboarding__skip').addEventListener('click', finish);
  nextButton.addEventListener('click', () => {
    if (index === SCREENS.length - 1) finish();
    else show(index + 1);
  });
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    finish();
  });

  dialog.showModal();
  return dialog;
}
