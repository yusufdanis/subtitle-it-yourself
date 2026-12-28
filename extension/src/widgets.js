// Small building blocks for the settings panel. Each one is a DOM node; those that show a value have
// a method for it (`fill` for menus, `show` for the others).
(() => {
  const SIY = (globalThis.SubtitleItYourself ??= {});

  // el('button', { class: 'act', onclick: run }, 'Text', child, …). Text only ever becomes text.
  const el = (tag, props = {}, ...children) => {
    const node = document.createElement(tag);
    for (const [name, value] of Object.entries(props)) {
      if (name === 'class') node.className = value;
      else if (name.startsWith('on')) node.addEventListener(name.slice(2), value);
      else node.setAttribute(name, value);
    }
    node.append(...children);
    return node;
  };

  const icon = (...paths) => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    for (const d of paths) {
      const path = document.createElementNS(svg.namespaceURI, 'path');
      const looks = { d, fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };
      for (const [name, value] of Object.entries(looks)) path.setAttribute(name, value);
      svg.append(path);
    }
    return svg;
  };

  // A name on the left, the control for it on the right
  const row = (name, control) => el('div', { class: 'row' }, el('span', { class: 'name' }, name), control);

  const select = (name, change) => {
    const node = el('select', { 'aria-label': name, onchange: () => change(node.value) });
    let filled = '';
    node.fill = (options, value) => {
      const wanted = JSON.stringify(options);
      if (filled !== wanted) {
        filled = wanted;
        node.replaceChildren(...options.map(([key, label]) => el('option', { value: key }, label)));
      }
      node.value = value;
      node.title = node.selectedOptions[0]?.textContent ?? '';
    };
    return node;
  };

  const slider = (name, min, max, step, change) => {
    const input = el('input', { type: 'range', min, max, step, 'aria-label': name, oninput: () => change(Number(input.value)) });
    const output = el('output');
    const node = el('span', { class: 'slide' }, input, output);
    node.show = (value) => {
      input.value = value;
      output.textContent = `${value} %`;
    };
    return node;
  };

  // `change` gets the new value.
  const toggle = (name, change) => {
    let on = false;
    const node = el('button', { class: 'switch', role: 'switch', 'aria-label': name, onclick: () => change(!on) });
    node.show = (value) => {
      on = value;
      node.setAttribute('aria-checked', String(on));
    };
    return node;
  };

  // A few buttons of which one is chosen: [[key, label], …]
  const choice = (name, options, change) => {
    const buttons = options.map(([key, label]) => el('button', { role: 'radio', onclick: () => change(key) }, label));
    const node = el('span', { class: 'pick', role: 'radiogroup', 'aria-label': name }, ...buttons);
    node.show = (value) => buttons.forEach((button, n) => button.setAttribute('aria-checked', String(options[n][0] === value)));
    return node;
  };

  const COLORS = [
    ['White', '#ffffff'],
    ['Yellow', '#ffe14a'],
    ['Soft yellow', '#ffe08a'],
    ['Blue', '#7ee0ff'],
    ['Green', '#8dff9a'],
  ];
  const swatches = (name, change) => {
    const buttons = COLORS.map(([label, color]) => {
      const button = el('button', { role: 'radio', 'aria-label': label, title: label, onclick: () => change(color) });
      button.style.backgroundColor = color;
      return button;
    });
    const input = el('input', { type: 'color', 'aria-label': `${name}: another colour`, oninput: () => change(input.value) });
    const other = el('label', { title: 'Another colour' }, input);
    const node = el('span', { class: 'swatches', role: 'radiogroup', 'aria-label': name }, ...buttons, other);
    node.show = (value) => {
      const at = COLORS.findIndex(([, color]) => color === value);
      buttons.forEach((button, n) => button.setAttribute('aria-checked', String(n === at)));
      other.classList.toggle('on', at < 0);
      input.value = value;
    };
    return node;
  };

  SIY.widgets = { el, icon, row, select, slider, toggle, choice, swatches };
})();
