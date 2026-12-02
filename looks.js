'use strict';
// Looks: the themes a game offers (table colour, card backs, gem style, lighting...). Shared by every game.
//
//   Looks.setup({ key: 'cards-look', options: [{ id: 'table', name: { en, 'zh-Hant' }, choices: [
//     { id: 'green', name: { en, 'zh-Hant' }, swatch: 'css background for the button' }, ...] }, ...],
//     onChange(id, value) { ... } })
//
// The first choice of each option is the default. The page gets <html data-table="green" ...>, so its CSS
// can follow the choice; scripts that draw (canvas, three.js) read Looks.get('table') and redraw in
// onChange. Looks.panel() is the picker's HTML (rows of big swatch buttons) for the game to put in its
// own modal; a tap on a swatch applies and saves it straight away. Choices are saved under `key` (which
// starts with the game's name), so each game, or family of games, keeps its own look.
(function () {
  let cfg = null, chosen = {}, saved = {};
  const lang = () => (document.documentElement.lang === 'zh-Hant' ? 'zh-Hant' : 'en');
  const name = n => (n && (n[lang()] || n.en)) || '';

  function setup(c) {
    cfg = c;
    try { saved = JSON.parse(localStorage.getItem(c.key)) || {}; } catch {}
    for (const o of c.options) {
      const ok = o.choices.some(ch => ch.id === saved[o.id]);
      chosen[o.id] = ok ? saved[o.id] : o.choices[0].id;
      document.documentElement.dataset[o.id] = chosen[o.id];
    }
  }
  const get = id => chosen[id];
  function set(id, value) {
    if (!cfg || chosen[id] === value) return;
    chosen[id] = value;
    document.documentElement.dataset[id] = value;
    // Keep choices this page doesn't offer: pages of one family can offer different options under one key.
    saved = { ...saved, ...chosen };
    try { localStorage.setItem(cfg.key, JSON.stringify(saved)); } catch {}
    for (const b of document.querySelectorAll(`[data-look-opt="${id}"]`)) b.classList.toggle('on', b.dataset.lookVal === value);
    if (cfg.onChange) cfg.onChange(id, value);
  }
  function panel() {
    if (!cfg) return '';
    return '<div class="looks">' + cfg.options.map(o => `<div class="lookRow"><div class="lookName">${name(o.name)}</div><div class="lookChoices">` +
      o.choices.map(ch => `<button class="lookBtn${chosen[o.id] === ch.id ? ' on' : ''}" data-look-opt="${o.id}" data-look-val="${ch.id}">` +
        `<span class="lookSw" style="background:${ch.swatch}"></span><span class="lookLab">${name(ch.name)}</span></button>`).join('') +
      '</div></div>').join('') + '</div>';
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-look-opt]');
    if (b) set(b.dataset.lookOpt, b.dataset.lookVal);
  });

  // The picker's look: big buttons, the chosen one outlined in yellow. Sized in rem, like the games.
  const st = document.createElement('style');
  st.textContent = `
.looks { display: flex; flex-direction: column; gap: 1rem; text-align: left; }
.lookName { font-weight: 800; font-size: 1.15rem; margin-bottom: 0.4rem; }
.lookChoices { display: flex; flex-wrap: wrap; gap: 0.6rem; }
.lookBtn { display: flex; flex-direction: column; align-items: center; gap: 0.3rem; width: 5.4rem; padding: 0.45rem 0.3rem 0.4rem;
  border-radius: 0.9rem; border: 2px solid rgba(255,255,255,.18); background: rgba(0,0,0,.18); color: inherit; font: inherit; cursor: pointer; }
.lookBtn.on { border-color: #ffd54a; background: rgba(255,213,74,.16); box-shadow: 0 0 0 2px #ffd54a; }
.lookSw { width: 4.2rem; height: 3rem; border-radius: 0.55rem; box-shadow: inset 0 0 0 1px rgba(255,255,255,.25), 0 0.15rem 0.4rem rgba(0,0,0,.35); }
.lookLab { font-size: 0.95rem; font-weight: 700; line-height: 1.2; text-align: center; }`;
  document.head.appendChild(st);

  window.Looks = { setup, get, set, panel };
})();
