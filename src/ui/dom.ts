export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function button(label: string, onClick: () => void, className?: string): HTMLButtonElement {
  const node = el('button', 'wwps-btn' + (className ? ' ' + className : ''), label);
  node.type = 'button';
  node.addEventListener('click', onClick);
  return node;
}

export function numberInput(
  value: number,
  min: number,
  max: number,
  className: string
): HTMLInputElement {
  const node = el('input', className);
  node.type = 'number';
  node.min = String(min);
  node.max = String(max);
  node.step = '1';
  node.value = String(value);
  return node;
}

/** 把一个可选容器的内容清空。 */
export function clearNode(node: HTMLElement): void {
  while (node.firstChild) node.removeChild(node.firstChild);
}
