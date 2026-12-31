/** Make an element. Text always goes in as text, never as HTML. */
export function el(tag, props = {}, ...children) {
  const { data, attrs, ...rest } = props;
  const node = Object.assign(document.createElement(tag), rest);
  Object.assign(node.dataset, data);
  for (const [name, value] of Object.entries(attrs || {})) node.setAttribute(name, value);
  node.append(...children.filter((child) => child !== null && child !== undefined && child !== false));
  return node;
}

export function field(label, input, hint) {
  const error = el("p", { className: "field-error", id: `${input.id}-error`, hidden: true });
  const described = [error.id];
  const wrap = el("div", { className: "field" }, el("label", { htmlFor: input.id, textContent: label }), input);
  if (hint) {
    wrap.append(el("p", { className: "hint", id: `${input.id}-hint`, textContent: hint }));
    described.push(`${input.id}-hint`);
  }
  input.setAttribute("aria-describedby", described.join(" "));
  wrap.append(error);
  return wrap;
}

export function showError(input, message) {
  const error = document.getElementById(`${input.id}-error`);
  error.textContent = message || "";
  error.hidden = !message;
  input.setAttribute("aria-invalid", String(Boolean(message)));
}
