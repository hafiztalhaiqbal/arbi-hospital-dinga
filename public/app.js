document.documentElement.classList.add('js');

// Hospital contact numbers. Fill these in ONLY with numbers confirmed by the hospital.
// Use the local format, e.g. '0300 1234567'. Buttons for an empty number are hidden on the live site.
const CONTACT = {
  call: '0306 6231209',
  whatsapp: '0306 6231209',
  emergency: '0306 6231209',
};

// Optional per-doctor details. Fill `qualification` and `speciality` only with details confirmed by the hospital.
const doctors = [
  // Details from the hospital's doctor poster (confirmed by the site owner, Dec 2026).
  // sessions: opening times in minutes after midnight, e.g. [[540, 1020]] = 9:00 am – 5:00 pm.
  { id: 'khalid', name: 'Dr. Khalid Arbi', qualification: 'MBBS', speciality: 'Medical Director', services: [], image: 'images/dr_khalid.webp', booking: 'slot', schedule: 'Saturday – Thursday', hours: '9:00 am – 5:00 pm', dayOff: 'Friday off', closed: [5], sessions: [[540, 1020]] },
  { id: 'ahmed', name: 'Dr. Ahmed Mutee-ur-Rasool', qualification: 'BDS', speciality: 'Dental Surgeon', services: ['Dental X-ray', 'Scaling', 'Filling', 'Teeth whitening'], image: 'images/dr_ahmed.webp', booking: 'slot', schedule: 'Saturday – Thursday', hours: '10:00 am – 6:00 pm', dayOff: 'Friday off', closed: [5], sessions: [[600, 1080]] },
  { id: 'ehsan', name: 'Dr. Ahsan Bashir Arbi', qualification: 'MBBS, FCPS (Cardiology)', speciality: 'Consultant Cardiologist', services: ['ECG', 'Echo', 'ETT', 'Holter', 'CCU'], image: 'images/dr_ehsan.webp', booking: 'slot', schedule: 'Monday – Saturday', hours: '11:00 am – 2:00 pm & 4:00 pm – 7:00 pm', dayOff: 'Sunday off', closed: [0], sessions: [[660, 840], [960, 1140]] },
  { id: 'abuzar', name: 'Dr. Abuzar Siddique', qualification: 'MBBS, MCPS', speciality: 'ENT Specialist', services: ['Ear problems', 'Nose problems', 'Throat problems', 'Hearing issues', 'Sinus problems'], image: 'images/dr_abuzar.webp', booking: 'queue', schedule: 'Every Wednesday & Saturday', hours: '11:00 am – 2:00 pm', dayOff: '', closed: [0, 1, 2, 4, 5], sessions: [[660, 840]] },
];

// Paste the deployed Google Apps Script Web App URL here (must end in /exec).
// Leave blank until the hospital owner has completed the setup in apps-script/README.md.
const BOOKING_ENDPOINT = '';

const grid = document.querySelector('#doctor-grid');
const dialog = document.querySelector('#booking-dialog');
const content = document.querySelector('#booking-content');
const sessionTaken = new Set(); // Demonstration only. This is not a shared or hospital booking record.
const state = { step: 1, doctor: null, date: '', slot: '', kind: 'Normal', person: {} };
const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

function cardMarkup(d, index) {
  const queue = d.booking === 'queue';
  const credential = d.qualification ? escapeHtml(d.qualification) : 'Arbi Hospital Dinga';
  const speciality = d.speciality ? `<p class="doctor-speciality">${escapeHtml(d.speciality)}</p>` : '';
  return `<article class="doctor-card reveal reveal-soft" data-tilt><div class="doctor-photo-wrap"><img class="doctor-photo" src="${d.image}" alt="Portrait of ${d.name}" width="640" height="768" loading="lazy" decoding="async"><span class="doctor-ordinal">0${index + 1} / 0${doctors.length}</span></div><div class="doctor-info"><h3 class="doctor-name">${d.name}</h3><p class="doctor-credential">${credential}</p>${speciality}<span class="doctor-badge ${queue ? 'queue' : 'slot'}"><i></i>${queue ? 'Queue appointment' : 'By appointment'}</span>${d.services.length ? `<ul class="doctor-services" aria-label="Services">${d.services.map((s) => `<li>${escapeHtml(s)}</li>`).join('')}</ul>` : ''}<div class="doctor-card-foot"><span class="schedule-small"><b>${d.schedule}</b>${d.hours}${d.dayOff ? ` · ${d.dayOff}` : ''}</span><button class="doctor-book" type="button" data-doctor="${d.id}" aria-label="Book an appointment with ${d.name}">Book <span aria-hidden="true">→</span></button></div></div></article>`;
}
grid.innerHTML = doctors.map(cardMarkup).join('');
document.querySelector('#year').textContent = new Date().getFullYear();

function dateKey(date) {
  const y = date.getFullYear(); const m = String(date.getMonth() + 1).padStart(2, '0'); const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
function dateFromKey(value) { const [y, m, d] = value.split('-').map(Number); return new Date(y, m - 1, d, 12); }
function dateLabel(value, long = false) {
  const date = dateFromKey(value);
  return long ? `${weekdays[date.getDay()]}, ${monthNames[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}` : `${monthNames[date.getMonth()].slice(0, 3)} ${date.getDate()}`;
}
function doctorDates(doctor) {
  const result = [];
  for (let offset = 0; offset < 30 && result.length < 10; offset++) {
    const date = new Date(); date.setHours(12, 0, 0, 0); date.setDate(date.getDate() + offset);
    if (!doctor.closed.includes(date.getDay())) result.push(dateKey(date));
  }
  return result;
}
function timeSlots(doctor, date) {
  const result = [];
  const current = new Date();
  const isToday = date === dateKey(current);
  const minutes = doctor.sessions.flatMap(([from, to]) => Array.from({ length: Math.ceil((to - from) / 10) }, (_, i) => from + i * 10));
  for (const mins of minutes) {
    if (isToday && mins <= current.getHours() * 60 + current.getMinutes()) continue;
    const hh24 = Math.floor(mins / 60); const mm = mins % 60;
    const suffix = hh24 >= 12 ? 'pm' : 'am'; const hh = hh24 % 12 || 12;
    result.push({ value: `${String(hh24).padStart(2, '0')}:${String(mm).padStart(2, '0')}`, label: `${hh}:${String(mm).padStart(2, '0')} ${suffix}` });
  }
  return result;
}
function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}
function setStep(step) {
  state.step = step;
  document.querySelectorAll('.step').forEach((el, index) => {
    el.classList.toggle('active', index + 1 === step);
    el.classList.toggle('done', index + 1 < step);
  });
}
function ensureDoctorDate() {
  if (!state.doctor) return;
  const dates = doctorDates(state.doctor);
  if (!dates.includes(state.date)) state.date = dates[0] || '';
  const slots = state.doctor.booking === 'slot' ? timeSlots(state.doctor, state.date) : [];
  if (!slots.some((slot) => slot.value === state.slot)) state.slot = slots.find((slot) => !sessionTaken.has(`${state.doctor.id}|${state.date}|${slot.value}`))?.value || '';
}
function bookingForm() {
  const doctor = state.doctor;
  const dates = doctorDates(doctor);
  const queue = doctor.booking === 'queue';
  const slots = queue ? [] : timeSlots(doctor, state.date);
  const available = slots.filter((slot) => !sessionTaken.has(`${doctor.id}|${state.date}|${slot.value}`));
  return `<div class="field-group"><label class="form-label">Choose your doctor</label><div class="doctor-select-grid">${doctors.map((d) => `<button class="doctor-option ${d.id === doctor.id ? 'selected' : ''}" type="button" data-pick-doctor="${d.id}"><img src="${d.image}" alt=""><span><b>${d.name}</b><small>${d.booking === 'queue' ? 'Queue appointment' : 'By appointment'}</small></span></button>`).join('')}</div></div>
  <div class="field-group"><label class="form-label" for="booking-date">${queue ? 'Choose a queue day' : 'Choose a date'}</label><div class="date-row">${dates.map((date) => { const d = dateFromKey(date); return `<button type="button" class="date-chip ${state.date === date ? 'selected' : ''}" data-date="${date}"><small>${weekdays[d.getDay()].slice(0, 3)}</small><b>${monthNames[d.getMonth()].slice(0, 3)} ${d.getDate()}</b></button>`; }).join('')}</div>${queue ? '<div class="queue-callout"><span>◷</span><div><b>Queue visits, ${escapeHtml(doctor.schedule)} · ${escapeHtml(doctor.hours)}</b><small>Patients are seen in order. A token is only a front-end preview and is not issued by the hospital.</small></div></div>' : ''}</div>
  ${queue ? `<div class="field-group"><label class="form-label" for="booking-visit-kind">Appointment type</label><div class="choice-pair"><button type="button" class="choice-chip ${state.kind === 'Normal' ? 'selected' : ''}" data-kind="Normal">Normal</button><button type="button" class="choice-chip ${state.kind === 'Advance' ? 'selected' : ''}" data-kind="Advance">Advance</button></div></div>` : `<div class="field-group"><label class="form-label">Choose a time · ${doctor.hours}</label><div class="slot-grid">${slots.map((slot) => { const key = `${doctor.id}|${state.date}|${slot.value}`; const blocked = sessionTaken.has(key); return `<button type="button" class="slot-chip ${state.slot === slot.value ? 'selected' : ''}" data-slot="${slot.value}" ${blocked ? 'disabled' : ''}>${slot.label}</button>`; }).join('')}</div><p class="time-hint">10-minute appointment times. ${available.length} options currently shown in this demo.</p></div><div class="field-group"><label class="form-label" for="booking-kind">Appointment type</label><div class="choice-pair"><button type="button" class="choice-chip ${state.kind === 'Normal' ? 'selected' : ''}" data-kind="Normal">Normal</button><button type="button" class="choice-chip ${state.kind === 'Advance' ? 'selected' : ''}" data-kind="Advance">Advance</button></div></div>`}
  <div class="booking-error" aria-live="polite"></div><div class="dialog-actions"><button class="button button-secondary" type="button" data-cancel>Cancel</button><button class="button button-primary" type="button" data-next>Continue <span>→</span></button></div>`;
}
function patientForm() {
  const p = state.person;
  return `<div class="form-grid"><div class="field-group"><label class="form-label" for="patient-name">Full name</label><input class="field" id="patient-name" name="name" autocomplete="name" placeholder="Your full name" value="${escapeHtml(p.name)}" required></div><div class="field-group"><label class="form-label" for="patient-phone">Phone number</label><input class="field" id="patient-phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="03XX XXXXXXX" value="${escapeHtml(p.phone)}" required></div><div class="field-group"><label class="form-label" for="patient-age">Age</label><input class="field" id="patient-age" name="age" type="number" min="0" max="120" placeholder="Age in years" value="${escapeHtml(p.age)}" required></div><div class="field-group"><label class="form-label" for="patient-gender">Gender</label><select class="field" id="patient-gender" name="gender" required><option value="">Choose</option>${['Female', 'Male', 'Prefer not to say'].map((v) => `<option ${p.gender === v ? 'selected' : ''}>${v}</option>`).join('')}</select></div></div><div class="field-group"><label class="form-label" for="patient-reason">Reason for visit</label><textarea class="field" id="patient-reason" name="reason" rows="3" maxlength="220" placeholder="Briefly tell us what you need help with" style="height:auto;min-height:74px;padding:10px 11px;resize:vertical" required>${escapeHtml(p.reason)}</textarea></div><p class="form-footnote">Your request details will be sent to the hospital’s private Google booking sheet after the booking connection is activated.</p><div class="booking-error" aria-live="polite"></div><div class="dialog-actions"><button class="button button-secondary" type="button" data-back>Back</button><button class="button button-primary" type="button" data-next>Review request <span>→</span></button></div>`;
}
function review() {
  const doctor = state.doctor;
  const time = doctor.booking === 'queue' ? `Queue visit · ${doctor.schedule}, ${doctor.hours}` : `${state.slotLabel || timeSlots(doctor, state.date).find((v) => v.value === state.slot)?.label || ''} · ${doctor.hours}`;
  return `<div class="summary-card"><div class="summary-head"><img src="${doctor.image}" alt=""><div><b>${doctor.name}</b><small>Arbi Hospital Dinga · ${doctor.booking === 'queue' ? 'Queue appointment' : '10-minute appointment'}</small></div></div><div class="summary-fields"><div><small>DATE</small><b>${dateLabel(state.date, true)}</b></div><div><small>TIME / ARRANGEMENT</small><b>${escapeHtml(time)}</b></div><div><small>APPOINTMENT TYPE</small><b>${state.kind} booking request</b></div><div><small>PATIENT</small><b>${escapeHtml(state.person.name)}, ${escapeHtml(state.person.age)} years</b></div><div><small>PHONE</small><b>${escapeHtml(state.person.phone)}</b></div><div><small>GENDER</small><b>${escapeHtml(state.person.gender)}</b></div><div style="grid-column:1/-1"><small>REASON FOR VISIT</small><b>${escapeHtml(state.person.reason)}</b></div></div></div><p class="form-footnote">Sending this request shares the details above with Arbi Hospital Dinga. The hospital will contact you to confirm; this is not a confirmed appointment.</p><div class="booking-error" aria-live="polite"></div><div class="dialog-actions"><button class="button button-secondary" type="button" data-back>Edit details</button><button class="button button-primary" type="button" data-submit>Send booking request <span>→</span></button></div>`;
}
function success() {
  const isQueue = state.doctor.booking === 'queue';
  const ref = `DEMO-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
  if (!isQueue) sessionTaken.add(`${state.doctor.id}|${state.date}|${state.slot}`);
  return `<div class="success-mark">✓</div><h3 class="success-title">Your request preview is ready</h3><p class="success-copy">Here’s a copy of the information you entered. The hospital has not received this request, and your appointment is not booked yet.</p><div class="demo-reference"><span>DEMO REFERENCE</span><strong>${ref}</strong></div>${isQueue ? '<p class="success-warning">Queue token numbers are not assigned by this demo. Please contact the hospital to confirm a queue visit.</p>' : `<p class="success-warning">This selected time is now marked unavailable in this browser session only. It has not been reserved at the hospital.</p>`}<div class="summary-card" style="margin-top:14px"><div class="summary-fields" style="padding-top:0"><div><small>DOCTOR</small><b>${state.doctor.name}</b></div><div><small>DATE</small><b>${dateLabel(state.date, true)}</b></div><div><small>TIME / ARRANGEMENT</small><b>${isQueue ? 'Queue visit' : escapeHtml(timeSlots(state.doctor, state.date).find((s) => s.value === state.slot)?.label || '')}</b></div><div><small>APPOINTMENT TYPE</small><b>${state.kind}</b></div><div style="grid-column:1/-1"><small>PATIENT</small><b>${escapeHtml(state.person.name)} · ${escapeHtml(state.person.phone)}</b></div></div></div><div class="success-actions"><button class="button button-primary" type="button" data-finish>Done <span>✓</span></button></div>`;
}
function render() {
  setStep(state.step);
  if (state.step === 1) content.innerHTML = bookingForm();
  else if (state.step === 2) content.innerHTML = patientForm();
  else if (state.step === 3) content.innerHTML = review();
  else content.innerHTML = success();
}
function openBooking(doctorId = doctors[0].id) {
  state.step = 1; state.doctor = doctors.find((d) => d.id === doctorId) || doctors[0]; state.date = ''; state.slot = ''; state.kind = 'Normal'; state.person = {}; state.slotLabel = '';
  ensureDoctorDate(); render(); dialog.showModal();
}
document.addEventListener('click', (event) => {
  const bookingTrigger = event.target.closest('[data-open-booking]');
  if (bookingTrigger) { event.preventDefault(); openBooking(); return; }
  const doctorTrigger = event.target.closest('[data-doctor]');
  if (doctorTrigger) { openBooking(doctorTrigger.dataset.doctor); return; }
  if (event.target.closest('.dialog-close') || event.target.closest('[data-cancel]')) { dialog.close(); return; }
  const selectDoctor = event.target.closest('[data-pick-doctor]');
  if (selectDoctor) { state.doctor = doctors.find((d) => d.id === selectDoctor.dataset.pickDoctor); state.date = ''; state.slot = ''; ensureDoctorDate(); render(); return; }
  const dateChoice = event.target.closest('[data-date]');
  if (dateChoice) { state.date = dateChoice.dataset.date; state.slot = ''; ensureDoctorDate(); render(); return; }
  const slotChoice = event.target.closest('[data-slot]');
  if (slotChoice) { state.slot = slotChoice.dataset.slot; state.slotLabel = slotChoice.textContent; render(); return; }
  const kindChoice = event.target.closest('[data-kind]');
  if (kindChoice) { state.kind = kindChoice.dataset.kind; render(); return; }
  if (event.target.closest('[data-back]')) { state.step = state.step === 3 ? 2 : 1; render(); return; }
  if (event.target.closest('[data-next]')) {
    const error = content.querySelector('.booking-error');
    if (state.step === 1) {
      if (!state.date || (state.doctor.booking === 'slot' && !state.slot)) { error.textContent = state.doctor.booking === 'queue' ? 'Choose an available queue day to continue.' : 'Choose an available time to continue.'; return; }
      state.step = 2; render(); return;
    }
    const form = content.querySelector('.dialog-body') || content;
    const name = content.querySelector('#patient-name');
    if (!name) return;
    const elements = ['#patient-name', '#patient-phone', '#patient-age', '#patient-gender', '#patient-reason'].map((selector) => content.querySelector(selector));
    const invalid = elements.find((el) => !el.checkValidity());
    if (invalid) { invalid.reportValidity(); return; }
    const phone = content.querySelector('#patient-phone');
    if (!/[0-9+()\-\s]{7,}/.test(phone.value) || phone.value.replace(/\D/g, '').length < 7) { content.querySelector('.booking-error').textContent = 'Enter a valid phone number to continue.'; phone.focus(); return; }
    state.person = { name: name.value.trim(), phone: phone.value.trim(), age: content.querySelector('#patient-age').value, gender: content.querySelector('#patient-gender').value, reason: content.querySelector('#patient-reason').value.trim() };
    state.step = 3; render(); return;
  }
  if (event.target.closest('[data-submit]')) {
    const error = content.querySelector('.booking-error');
    if (!/^https:\/\/script\.google\.com\/macros\/s\/.+\/exec$/.test(BOOKING_ENDPOINT)) {
      error.textContent = 'The hospital booking connection is not activated yet. No request has been sent.';
      return;
    }
    const payload = {
      doctorId: state.doctor.id, doctor: state.doctor.name, bookingMode: state.doctor.booking,
      date: state.date, slot: state.doctor.booking === 'queue' ? '' : state.slot,
      appointmentType: state.kind, name: state.person.name, phone: state.person.phone,
      age: state.person.age, gender: state.person.gender, reason: state.person.reason, website: ''
    };
    const form = document.createElement('form');
    form.method = 'POST'; form.action = BOOKING_ENDPOINT; form.target = '_self';
    Object.entries(payload).forEach(([name, value]) => {
      const input = document.createElement('input'); input.type = 'hidden'; input.name = name; input.value = value; form.appendChild(input);
    });
    document.body.appendChild(form); form.submit(); form.remove();
    return;
  }
  if (event.target.closest('[data-finish]')) { dialog.close(); return; }
});
dialog.querySelector('.dialog-close').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });
const menuToggle = document.querySelector('.menu-toggle');
const navLinks = document.querySelector('.nav-links');
function closeMenu() { navLinks.classList.remove('open'); menuToggle.setAttribute('aria-expanded', 'false'); menuToggle.setAttribute('aria-label', 'Open navigation'); }
menuToggle.addEventListener('click', () => {
  const open = navLinks.classList.toggle('open');
  menuToggle.setAttribute('aria-expanded', String(open));
  menuToggle.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
});
navLinks.querySelectorAll('a').forEach((link) => link.addEventListener('click', closeMenu));
document.addEventListener('keydown', (event) => { if (event.key === 'Escape' && navLinks.classList.contains('open')) { closeMenu(); menuToggle.focus(); } });

/* ---------- Contact buttons (Call / WhatsApp / Emergency) ---------- */
const isLocalPreview = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
function digitsOnly(value) { return String(value || '').replace(/\D/g, ''); }
function internationalPk(value) {
  const d = digitsOnly(value);
  if (d.startsWith('92')) return d;
  if (d.startsWith('0')) return `92${d.slice(1)}`;
  return d;
}
function contactHref(kind) {
  const number = CONTACT[kind];
  if (!digitsOnly(number)) return '';
  if (kind === 'whatsapp') return `https://wa.me/${internationalPk(number)}`;
  return `tel:+${internationalPk(number)}`;
}
document.querySelectorAll('[data-contact]').forEach((el) => {
  const href = contactHref(el.dataset.contact);
  if (href) { el.href = href; return; }
  if (isLocalPreview) {
    // Local preview only: keep the button visible so the layout can be reviewed, but make it inert.
    el.classList.add('contact-pending');
    el.title = 'Number not provided yet';
    el.addEventListener('click', (event) => event.preventDefault());
  } else {
    el.hidden = true; // Never show a button without a confirmed number on the live site.
  }
});
document.querySelectorAll('.contact-row [data-contact-label]').forEach((el) => {
  const number = CONTACT[el.dataset.contactLabel];
  if (digitsOnly(number)) el.textContent = number;
});

/* ---------- Motion: reveal on scroll, gentle 3D tilt, hero depth ---------- */
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const finePointer = window.matchMedia('(hover: hover) and (pointer: fine) and (min-width: 901px)');
const revealItems = document.querySelectorAll('.reveal');
if ('IntersectionObserver' in window && !reduceMotion.matches) {
  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => { if (entry.isIntersecting) { entry.target.classList.add('in'); io.unobserve(entry.target); } });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
  revealItems.forEach((el, i) => { el.style.transitionDelay = `${(i % 4) * 70}ms`; io.observe(el); });
} else {
  revealItems.forEach((el) => el.classList.add('in'));
}

function attachTilt(el, max) {
  let frame = 0;
  el.addEventListener('pointermove', (event) => {
    if (!finePointer.matches || reduceMotion.matches) return;
    const rect = el.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - 0.5;
    const y = (event.clientY - rect.top) / rect.height - 0.5;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      el.style.transitionDelay = '0ms';
      el.classList.add('is-tilting');
      el.style.setProperty('--ty', `${(x * max).toFixed(2)}deg`);
      el.style.setProperty('--tx', `${(-y * max).toFixed(2)}deg`);
    });
  });
  el.addEventListener('pointerleave', () => {
    cancelAnimationFrame(frame);
    el.classList.remove('is-tilting');
    el.style.removeProperty('--tx'); el.style.removeProperty('--ty');
  });
}
document.querySelectorAll('[data-tilt]').forEach((el) => attachTilt(el, el.classList.contains('doctor-card') ? 7 : 4));

const stage = document.querySelector('[data-stage]');
const hero = document.querySelector('.hero');
if (stage && hero) {
  let frame = 0;
  hero.addEventListener('pointermove', (event) => {
    if (!finePointer.matches || reduceMotion.matches) return;
    const rect = hero.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - 0.5;
    const y = (event.clientY - rect.top) / rect.height - 0.5;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      stage.style.setProperty('--ry', `${(-12 + x * 10).toFixed(2)}deg`);
      stage.style.setProperty('--rx', `${(6 - y * 8).toFixed(2)}deg`);
    });
  });
  hero.addEventListener('pointerleave', () => { stage.style.removeProperty('--rx'); stage.style.removeProperty('--ry'); });
}
if (!(window.CSS && CSS.supports && CSS.supports('transform-style', 'preserve-3d'))) document.documentElement.classList.add('no-3d');

/* ---------- Installable app (PWA) ---------- */
const INSTALL_DISMISS_KEY = 'arbi-install-dismissed-at';
const INSTALL_SNOOZE_MS = 3 * 24 * 60 * 60 * 1000; // show again after 3 days
const installBanner = document.querySelector('#install-banner');
const installSheet = document.querySelector('#ios-install');
let deferredInstallPrompt = null;

const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isMobile = () => window.matchMedia('(max-width: 900px), (pointer: coarse)').matches;
function readDismissedAt() { try { return Number(localStorage.getItem(INSTALL_DISMISS_KEY)) || 0; } catch { return 0; } }
function bannerSnoozed() { return Date.now() - readDismissedAt() < INSTALL_SNOOZE_MS; }

function refreshInstallUi() {
  const installed = isStandalone();
  document.querySelectorAll('[data-install-app]').forEach((el) => { el.hidden = installed; });
  if (installBanner) installBanner.hidden = installed || !isMobile() || bannerSnoozed();
}
function showInstallSteps() {
  if (!installSheet) return;
  installSheet.querySelector('[data-steps="ios"]').hidden = !isIos();
  installSheet.querySelector('[data-steps="other"]').hidden = isIos();
  installSheet.showModal();
}
async function startInstall() {
  if (deferredInstallPrompt) {
    const promptEvent = deferredInstallPrompt;
    deferredInstallPrompt = null; // the browser's prompt can only be used once
    promptEvent.prompt();
    const { outcome } = await promptEvent.userChoice;
    if (outcome === 'accepted' && installBanner) installBanner.hidden = true;
    return;
  }
  showInstallSteps();
}
window.addEventListener('beforeinstallprompt', (event) => { event.preventDefault(); deferredInstallPrompt = event; refreshInstallUi(); });
window.addEventListener('appinstalled', () => { deferredInstallPrompt = null; if (installBanner) installBanner.hidden = true; });
document.querySelectorAll('[data-install-app]').forEach((el) => el.addEventListener('click', (event) => {
  event.preventDefault(); closeMenu(); startInstall();
}));
installBanner?.querySelector('.install-close').addEventListener('click', () => {
  try { localStorage.setItem(INSTALL_DISMISS_KEY, String(Date.now())); } catch { /* storage blocked: hidden for this visit only */ }
  installBanner.hidden = true;
});
installSheet?.addEventListener('click', (event) => {
  if (event.target === installSheet || event.target.closest('[data-close-dialog]')) installSheet.close();
});
window.matchMedia('(display-mode: standalone)').addEventListener?.('change', refreshInstallUi);
refreshInstallUi(); // shown straight away (in the page flow) so nothing jumps under the visitor's finger later

// Service worker: caches only the site's own files. It never stores form data or booking submissions.
if ('serviceWorker' in navigator && (location.protocol === 'https:' || isLocalPreview)) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((registration) => {
      registration.update();
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') registration.update(); });
    }).catch(() => { /* the website still works without the app features */ });
  });
  // When a new version takes over, reload once so installed users see it — never in the middle of a booking.
  const hadController = Boolean(navigator.serviceWorker.controller);
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloading || dialog.open) return;
    reloading = true; location.reload();
  });
}
