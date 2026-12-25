'use strict';

/* ---------- Stan ---------- */
const KEY = 'tasktide-demo-v1';
const OLA_FREE = 2;      // wolne godziny Oli: piątek 13:00–15:00
const MAREK_SLOT = 4;    // o tyle godzin Ola prosi najwyżej: czwartek 9:00–13:00
const MAREK_REAL = 3;    // tyle zostaje Markowi, gdy Ewa zapisuje plan

const fresh = () => ({
  who: 'ola', clock: '10:20', selected: 'dostawa',
  sent: false,            // odpowiedź do dostawcy
  h1: 4, h2: 2,           // szacunki etapów
  reminder: null,
  request: 'none',        // none | sent | accepted | declined
  plan: 'none',           // none | conflict | recalc | approved
  variant: 'ewa',         // ewa | later: kto kończy zestawienie po zmianie dostępności
  drafts: {},             // ręcznie poprawione szkice, klucz "sprawa-język"
});

let S = fresh();
try { S = { ...S, ...JSON.parse(localStorage.getItem(KEY)) }; } catch { /* zaczynamy od nowa */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* tryb prywatny */ } };

// Stan samego widoku, nie zapisujemy go
let ui = { lang: 'en', editMail: false, editTime: false, pickTime: false };

/* ---------- Pomocnicze ---------- */
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const godz = (n) => (n === 1 ? '1 godzina' : n % 10 >= 2 && n % 10 <= 4 && (n < 12 || n > 14) ? `${n} godziny` : `${n} godzin`);
const brak = (n) => (n === 1 ? '1 godziny' : `${n} godzin`);
const EN = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen'];

const total = () => S.h1 + S.h2;
const missing = () => Math.max(0, total() - OLA_FREE);
const splitWorks = () => S.h1 <= MAREK_SLOT && S.h2 <= OLA_FREE;
const gap = () => Math.max(0, S.h1 - MAREK_REAL);
const locked = () => S.plan === 'approved';
const late = () => S.clock !== '10:20';
const waiting = () => S.request === 'none' || S.request === 'sent';
const marekTime = () => `Czwartek, 9:00–${9 + S.h1}:00`;
const olaTime = () => `Piątek, 13:00–${13 + S.h2}:00`;

const PATHS = {
  waves: '<path d="M2 6q3.3-3 6.7 0t6.6 0 6.7 0M2 12q3.3-3 6.7 0t6.6 0 6.7 0M2 18q3.3-3 6.7 0t6.6 0 6.7 0"/>',
  grid: '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
  folder: '<path d="M7 5a2 2 0 0 1 2-2h3l2 2h5a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2z"/><path d="M3 8v10a2 2 0 0 0 2 2h12"/>',
  calendar: '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M8 2v4M16 2v4M3 10h18M8 14h.01M12 14h.01M16 14h.01M8 17h.01M12 17h.01M16 17h.01"/>',
  people: '<circle cx="9" cy="7" r="4"/><path d="M2 21v-2a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v2M16 3.2a4 4 0 0 1 0 7.6M22 21v-2a4 4 0 0 0-3-3.9"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5h4"/>',
  mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m2.5 7 8.4 5.6a2 2 0 0 0 2.2 0L21.500 7"/>',
  list: '<path d="m3 6 1.500 1.500L7.500 4.500M3 13l1.500 1.500 3-3M3 20l1.500 1.500 3-3M12 6h9M12 13h9M12 20h9"/>',
  chevron: '<path d="m9 6 6 6-6 6"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  pen: '<path d="M4 20l1-4L16.500 4.500a2.100 2.100 0 0 1 3 3L8 19zM14 21h7"/>',
  alert: '<circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 16.500h.01"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
};
const icon = (n, size = 24) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PATHS[n]}</svg>`;
const btn = (act, label, cls = '', extra = '') => `<button type="button" class="btn ${cls}" data-act="${act}" ${extra}>${label}</button>`;
const link = (href, label, cls = 'btn') => `<a class="${cls}" href="#/${href}">${label}</a>`;
const brand = () => `<div class="brand">${icon('waves', 34)}<span>TaskTide</span></div>`;
const h1 = (t) => `<h1 tabindex="-1">${t}</h1>`;

/* ---------- Sprawy ---------- */
const CASES = {
  oferty: {
    title: 'Porównanie trzech ofert', icon: 'clock', due: 'Termin w piątek o 15:00', to: 'Do Ewy',
    status: () => (locked() ? ['Plan pracy zatwierdzony'] : missing() ? [`Do piątku brakuje ${brak(missing())}`, 'warn'] : ['Zdążysz przed terminem']),
  },
  dostawa: {
    title: 'Potwierdzenie dostawy', icon: 'mail', due: 'Odpowiedź dziś do 12:00', to: 'Do dostawcy',
    status: () => (S.sent ? ['Odpowiedź wysłana'] : late() ? ['Termin minął o 12:00', 'warn'] : ['Odpowiedź do 12:00']),
  },
  raport: {
    title: 'Raport cen', icon: 'list', due: 'Termin w piątek o 12:00', to: 'Do Ewy',
    status: () => ['Termin w piątek o 12:00'],
  },
};
const statusHtml = (id) => { const [t, c = ''] = CASES[id].status(); return `<small class="${c}">${t}</small>`; };

function autoDraft(id, lang) {
  const pl = lang === 'pl';
  if (id === 'dostawa') return pl
    ? 'Dzień dobry, potwierdzam, że magazyn przyjmie dostawę w czwartek. Pozdrawiam, Ola'
    : 'Hello, I confirm that our warehouse will accept the delivery on Thursday. Best regards, Ola';
  if (id === 'raport') return pl
    ? 'Ewo, raport cen prześlę w piątek do 12:00. Czy ma obejmować też nowe oferty?'
    : 'Hi Ewa, I’ll send the pricing report by 12:00 on Friday. Should it also cover the new quotes?';
  if (locked()) return pl
    ? 'Ewo, dziękuję za zatwierdzenie planu. Rekomendację prześlę w piątek do 15:00.'
    : 'Hi Ewa, thank you for approving the plan. I’ll send my recommendation by 15:00 on Friday.';
  if (!missing()) return pl
    ? 'Ewo, zdążę porównać oferty przed terminem. Rekomendację prześlę w piątek do 15:00.'
    : 'Hi Ewa, I have enough time to compare the quotes. I’ll send my recommendation by 15:00 on Friday.';
  const start = pl
    ? `Ewo, do piątku mam 2 wolne godziny, a na oferty potrzebuję ${total()}. `
    : `Hi Ewa, I have two hours free before Friday’s deadline and need ${EN[total()]} to compare the quotes. `;
  if (S.request === 'accepted') return start + (pl
    ? 'Marek może przygotować zestawienie w czwartek. Czy zatwierdzisz taki podział pracy?'
    : 'Marek can prepare the summary on Thursday. Could you approve this plan?');
  if (S.request === 'declined') return start + (pl
    ? 'Marek nie może pomóc. Czy mam zacząć od ofert, czy od raportu cen?'
    : 'Marek can’t help. Should I prioritise the quotes or the pricing report?');
  return start + (pl
    ? 'Czekam na odpowiedź Marka. Jeśli nie może pomóc, czy mam zacząć od ofert, czy od raportu cen?'
    : 'I’m waiting to hear from Marek. If he can’t help, should I prioritise the quotes or the pricing report?');
}
const draft = (id, lang) => S.drafts[`${id}-${lang}`] ?? autoDraft(id, lang);

/* ---------- Ekrany Oli ---------- */
function todayPanel() {
  if (S.selected === 'dostawa') return `
    <h2 class="row">${icon('mail', 28)}Co przeoczyłam?</h2>
    <p class="eyebrow gap">Dostawca, dziś o 9:12</p>
    <blockquote>„Czy możecie potwierdzić do 12:00, że magazyn przyjmie dostawę w czwartek?”</blockquote>
    <hr>
    ${S.sent ? `<p class="row ok">${icon('check')}Odpowiedź wysłana. Sprawa załatwiona.</p>` : '<p class="muted">W tym wątku nie widzę Twojej odpowiedzi.</p>'}
    <div class="gap">${btn('open-mail', 'Otwórz wiadomość')}</div>`;
  if (S.selected === 'raport') return `
    <h2 class="row">${icon('list', 28)}Raport cen</h2>
    <p>Masz na niego zarezerwowany czas w czwartek od 10:00 do 12:00.</p>
    <p class="muted">Termin w piątek o 12:00.</p>
    <div class="gap">${link('sprawy/raport/dalej', 'Otwórz sprawę')}</div>`;
  const ok = locked() || !missing();
  return `
    <h2 class="row">${icon('clock', 28)}Porównanie trzech ofert</h2>
    <p>${locked() ? 'Ewa zatwierdziła podział pracy.' : ok ? 'Wystarczy Ci czasu przed terminem.' : `Do piątku brakuje Ci ${brak(missing())}.`}</p>
    <div class="gap actions">${ok ? link('sprawy/oferty/dalej', 'Otwórz sprawę') : link('podzial', 'Sprawdź, kto może pomóc') + link('sprawy/oferty/dalej', 'Otwórz sprawę', 'link')}</div>`;
}

function olaToday() {
  if (S.clock === '16:30') return olaSummary();
  const nudge = S.clock === '13:00' && waiting() && !locked() && missing() && (!S.reminder || S.reminder <= '13:00');
  return `
    <div class="head">${h1('Dzień dobry, Olu')}<p class="muted">Środa, ${S.clock}</p></div>
    ${nudge ? `<section class="panel mint stack" style="margin-bottom:32px">
      <h2>Czekasz na Marka</h2>
      <p>W wątku o ofertach nadal nie ma odpowiedzi na Twoją prośbę z 10:05.</p>
      <p><b>Możesz zapytać Ewę, które zadanie jest pilniejsze.</b></p>
      <div class="actions">${link('sprawy/oferty/odpisac', 'Przygotuj szkic')}${btn('snooze', 'Przypomnij później', 'ghost')}</div>
    </section>` : ''}
    <div class="split">
      <section><p class="eyebrow">Twoje sprawy</p>
        <ul class="cases">${Object.entries(CASES).map(([id, c]) => `<li><button type="button" class="case" data-act="select" data-v="${id}" aria-pressed="${S.selected === id}">
          ${icon(c.icon, 28)}<span><b>${c.title}</b>${statusHtml(id)}</span>${icon('chevron', 20)}</button></li>`).join('')}</ul>
      </section>
      <section class="panel stack" id="today-panel">${todayPanel()}</section>
    </div>`;
}

function olaSummary() {
  const todo = [];
  if (!S.sent) todo.push('Dostawca nadal czeka na odpowiedź. Termin minął o 12:00.');
  if (!locked() && missing()) todo.push(S.request === 'accepted' ? 'Ewa jeszcze nie zatwierdziła podziału pracy.' : S.request === 'declined' ? 'Marek odmówił. Zapytaj Ewę, które zadanie jest pilniejsze.' : 'Marek jeszcze nie odpowiedział w sprawie ofert.');
  const when = S.plan === 'approved' && gap() && S.variant === 'later' ? '15:00' : '13:00';
  return `
    <div class="head"><p class="eyebrow">Środa, 16:30</p>${h1('Podsumowanie dnia')}</div>
    <div class="summary stack">
      ${S.sent ? '<section><h2>Gotowe</h2><p>Magazyn potwierdził przyjęcie dostawy.</p></section>' : ''}
      ${locked() ? '<section class="gap"><h2>Ustalono</h2><p>Ewa zatwierdziła podział pracy z Markiem.</p></section>' : ''}
      ${todo.length ? `<section class="gap"><h2 class="warn">Do załatwienia</h2>${todo.map((t) => `<p>${t}</p>`).join('')}</section>` : ''}
      ${locked() ? `<section class="gap"><h2>Jutro o ${when}</h2><p>Sprawdź zestawienie cen i terminów dostaw.</p></section>` : ''}
      <div class="gap actions">${link('plan', 'Otwórz plan na jutro')}${todo.length ? link('sprawy', 'Zobacz sprawy', 'link') : ''}</div>
    </div>`;
}

const olaCases = () => `
  <div class="head">${h1('Sprawy')}<p class="muted">Każda sprawa ma te same trzy zakładki.</p></div>
  <ul class="cases">${Object.entries(CASES).map(([id, c]) => `<li><a class="case" href="#/sprawy/${id}/dalej">${icon(c.icon, 28)}<span><b>${c.title}</b>${statusHtml(id)}</span>${icon('chevron', 20)}</a></li>`).join('')}</ul>`;

const log = (items) => `<section><p class="eyebrow">Ostatnie ustalenia</p><ol class="log">${items.map(([t, x]) => `<li><time>${t}</time><span>${x}</span></li>`).join('')}</ol></section>`;

function tabNext(id) {
  if (id === 'dostawa') return `<div class="split">${log([['09:12', 'Dostawca pyta, czy magazyn przyjmie dostawę w czwartek.'], ...(S.sent ? [['Dziś', 'Potwierdzasz przyjęcie dostawy.']] : [])])}
    <section class="panel mint stack"><h2 class="row">${icon(S.sent ? 'check' : 'clock')}${S.sent ? 'Sprawa załatwiona' : 'Dostawca czeka na Ciebie'}</h2>
    <p>${S.sent ? 'Nie musisz robić nic więcej.' : 'W tym wątku nie widzę Twojej odpowiedzi.'}</p>
    <div class="gap">${S.sent ? btn('open-mail', 'Otwórz wiadomość', 'ghost') : link('sprawy/dostawa/odpisac', 'Przygotuj odpowiedź')}</div></section></div>`;
  if (id === 'raport') return `<div class="split">${log([['08:40', 'Ewa prosi o raport cen na piątek.'], ['08:55', 'Rezerwujesz czas w czwartek od 10:00 do 12:00.']])}
    <section class="panel mint stack"><h2 class="row">${icon('calendar')}Czas jest zarezerwowany</h2><p>Zaczynasz w czwartek o 10:00.</p><div class="gap">${link('plan', 'Otwórz mój plan')}</div></section></div>`;

  const items = [['09:10', 'Ewa prosi o porównanie ofert.'], ['09:45', 'Masz już trzy oferty.'], ['10:05', 'Prosisz Marka o zestawienie cen i terminów dostaw.']];
  if (S.request === 'accepted') items.push(['Dziś', 'Marek przyjmuje prośbę.']);
  if (S.request === 'declined') items.push(['Dziś', 'Marek odmawia.']);
  if (locked()) items.push(['Dziś', 'Ewa zatwierdza podział pracy.']);
  let panel;
  if (locked()) panel = `<h2 class="row">${icon('check')}Plan jest zatwierdzony</h2><p>Oferty oceniasz w piątek od 13:00.</p><div class="gap">${link('plan', 'Otwórz mój plan')}</div>`;
  else if (S.request === 'accepted') panel = `<h2 class="row">${icon('clock')}Kto nie odpowiedział?</h2><p>Marek przyjął prośbę. Ewa musi jeszcze zatwierdzić podział pracy.</p><div class="gap">${link('podzial', 'Zobacz podział pracy')}</div>`;
  else if (S.request === 'declined') panel = `<h2 class="row">${icon('alert')}Marek nie może pomóc</h2><p>Zapytaj Ewę, które zadanie jest pilniejsze.</p><div class="gap">${link('sprawy/oferty/odpisac', 'Przygotuj szkic')}</div>`;
  else {
    const slots = ['11:00', '12:00', '13:00', '14:00', '15:00'].filter((t) => t > S.clock);
    let controls;
    if (!slots.length) controls = '<p class="muted">Na dziś nie ma już godzin przypomnień.</p>';
    else if (ui.pickTime) controls = `<div class="actions"><label for="rem">Godzina przypomnienia</label><select id="rem" name="rem" data-act="reminder">${!slots.includes(S.reminder) ? '<option value="">Wybierz</option>' : ''}${slots.map((t) => `<option ${S.reminder === t ? 'selected' : ''}>${t}</option>`).join('')}</select></div>`;
    else if (S.reminder && S.reminder > S.clock) controls = `<p class="row ok">${icon('check')}Przypomnę o ${S.reminder}.</p><div class="actions">${btn('pick-time', 'Zmień godzinę', 'ghost')}<button type="button" class="link" data-act="no-reminder">Usuń przypomnienie</button></div>`;
    else { const t = slots.includes('13:00') ? '13:00' : slots[0]; controls = `<div class="actions gap">${btn('remind', `Przypomnij o ${t}`, '', `data-v="${t}"`)}<button type="button" class="link" data-act="pick-time">Zmień godzinę</button></div>`; }
    panel = `<h2 class="row">${icon('clock')}Kto nie odpowiedział?</h2><p>Marek jeszcze nie potwierdził, czy przygotuje zestawienie do czwartku.</p>${controls}<p class="muted">Jeśli Marek odpisze, przypomnienie zniknie.</p>`;
  }
  return `<div class="split">${log(items)}<section class="panel mint stack">${panel}</section></div>`;
}

function tabTime(id) {
  if (id !== 'oferty') {
    const d = id === 'dostawa';
    const past = d && !S.sent && late();
    return `<div class="split wide-left"><section><p class="eyebrow">Etapy pracy</p><ul class="lines">
      <li><b>${d ? '1. Odpowiedź do dostawcy' : '1. Przygotowanie raportu'}</b><b>${d ? '10 min' : '2 godz.'}</b></li></ul>
      <p class="row muted">${icon('clock')}${d ? 'Odpowiedź jest potrzebna dziś do 12:00.' : 'Masz zarezerwowany czwartek od 10:00 do 12:00.'}</p></section>
      <section class="panel dark stack"><p class="eyebrow">${d && S.sent ? 'Gotowe' : past ? 'Po terminie' : 'Zdążysz'}</p><p class="big">${d ? (S.sent ? 'Wysłane' : past ? 'Od 12:00' : 'Do 12:00') : 'W czwartek'}</p>
      <p>${d ? (S.sent ? 'Dostawca ma Twoją odpowiedź.' : past ? 'Odpisz jak najszybciej, dostawca nadal czeka.' : 'Wystarczy krótka odpowiedź.') : 'Raport skończysz dzień przed terminem.'}</p></section></div>`;
  }
  const est = (k, label) => `<li><b class="grow">${label}</b>${ui.editTime
    ? `<div class="step" role="group" aria-label="${label}"><button type="button" data-act="hours" data-v="${k}:-1" aria-label="Mniej czasu: ${label}" ${S[k] <= 1 ? 'disabled' : ''}>−</button><output>${S[k]} godz.</output><button type="button" data-act="hours" data-v="${k}:1" aria-label="Więcej czasu: ${label}" ${S[k] >= 8 ? 'disabled' : ''}>+</button></div>`
    : `<b>${S[k]} godz.</b>`}</li>`;
  let panel;
  if (locked()) panel = `<p class="eyebrow">Zdążysz</p><p class="big">Plan gotowy</p><p>Marek przygotuje zestawienie, a Ty ocenisz oferty w piątek.</p>${link('plan', 'Otwórz mój plan', 'btn gold')}`;
  else if (!missing()) panel = '<p class="eyebrow">Zdążysz</p><p class="big">Masz dość czasu</p><p>Wszystkie etapy zmieszczą się w piątek przed terminem.</p>';
  else panel = `<p class="eyebrow">Brakuje Ci</p><p class="big">${brak(missing())}</p><p>${S.h2 > OLA_FREE ? 'Sama ocena ofert nie zmieści się w piątek. Zapytaj Ewę, co jest pilniejsze.' : 'Możesz ocenić oferty, jeśli ktoś wcześniej je zestawi.'}</p>
    <div class="gap">${S.h2 > OLA_FREE ? link('sprawy/oferty/odpisac', 'Przygotuj szkic do Ewy', 'btn gold') : link('podzial', 'Sprawdź podział pracy', 'btn gold')}</div>`;
  return `<div class="split wide-left"><section>
    <div class="bar"><p class="eyebrow">Etapy pracy</p>${locked() ? `<span class="row muted">${icon('lock', 20)}Plan zatwierdzony</span>` : `<button type="button" class="link" data-act="edit-time">${icon(ui.editTime ? 'check' : 'pen', 20)}${ui.editTime ? 'Gotowe' : 'Popraw czas'}</button>`}</div>
    <ul class="lines">${est('h1', '1. Zestawienie cen i dostaw')}${est('h2', '2. Ocena ofert i rekomendacja')}<li><span class="muted">Łączny czas pracy</span><b>${total()} godz.</b></li></ul>
    <p class="row muted">${icon('clock')}Masz czas w piątek od 13:00 do 15:00.</p></section>
    <section class="panel dark stack">${panel}</section></div>`;
}

function tabReply(id) {
  const L = ui.lang, other = L === 'en' ? 'pl' : 'en';
  const edited = `${id}-${L}` in S.drafts || `${id}-${other}` in S.drafts;
  return `<div class="split wide-left"><section class="mail">
      <div class="bar"><h2 class="row">${icon('mail')}${CASES[id].to}</h2><div class="lang" role="group" aria-label="Język szkicu">${['pl', 'en'].map((l) => `<button type="button" data-act="lang" data-v="${l}" aria-pressed="${L === l}" aria-label="${l === 'pl' ? 'Polski' : 'Angielski'}">${l.toUpperCase()}</button>`).join('')}</div></div>
      ${ui.editMail ? `<label for="mail" class="muted">Treść szkicu</label><textarea id="mail" name="mail" lang="${L}" data-draft="${id}-${L}">${esc(draft(id, L))}</textarea>` : `<p class="body" lang="${L}">${esc(draft(id, L))}</p>`}
      <div class="actions"><button type="button" class="link" data-act="edit-mail">${icon(ui.editMail ? 'check' : 'pen', 20)}${ui.editMail ? 'Zakończ edycję' : 'Edytuj szkic'}</button>
      ${edited ? `<button type="button" class="link" data-act="restore-draft" data-v="${id}">Przywróć propozycję</button>` : ''}</div>
    </section>
    <section class="stack"><p class="eyebrow">Podgląd po ${other === 'pl' ? 'polsku' : 'angielsku'}</p>
      <p class="preview" lang="${other}">${esc(draft(id, other))}</p>
      ${edited ? '<p class="muted">W demie druga wersja językowa nie zmienia się po edycji.</p>' : ''}
      <div class="gap actions">${btn('copy', `Kopiuj wersję ${L.toUpperCase()}`, '', `data-v="${id}"`)}
      ${id === 'dostawa' && !S.sent ? btn('mark-sent', 'Mail wysłany z poczty', 'ghost') : ''}</div>
      <p class="muted">TaskTide nie wysyła maili. Wklej szkic w swojej poczcie.</p></section></div>`;
}

function olaCase(id, tab) {
  const c = CASES[id];
  const tabs = { dalej: 'Co dalej?', czas: 'Czy zdążę?', odpisac: 'Co odpisać?' };
  return `<div class="crumbs"><span><a href="#/sprawy">Sprawy</a> &nbsp;/&nbsp; Zakupy</span><b>${c.due}</b></div>
    ${h1(c.title)}
    <nav class="tabs" aria-label="Zakładki sprawy">${Object.entries(tabs).map(([k, t]) => `<a href="#/sprawy/${id}/${k}" ${k === tab ? 'aria-current="page"' : ''}>${t}</a>`).join('')}</nav>
    ${{ dalej: tabNext, czas: tabTime, odpisac: tabReply }[tab](id)}`;
}

/* Podział pracy: wspólny dla Oli i Ewy */
function planRows() {
  const rows = [];
  const settled = S.plan === 'approved' || S.plan === 'recalc';
  if (settled && gap()) {
    rows.push(['MW', 'Marek', 'Zestawienie cen i dostaw', `Czwartek, 9:00–12:00${S.variant === 'later' ? ` i 14:00–${14 + gap()}:00` : ''}`]);
    if (S.variant === 'ewa') rows.push(['EW', 'Ewa', 'Dokończenie zestawienia', `Czwartek, 12:00–${12 + gap()}:00`]);
  } else rows.push(['MW', 'Marek', 'Zestawienie cen i dostaw', marekTime()]);
  rows.push(['OK', 'Ola', 'Ocena ofert i rekomendacja', olaTime()]);
  return rows;
}
const planList = () => `<ul class="lines people">${planRows().map(([a, n, t, w]) => `<li><span class="avatar ${a === 'OK' ? 'green' : ''}" aria-hidden="true">${a}</span><span class="grow"><b>${n}</b><br><span class="muted">${t}</span></span><span>${w}</span></li>`).join('')}</ul>`;

function olaSplit() {
  const head = `<div class="crumbs"><span><a href="#/sprawy/oferty/czas">Porównanie trzech ofert</a> &nbsp;/&nbsp; Podział pracy</span></div>`;
  if (!missing() && !locked()) return `${head}${h1('Nie potrzebujesz pomocy')}<p class="head">Wszystkie etapy zmieszczą się w Twoim czasie.</p>${link('sprawy/oferty/czas', 'Wróć do sprawy')}`;
  if (!splitWorks()) return `${head}${h1('Pomoc Marka nie wystarczy')}<div class="stack"><p>${S.h2 > OLA_FREE ? `Na ocenę ofert potrzebujesz ${S.h2} godz., a masz 2.` : `Zestawienie zajmie ${S.h1} godz., a prośba do Marka może objąć najwyżej 4.`}</p><p>Popraw szacunki albo zapytaj Ewę, które zadanie jest pilniejsze.</p>
    <div class="actions">${link('sprawy/oferty/odpisac', 'Przygotuj szkic do Ewy')}${link('sprawy/oferty/czas', 'Popraw czas', 'btn ghost')}</div></div>`;
  const state = {
    none: `${btn('send-request', 'Wyślij prośbę do Marka')}<p class="muted">Marek zobaczy tylko to zadanie i jego godziny.</p>`,
    sent: `<p class="row">${icon('clock')}Prośba wysłana. Czekasz na odpowiedź Marka.</p><button type="button" class="link" data-act="cancel-request">Wycofaj prośbę</button>`,
    declined: `<p class="row warn">${icon('alert')}Marek odmówił.</p>${link('sprawy/oferty/odpisac', 'Zapytaj Ewę o priorytet')}${btn('send-request', 'Poproś ponownie', 'ghost')}`,
    accepted: `<p class="row ok">${icon('check')}Marek przyjął zadanie. Plan czeka na zatwierdzenie przez Ewę.</p>`,
  }[S.request];
  return `${head}<div class="head">${h1('Kto może przejąć część pracy?')}<p class="muted">Marek przygotuje zestawienie, a Ty ocenisz oferty.</p></div>
    ${planList()}<div class="actions" style="margin-top:20px">${locked() ? `<p class="row ok">${icon('check')}Ewa zatwierdziła plan.</p>${link('plan', 'Otwórz mój plan')}` : state}</div>`;
}

const day = (name, items) => `<section class="day"><p class="eyebrow">${name}</p><ul class="lines">${items.map(([t, x, note = '']) => `<li><span class="grow"><b>${x}</b>${note ? `<br><span class="muted">${note}</span>` : ''}</span><span>${t}</span></li>`).join('')}</ul></section>`;

function olaPlan() {
  const today = [['do 12:00', 'Potwierdzenie dostawy', S.sent ? 'Odpowiedź wysłana' : 'Czeka na odpowiedź']];
  if (S.reminder && waiting() && !locked()) today.push([S.reminder, 'Przypomnienie: odpowiedź Marka']);
  const thu = [['10:00–12:00', 'Raport cen']];
  if (locked()) thu.push([gap() && S.variant === 'later' ? '15:00' : '13:00', 'Sprawdź zestawienie cen i terminów dostaw']);
  return `<div class="head">${h1('Mój plan')}<p class="muted">${locked() ? 'Podział pracy zatwierdzony przez Ewę.' : 'Porównanie ofert czeka na ustalenia.'}</p></div>
    ${day('Środa', today)}${day('Czwartek', thu)}
    ${day('Piątek', [['12:00', 'Termin: raport cen'], locked() ? [`13:00–${13 + S.h2}:00`, 'Ocena ofert i rekomendacja'] : ['13:00–15:00', 'Wolny czas', 'Za mało na całe porównanie ofert'].slice(0, missing() ? 3 : 2), ['15:00', 'Termin: porównanie trzech ofert']])}`;
}

const olaTeam = () => `<p class="eyebrow">Zespół zakupów</p><div class="head">${h1(locked() ? 'Zatwierdzony plan' : 'Nie ma jeszcze zatwierdzonego planu')}
  <p class="muted">${locked() ? 'Taki podział pracy widzi cały zespół.' : 'Pojawi się tutaj, gdy Ewa zatwierdzi podział pracy.'}</p></div>
  ${locked() ? planList() : missing() ? link('podzial', 'Zobacz propozycję podziału') : ''}
  <p class="row muted" style="margin-top:28px">${icon('lock', 20)}Powody zajętości i prywatne kalendarze pozostają poza aplikacją.</p>`;

/* ---------- Ekrany Ewy ---------- */
const ewaToday = () => `<div class="head">${h1('Dzień dobry, Ewo')}<p class="muted">Środa, ${S.clock}</p></div>
  <section class="panel ${S.request === 'accepted' && !locked() ? 'mint' : ''} stack"><h2>${locked() ? 'Plan zatwierdzony' : S.request === 'accepted' ? 'Plan do zatwierdzenia' : 'Nic nie czeka na Twoją decyzję'}</h2>
  <p>${locked() ? 'Zespół widzi już podział pracy przy ofertach.' : S.request === 'accepted' ? 'Marek i Ola chcą podzielić się porównaniem trzech ofert.' : S.request === 'sent' ? 'Ola czeka na odpowiedź Marka w sprawie ofert.' : S.request === 'declined' ? 'Marek nie może pomóc przy ofertach. Ola może zapytać Cię o priorytet.' : 'Plan pojawi się, gdy Marek przyjmie prośbę Oli.'}</p>
  ${S.request === 'accepted' ? `<div class="gap">${link('zespol', locked() ? 'Zobacz plan' : 'Sprawdź plan')}</div>` : ''}</section>`;

const ewaCases = () => `<div class="head">${h1('Sprawy zespołu')}<p class="muted">Widzisz terminy. Treść wątków Oli pozostaje u Oli.</p></div>
  ${day('Prowadzi Ola', [['Piątek, 12:00', 'Raport cen'], ['Piątek, 15:00', 'Porównanie trzech ofert', locked() ? 'Plan zatwierdzony' : S.request === 'accepted' ? 'Plan czeka na Ciebie' : 'Plan w przygotowaniu']])}`;

const ewaPlan = () => `<div class="head">${h1('Mój plan')}</div>${locked() && gap() && S.variant === 'ewa'
  ? day('Czwartek', [[`12:00–${12 + gap()}:00`, 'Dokończenie zestawienia cen i dostaw']]) : '<p class="muted">Nie masz zadań w zatwierdzonym planie.</p>'}`;

function ewaTeam() {
  const eyebrow = '<p class="eyebrow">Zespół zakupów</p>';
  if (S.request !== 'accepted') return `${eyebrow}<div class="head">${h1('Nie ma planu do zatwierdzenia')}<p class="muted">${S.request === 'declined' ? 'Marek odmówił. Ola musi zaproponować inny podział.' : 'Plan pojawi się, gdy Marek przyjmie prośbę Oli.'}</p></div>`;
  if (S.plan === 'conflict' || S.plan === 'recalc') {
    const recalc = S.plan === 'recalc';
    return `${eyebrow}${h1('Dostępność Marka w czwartek')}
      <ol class="hours">${[9, 10, 11, 12].map((h, i) => `<li class="${i < MAREK_REAL ? '' : 'no'}"><span>${h}:00</span><b>${i < MAREK_REAL ? 'Dostępny' : 'Brak czasu'}</b></li>`).join('')}</ol>
      ${recalc ? `<fieldset class="options"><legend>Wybierz inny podział pracy</legend>
        <label><input type="radio" name="variant" value="ewa" data-act="variant" ${S.variant === 'ewa' ? 'checked' : ''}><span><b>Ewa dokończy zestawienie</b><span class="muted">Czwartek, 12:00–${12 + gap()}:00. Zestawienie będzie gotowe o ${12 + gap()}:00.</span></span></label>
        <label><input type="radio" name="variant" value="later" data-act="variant" ${S.variant === 'later' ? 'checked' : ''}><span><b>Marek dokończy po południu</b><span class="muted">Czwartek, 14:00–${14 + gap()}:00. Zestawienie będzie gotowe o ${14 + gap()}:00.</span></span></label></fieldset>`
    : `<section class="panel alert"><h2 class="row">${icon('alert', 28)}Brakuje ${brak(gap())} na zestawienie</h2><p style="margin-top:8px">Marek ma teraz ${MAREK_REAL} z ${S.h1} potrzebnych godzin. Wybierz inny podział pracy.</p></section>`}
      <div class="actions" style="margin-top:28px">${recalc ? '' : btn('recalc', 'Przelicz plan')}${btn('approve', 'Zatwierdź plan', '', recalc ? '' : 'disabled')}<span class="row muted">${icon('lock', 20)}${recalc ? 'Zmiana zacznie obowiązywać po zatwierdzeniu' : 'Plan bez zmian'}</span></div>`;
  }
  return `${eyebrow}<div class="head">${h1(locked() ? 'Plan zatwierdzony' : 'Plan do zatwierdzenia')}</div>${planList()}
    <p class="row ok" style="margin:20px 0">${icon('check')}${locked() ? 'Zespół widzi już ten plan.' : 'Marek przyjął zadanie i ma dostęp do ofert.'}</p>
    <div class="actions">${locked() ? '' : btn('approve', 'Zatwierdź plan')}<span class="muted">Raport cen nadal na piątek.</span></div>`;
}

/* ---------- Telefon Marka ---------- */
function marek() {
  const task = `<p class="row muted">${icon('calendar')}${marekTime()}</p><p class="row muted">${icon('clock')}${godz(S.h1)} pracy</p>`;
  if (S.request === 'none') return `${h1('Nie masz nowych próśb')}<p class="muted">Gdy ktoś poprosi Cię o pomoc, zobaczysz to tutaj.</p>`;
  if (S.request === 'declined') return `${h1('Prośba odrzucona')}<p class="muted">Ola zobaczy tylko odmowę, bez powodu.</p>${btn('unanswer', 'Zmień odpowiedź', 'ghost')}`;
  if (S.request === 'accepted') return `<p class="eyebrow">${locked() ? 'Plan zatwierdzony' : 'Prośba przyjęta'}</p>${h1('Zestawienie cen i terminów dostaw')}
    <p class="row muted">${icon('calendar')}${planRows()[0][3]}</p>
    <p class="row ok">${icon('check')}${locked() ? 'Ewa zatwierdziła plan.' : 'Ewa sprawdzi teraz podział pracy.'}</p>${locked() ? '' : btn('unanswer', 'Zmień odpowiedź', 'ghost')}`;
  return `<p class="eyebrow">Prośba od Oli</p>${h1('Zestawienie cen i terminów dostaw')}${task}<p class="muted">Ola oceni oferty w piątek.</p>
    <div class="gap stack">${btn('accept', 'Przyjmuję')}${btn('decline', 'Odmawiam', 'ghost')}</div>`;
}

/* ---------- Podpowiedzi dla testera ---------- */
function hint() {
  if (locked()) {
    if (S.clock !== '16:30') return ['Plan zatwierdzony. Zobacz, jak kończy się dzień Oli.', 'ola', 'dzisiaj', '16:30'];
    return ['To już cała historia. Klikaj dalej albo zacznij od nowa.'];
  }
  if (S.plan === 'conflict') return ['Marek ma mniej czasu, niż zakładał plan. Przelicz go.', 'ewa', 'zespol'];
  if (S.plan === 'recalc') return ['Wybierz nowy podział pracy i zatwierdź go.', 'ewa', 'zespol'];
  if (S.request === 'accepted') return ['Marek się zgodził. Teraz decyzja należy do Ewy.', 'ewa', 'zespol'];
  if (S.request === 'declined') return ['Marek odmówił. Zobacz, co Ola może napisać do Ewy.', 'ola', 'sprawy/oferty/odpisac'];
  if (S.request === 'sent') return ['Prośba czeka na telefonie Marka.', 'marek', 'dzisiaj'];
  if (!S.sent && !late()) return ['Ola przeoczyła pytanie dostawcy. Odpowiedz na nie.', 'ola', 'dzisiaj'];
  if (!missing()) return ['Ola zdąży sama. Zwiększ szacunki, żeby zobaczyć podział pracy.', 'ola', 'sprawy/oferty/czas'];
  return ['Oli brakuje czasu na oferty. Poproś Marka o pomoc.', 'ola', 'sprawy/oferty/czas'];
}

function demoBar() {
  const [text, who, to, clock] = hint();
  const here = !who || (S.who === who && (who === 'marek' || route().join('/') === to) && !clock);
  const seg = (label, act, opts, cur) => `<div class="seg" role="group" aria-label="${label}"><span aria-hidden="true">${label}</span>${opts.map(([v, t]) => `<button type="button" data-act="${act}" data-v="${v}" aria-pressed="${cur === v}">${t}</button>`).join('')}</div>`;
  return `<aside class="demo" aria-label="Sterowanie demem">
    <div class="hint"><p><b>Demo.</b> ${text}</p>${here ? '' : `<button type="button" data-act="goto" data-v="${who}|${to}|${clock || ''}">Pokaż</button>`}</div>
    ${seg('Widok', 'who', [['ola', 'Ola'], ['marek', 'Marek'], ['ewa', 'Ewa']], S.who)}
    ${seg('Godzina', 'clock', [['10:20', '10:20'], ['13:00', '13:00'], ['16:30', '16:30']], S.clock)}
    <button type="button" data-act="reset">Od nowa</button></aside>`;
}

/* ---------- Routing i render ---------- */
const route = () => {
  const r = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  return r.length ? r : ['dzisiaj'];
};

function screen() {
  const [a, id, tab] = route();
  if (S.who === 'marek') return marek();
  if (S.who === 'ewa') return ({ sprawy: ewaCases, plan: ewaPlan, zespol: ewaTeam }[a] || ewaToday)();
  if (a === 'sprawy' && Object.hasOwn(CASES, id || '')) return olaCase(id, ['dalej', 'czas', 'odpisac'].includes(tab) ? tab : 'dalej');
  return ({ sprawy: olaCases, plan: olaPlan, zespol: olaTeam, podzial: olaSplit }[a] || olaToday)();
}

function render(focusHeading = false) {
  const active = document.activeElement;
  const key = active?.dataset?.act && [active.dataset.act, active.dataset.v, active.value];
  $('#demo').innerHTML = demoBar();
  if (S.who === 'marek') {
    $('#app').innerHTML = `<div class="stage"><div class="phone"><header class="top">${brand()}<span class="avatar" role="img" aria-label="Marek W.">MW</span></header><main id="main" class="stack">${screen()}</main></div></div>`;
  } else {
    const ola = S.who === 'ola';
    const cur = route()[0] === 'podzial' ? 'sprawy' : route()[0];
    const nav = [['dzisiaj', 'Dzisiaj', 'grid'], ['sprawy', 'Sprawy', 'folder'], ['plan', 'Mój plan', 'calendar'], ['zespol', 'Zespół', 'people']];
    const av = ola ? 'OK' : 'EW';
    $('#app').innerHTML = `<div class="shell"><header class="top">${brand()}<span class="avatar" role="img" aria-label="${ola ? 'Ola K.' : 'Ewa W.'}">${av}</span></header>
      <div class="side">${brand()}<p class="eyebrow">Zakupy</p>
        <nav class="nav" aria-label="Główna nawigacja">${nav.map(([r, t, i]) => `<a href="#/${r}" ${r === cur ? 'aria-current="page"' : ''}>${icon(i)}${t}</a>`).join('')}</nav>
        <div class="who"><span class="avatar" aria-hidden="true">${av}</span><span><b>${ola ? 'Ola K.' : 'Ewa W.'}</b><small>${ola ? 'Specjalistka' : 'Menedżerka'}</small></span></div></div>
      <main id="main">${screen()}</main></div>`;
  }
  if (focusHeading) { window.scrollTo(0, 0); $('main h1')?.focus({ preventScroll: true }); return; }
  if (!key) return;
  // Po przerysowaniu wracamy do tego samego przycisku, a jeśli zniknął, do nagłówka
  const all = [...document.querySelectorAll('[data-act]')].filter((e) => !e.disabled && e.dataset.act === key[0]);
  const same = all.find((e) => e.dataset.v === key[1] && (e.type !== 'radio' || e.value === key[2]));
  (same || $('main h1'))?.focus({ preventScroll: true });
}

function go(to) {
  if (route().join('/') === to) render(true);
  else location.hash = `#/${to}`;
}
window.addEventListener('hashchange', () => { ui = { ...ui, editMail: false, editTime: false, pickTime: false }; render(true); });

let toastTimer;
function toast(text, undo) {
  clearTimeout(toastTimer);
  $('#toast').innerHTML = `<div><span>${text}</span>${undo ? '<button type="button">Cofnij</button>' : ''}</div>`;
  if (undo) $('#toast button').onclick = () => { $('#toast').innerHTML = ''; undo(); };
  toastTimer = setTimeout(() => { $('#toast').innerHTML = ''; }, undo ? 8000 : 4000);
}

function openMail() {
  const d = $('#dialog');
  d.innerHTML = `<div class="stack"><p class="eyebrow">Dostawca, dziś o 9:12</p><h2 id="dialog-title">Dostawa w czwartek</h2>
    <p>Dzień dobry,</p><p>Czy możecie potwierdzić do 12:00, że magazyn przyjmie dostawę w czwartek?</p><p>Pozdrawiam<br>Dział dostaw</p>
    <div class="actions gap">${S.sent ? '' : btn('reply', 'Przygotuj odpowiedź')}${btn('close', 'Zamknij', 'ghost')}</div></div>`;
  d.showModal();
}

async function copy(text) {
  try { await navigator.clipboard.writeText(text); toast('Skopiowano. Wklej szkic w swojej poczcie.'); }
  catch { toast('Nie udało się skopiować. Zaznacz tekst i skopiuj go ręcznie.'); }
}

/* ---------- Akcje ---------- */
const ACT = {
  who: (v) => { S.who = v; save(); go(v === 'ewa' && S.request === 'accepted' ? 'zespol' : 'dzisiaj'); },
  clock: (v) => { S.clock = v; ui.pickTime = false; save(); if (S.who === 'ola') go('dzisiaj'); else render(); },
  goto: (v) => { const [who, to, clock] = v.split('|'); S.who = who; if (clock) S.clock = clock; save(); go(to); },
  reset: () => { const old = S; S = fresh(); ui.lang = 'en'; save(); go('dzisiaj'); toast('Demo zaczyna się od nowa.', () => { S = old; save(); render(true); }); },
  select: (v) => { S.selected = v; save(); render(); if (innerWidth <= 1000) $('#today-panel').scrollIntoView({ block: 'nearest' }); },
  'open-mail': openMail,
  close: () => $('#dialog').close(),
  reply: () => { $('#dialog').close(); ui.lang = 'pl'; go('sprawy/dostawa/odpisac'); },
  'mark-sent': () => { S.sent = true; save(); go('sprawy/dostawa/dalej'); toast('Odpowiedź jest w wątku. Sprawa załatwiona.'); },
  remind: (v) => { S.reminder = v; save(); render(); toast(`Przypomnę o ${v}.`); },
  reminder: (_, el) => { if (!el.value) return; S.reminder = el.value; ui.pickTime = false; save(); render(); toast(`Przypomnę o ${S.reminder}.`); },
  'pick-time': () => { ui.pickTime = true; render(); $('#rem')?.focus(); },
  'no-reminder': () => { S.reminder = null; save(); render(); toast('Przypomnienie usunięte.'); },
  snooze: () => { S.reminder = '15:00'; save(); render(); toast('Przypomnę o 15:00.'); },
  'edit-time': () => { ui.editTime = !ui.editTime; render(); },
  hours: (v) => {
    const [k, d] = v.split(':'); S[k] = Math.min(8, Math.max(1, S[k] + Number(d)));
    if (S.request !== 'none') { S.request = 'none'; S.plan = 'none'; toast('Czas się zmienił. Wyślij Markowi prośbę ponownie.'); }
    save(); render();
  },
  lang: (v) => { ui.lang = v; render(); },
  'edit-mail': () => { ui.editMail = !ui.editMail; render(); if (ui.editMail) $('#mail').focus(); },
  'restore-draft': (id) => { delete S.drafts[`${id}-pl`]; delete S.drafts[`${id}-en`]; ui.editMail = false; save(); render(); },
  copy: (id) => copy(draft(id, ui.lang)),
  'send-request': () => { S.request = 'sent'; S.plan = 'none'; save(); render(); toast('Prośba wysłana do Marka.'); },
  'cancel-request': () => { S.request = 'none'; save(); render(); toast('Prośba wycofana.'); },
  accept: () => { S.request = 'accepted'; S.plan = 'none'; S.reminder = null; save(); render(); },
  decline: () => { S.request = 'declined'; S.reminder = null; save(); render(); },
  unanswer: () => { S.request = 'sent'; S.plan = 'none'; save(); render(); },
  approve: () => {
    // Dostępność sprawdzamy dopiero przy zapisie, jak w projekcie
    if (S.plan === 'none' && gap()) { S.plan = 'conflict'; save(); render(true); return; }
    S.plan = 'approved'; save(); render(true); toast('Plan zatwierdzony. Zespół już go widzi.');
  },
  recalc: () => { S.plan = 'recalc'; save(); render(); document.querySelector('[name=variant]:checked').focus(); },
  variant: (_, el) => { S.variant = el.value; save(); render(); },
  skip: () => $('main h1')?.focus(),
};

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el || el.matches('select, input')) return;
  if (el.tagName === 'A') e.preventDefault();
  // Stary komunikat nie dotyczy już nowej akcji; ten z „Cofnij” zostaje do końca
  if (!$('#toast button')) $('#toast').innerHTML = '';
  ACT[el.dataset.act](el.dataset.v, el);
});
document.addEventListener('change', (e) => { if (e.target.matches('select[data-act], input[data-act]')) ACT[e.target.dataset.act](null, e.target); });
document.addEventListener('input', (e) => { if (e.target.dataset.draft) { S.drafts[e.target.dataset.draft] = e.target.value; save(); } });

render();
