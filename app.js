'use strict';

const menuButton = document.querySelector('.menu-toggle');
const mobileNav = document.querySelector('#mobile-nav');
function setMenu(open) {
  mobileNav.hidden = !open;
  menuButton.setAttribute('aria-expanded', String(open));
  menuButton.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
}
menuButton.addEventListener('click', () => setMenu(mobileNav.hidden));
mobileNav.addEventListener('click', event => {
  const link = event.target.closest('a');
  if (!link) return;
  setMenu(false);
  const target = document.querySelector(link.hash);
  target.tabIndex = -1;
  target.focus({preventScroll: true});
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !mobileNav.hidden) {
    setMenu(false);
    menuButton.focus();
  }
});
window.matchMedia('(min-width: 701px)').addEventListener('change', () => setMenu(false));

const tiers = [
  'A micro French tip, dots or a single accent nail. A little detail over your favourite colour.',
  'A pattern across the whole set. Think swirls, flames, marble or a deeper French tip.',
  'A pick ’n’ mix of intricate designs. Pair lettering with gems, or give every nail its own pattern.',
  'Detailed custom artwork and sculpted 3D elements across most or all of the set.'
];
const cards = [...document.querySelectorAll('[data-tier]')];
const tierName = document.querySelector('#tier-name');
const tierDescription = document.querySelector('#tier-description');
let selectedTier = '1';
let tierChosen = false;
for (const card of cards) {
  card.addEventListener('click', () => {
    selectedTier = card.dataset.tier;
    tierChosen = true;
    for (const candidate of cards) {
      candidate.setAttribute('aria-pressed', String(candidate === card));
    }
    tierName.textContent = 'Tier ' + selectedTier + ' · ' + card.querySelector('strong').textContent;
    tierDescription.textContent = tiers[Number(selectedTier) - 1];
  });
}

const planner = document.querySelector('#planner');
const form = document.querySelector('#plan-form');
const fields = form.elements;
const draft = document.querySelector('#draft');
const note = document.querySelector('#note');
const status = document.querySelector('.draft-status');
const copy = document.querySelector('#copy');

function showForm() {
  form.hidden = false;
  draft.hidden = true;
}
function openPlanner(service, tier) {
  setMenu(false);
  if (service) fields.namedItem('service').value = service;
  fields.namedItem('tier').value = tier;
  showForm();
  planner.showModal();
  planner.scrollTop = 0;
}
document.querySelector('[data-plan]').addEventListener('click', () => openPlanner(null, selectedTier));
for (const row of document.querySelectorAll('[data-service]')) {
  row.addEventListener('click', () => openPlanner(row.dataset.service, tierChosen ? selectedTier : '0'));
}
document.querySelector('.close').addEventListener('click', () => planner.close());
planner.addEventListener('click', event => {
  if (event.target !== planner) return;
  const bounds = planner.getBoundingClientRect();
  if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) planner.close();
});
for (const input of [fields.namedItem('day'), fields.namedItem('idea')]) {
  input.addEventListener('input', () => input.setCustomValidity(''));
}
form.addEventListener('submit', event => {
  event.preventDefault();
  for (const name of ['day', 'idea']) {
    const input = fields.namedItem(name);
    if (!input.value.trim()) {
      input.setCustomValidity('Please add a few words.');
      input.reportValidity();
      return;
    }
  }
  const value = name => fields.namedItem(name).value.trim();
  const art = fields.namedItem('tier').selectedOptions[0].textContent;
  note.value = [
    'Hi Grace! I’d like to ask about a set.',
    'Service: ' + value('service'), 'Art level: ' + art,
    'Preferred day: ' + value('day'), 'Current nails: ' + value('current'),
    'Desired length: ' + value('length'), 'Design idea: ' + value('idea')
  ].join('\n');
  form.hidden = true;
  draft.hidden = false;
  status.textContent = 'Nothing has been sent.';
  planner.scrollTop = 0;
  copy.focus();
});
document.querySelector('#edit').addEventListener('click', () => {
  showForm();
  fields.namedItem('service').focus();
});
copy.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(note.value);
    status.textContent = 'Note copied. Nothing has been sent.';
  } catch {
    note.focus();
    note.select();
    status.textContent = 'Note selected. Use your device’s Copy command. Nothing has been sent.';
  }
});

