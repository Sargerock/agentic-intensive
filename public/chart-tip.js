// Chart tooltips on hover and keyboard focus. Without this script each column keeps its SVG
// <title>. All data goes in through textContent, never as markup.
(function () {
  const element = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };

  function fill(tip, data) {
    const rows = element('ul');
    for (const row of data.rows) {
      const item = element('li');
      item.append(element('span', `mark ${row.mark}`), element('span', '', row.label), element('span', 'num', row.value));
      rows.append(item);
    }
    tip.replaceChildren(element('div', 'tip-day', data.title), element('div', 'tip-total', data.subtitle), rows);
  }

  function attach(host) {
    const tip = element('div', 'chart-tip');
    tip.hidden = true;
    host.append(tip);

    // The native title would show on top of this tooltip, so it becomes the accessible name.
    for (const column of host.querySelectorAll('.col')) {
      const title = column.querySelector('title');
      if (!title) continue;
      column.setAttribute('aria-label', title.textContent);
      title.remove();
    }

    function show(event) {
      const column = event.target.closest('.col');
      if (!column) return;
      fill(tip, JSON.parse(column.dataset.tip));
      tip.hidden = false;
      const frame = host.getBoundingClientRect();
      const box = column.getBoundingClientRect();
      const right = box.right - frame.left + 8;
      const left = right + tip.offsetWidth <= frame.width ? right : box.left - frame.left - tip.offsetWidth - 8;
      tip.style.left = `${Math.max(0, left)}px`;
      tip.style.top = '0px';
    }

    const hide = () => { tip.hidden = true; };
    host.addEventListener('pointerover', show);
    host.addEventListener('pointerleave', hide);
    host.addEventListener('focusin', show);
    host.addEventListener('focusout', hide);
    document.addEventListener('keydown', (event) => { if (event.key === 'Escape') hide(); });
  }

  if (typeof document === 'undefined') return;
  document.addEventListener('DOMContentLoaded', () => document.querySelectorAll('.chart-host').forEach(attach));
})();
