import type { FormField } from '../shared/types';

const FIELD_SELECTOR = [
  'input:not([type="hidden"]):not([type="submit"]):not([type="button"]):not([type="image"]):not([type="reset"]):not([type="file"])',
  'textarea',
  'select',
  '[contenteditable]:not([contenteditable="false"])',
].join(', ');

function isContentEditable(el: HTMLElement): boolean {
  const attr = el.getAttribute('contenteditable');
  return attr !== null && attr !== 'false' && !(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement);
}

function isVisible(el: HTMLElement): boolean {
  if (el.closest('[hidden]')) return false;
  const style = el.ownerDocument.defaultView?.getComputedStyle(el);
  if (style && (style.display === 'none' || style.visibility === 'hidden')) return false;
  return !(el.offsetParent === null && el.getClientRects().length === 0);
}

// ─── Field Scanner ────────────────────────────────────────────────
export function scanFormFields(root: Document = document): FormField[] {
  const fields: FormField[] = [];
  const seen = new Set<string>();
  const usedRadioGroups = new Set<string>();
  const elements = root.querySelectorAll<HTMLElement>(FIELD_SELECTOR);

  elements.forEach((el) => {
    const input = el as HTMLInputElement;
    // Skip nested children of a contenteditable root (the root is the field)
    if (isContentEditable(el) && el.parentElement?.closest('[contenteditable]:not([contenteditable="false"])')) return;
    if (input.disabled || input.readOnly) return;
    if (!isVisible(el)) return;

    const editable = isContentEditable(el);
    const isRadio = !editable && el.tagName === 'INPUT' && input.type === 'radio';
    const id = el.id ?? '';
    const name = editable ? '' : (input.name ?? '');

    // One field per radio group (keyed by group name) so the AI picks one option.
    if (isRadio && name) {
      if (usedRadioGroups.has(name)) return;
      usedRadioGroups.add(name);
    }

    // Reuse a previously assigned key so keys stay stable between SCAN and INJECT.
    const existingKey = el.getAttribute('data-autoapply-key');
    let key = existingKey || (isRadio && name ? name : id || name) || `auto_${fields.length}`;
    while (seen.has(key)) key = `${key}_${fields.length}`;
    seen.add(key);

    // Tag element so fillFields can always locate it even without id/name
    el.setAttribute('data-autoapply-key', key);

    const field: FormField = {
      key,
      id,
      name,
      type: editable ? 'contenteditable' : (input.type || el.tagName.toLowerCase()),
      label: isRadio && name ? resolveGroupLabel(el, name) : resolveLabel(el),
      placeholder: input.placeholder ?? el.getAttribute('aria-placeholder') ?? '',
      autocomplete: el.getAttribute('autocomplete') ?? '',
      ariaLabel: el.getAttribute('aria-label') ?? '',
      currentValue: editable ? (el.textContent?.trim() ?? '') : (input.value ?? ''),
      required: !!input.required || el.getAttribute('aria-required') === 'true',
      options: [],
    };

    if (el.tagName === 'SELECT') {
      field.options = Array.from((el as HTMLSelectElement).options).map((o) => ({
        value: o.value,
        text: o.textContent?.trim() ?? '',
      }));
    } else if (isRadio && name) {
      field.options = radioGroup(el, name).map((r) => ({
        value: r.value,
        text: resolveLabel(r) || r.value,
      }));
      const checked = radioGroup(el, name).find((r) => r.checked);
      field.currentValue = checked?.value ?? '';
    } else if (input.type === 'checkbox') {
      field.currentValue = input.checked ? 'true' : 'false';
    }

    fields.push(field);
  });

  return fields;
}

function radioGroup(el: HTMLElement, name: string): HTMLInputElement[] {
  const scope = (el as HTMLInputElement).form ?? el.ownerDocument;
  return Array.from(scope.querySelectorAll<HTMLInputElement>(`input[type="radio"][name="${CSS.escape(name)}"]`));
}

/** Label for a whole radio group: <fieldset><legend>, role=radiogroup label, or wrapper heading. */
function resolveGroupLabel(el: HTMLElement, name: string): string {
  const fieldset = el.closest('fieldset');
  const legend = fieldset?.querySelector('legend')?.textContent?.trim();
  if (legend) return legend;
  const group = el.closest('[role="radiogroup"]');
  if (group) {
    const lbl = textOfIds(group.getAttribute('aria-labelledby'), el.ownerDocument) || group.getAttribute('aria-label');
    if (lbl) return lbl;
  }
  const wrapper = el.closest('[role="listitem"], .form-group, .field, .application-question');
  const heading = wrapper?.querySelector('[role="heading"], .label, .question-title, legend')?.textContent?.trim();
  return heading || name;
}

function textOfIds(ids: string | null, doc: Document): string {
  if (!ids) return '';
  return ids
    .split(/\s+/)
    .map((id) => doc.getElementById(id)?.textContent?.trim() ?? '')
    .filter(Boolean)
    .join(' ');
}

export function resolveLabel(el: HTMLElement): string {
  const doc = el.ownerDocument;
  const id = el.id;
  if (id) {
    const label = doc.querySelector(`label[for="${CSS.escape(id)}"]`);
    if (label?.textContent?.trim()) return label.textContent.trim();
  }
  const labelledBy = textOfIds(el.getAttribute('aria-labelledby'), doc);
  if (labelledBy) return labelledBy;
  const parentLabel = el.closest('label');
  if (parentLabel) {
    const clone = parentLabel.cloneNode(true) as HTMLElement;
    clone.querySelectorAll('input, select, textarea').forEach((e) => e.remove());
    const text = clone.textContent?.trim();
    if (text) return text;
  }
  // Check common form wrapper containers (e.g., Google Forms, Workday, Lever)
  const wrapper = el.closest('[role="listitem"], .form-group, .field, .application-question');
  if (wrapper) {
    const heading = wrapper.querySelector('[role="heading"], label, .label, .question-title');
    if (heading?.textContent?.trim()) return heading.textContent.trim();
  }
  const input = el as HTMLInputElement;
  return el.getAttribute('aria-label') || input.placeholder || el.getAttribute('aria-placeholder') || input.name || '';
}

// ─── Field Filler ─────────────────────────────────────────────────
export function fillFields(mapping: Record<string, unknown>, root: Document = document): { filled: number; total: number } {
  let filled = 0;
  const fields = scanFormFields(root);

  fields.forEach((f) => {
    const key = f.key;
    const raw = mapping[key] ?? (f.id ? mapping[f.id] : undefined) ?? (f.name ? mapping[f.name] : undefined);
    if (raw === undefined || raw === null || typeof raw === 'object') return;
    const value = String(raw);
    if (value.trim() === '') return;

    const el = root.querySelector<HTMLElement>(`[data-autoapply-key="${CSS.escape(key)}"]`);
    if (!el) return;

    try {
      let ok: boolean;
      if (isContentEditable(el)) ok = fillContentEditable(el, value);
      else if (el.tagName === 'SELECT') ok = fillSelect(el as HTMLSelectElement, value);
      else if ((el as HTMLInputElement).type === 'checkbox') ok = fillCheckbox(el as HTMLInputElement, value);
      else if ((el as HTMLInputElement).type === 'radio') ok = fillRadio(el as HTMLInputElement, value);
      else ok = fillText(el as HTMLInputElement | HTMLTextAreaElement, value);
      if (ok) filled++;
    } catch {
      // Never log field values (they contain personal data); just skip this field.
    }
  });

  return { filled, total: fields.length };
}

/** Uses the native value setter so React/Vue/Angular controlled inputs see the change. */
function fillText(el: HTMLInputElement | HTMLTextAreaElement, value: string): boolean {
  const win = el.ownerDocument.defaultView ?? window;
  const proto = el.tagName === 'TEXTAREA' ? win.HTMLTextAreaElement.prototype : win.HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
  el.focus?.();
  if (setter) setter.call(el, value);
  else el.value = value;
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
  el.dispatchEvent(new Event('blur', { bubbles: true }));
  highlight(el);
  return true;
}

function fillContentEditable(el: HTMLElement, value: string): boolean {
  el.focus();
  el.textContent = value;
  el.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: value }));
  el.dispatchEvent(new Event('blur', { bubbles: true }));
  highlight(el);
  return true;
}

const norm = (s: string | null | undefined) => (s ?? '').trim().toLowerCase();

function fillSelect(el: HTMLSelectElement, value: string): boolean {
  const lower = norm(value);
  // Ignore placeholder options ("", "Select…") for fuzzy matching
  const options = Array.from(el.options).filter((o) => o.value !== '' || norm(o.textContent) !== '');
  const text = (o: HTMLOptionElement) => norm(o.textContent);
  const match =
    options.find((o) => o.value === value || norm(o.value) === lower || text(o) === lower) ||
    options.find((o) => o.value !== '' && text(o).length > 1 && (text(o).startsWith(lower) || text(o).includes(lower))) ||
    options.find((o) => o.value !== '' && text(o).length > 2 && lower.includes(text(o)));

  if (!match) return false;
  const win = el.ownerDocument.defaultView ?? window;
  const setter = Object.getOwnPropertyDescriptor(win.HTMLSelectElement.prototype, 'value')?.set;
  if (setter) setter.call(el, match.value);
  else el.value = match.value;
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
  highlight(el);
  return true;
}

const TRUTHY = ['true', 'yes', 'y', '1', 'checked', 'on', 'agree', 'i agree', 'accept'];
const FALSY = ['false', 'no', 'n', '0', 'unchecked', 'off'];

function fillCheckbox(el: HTMLInputElement, value: string): boolean {
  const v = norm(value);
  let check: boolean;
  if (TRUTHY.includes(v)) check = true;
  else if (FALSY.includes(v)) check = false;
  else return false; // unknown value: leave the checkbox alone
  if (el.checked !== check) el.click();
  highlight(el);
  return true;
}

function fillRadio(anchor: HTMLInputElement, value: string): boolean {
  const lower = norm(value);
  if (!lower) return false;
  const radios = anchor.name ? radioGroup(anchor, anchor.name) : [anchor];
  const label = (r: HTMLInputElement) => norm(resolveLabel(r));
  const target =
    radios.find((r) => norm(r.value) === lower || label(r) === lower) ||
    radios.find((r) => label(r).startsWith(lower) || norm(r.value).startsWith(lower)) ||
    radios.find((r) => label(r).length > 2 && (label(r).includes(lower) || lower.includes(label(r))));
  if (!target) return false;
  if (!target.checked) target.click();
  highlight(target);
  return true;
}

function highlight(el: HTMLElement) {
  const prevOutline = el.style.outline;
  const prevShadow = el.style.boxShadow;
  el.style.outline = '2px solid #0a66c2';
  el.style.boxShadow = '0 0 0 3px rgba(10,102,194,0.25)';
  setTimeout(() => {
    el.style.outline = prevOutline;
    el.style.boxShadow = prevShadow;
  }, 2500);
}
