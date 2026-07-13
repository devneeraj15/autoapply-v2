import type { FormField, ScrapedJD } from '../shared/types';

// ─── Message Listener ─────────────────────────────────────────────
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type === 'PING') {
    sendResponse({ alive: true });
    return false;
  }
  if (message.type === 'INJECT_ANSWERS') {
    const { mapping } = message.payload as { mapping: Record<string, string> };
    fillFields(mapping);
    sendResponse({ success: true });
    return false;
  }
  if (message.type === 'EXTRACT_JD') {
    const jd = scrapeJD();
    sendResponse({ success: true, data: jd });
    return false;
  }
});

// ─── JD Scrapers (per job board) ─────────────────────────────────
function scrapeJD(): ScrapedJD {
  const url = window.location.href;
  let jd = '';
  let jobTitle = '';
  let company = '';
  let location = '';
  let hiringManager: any = undefined;

  // LinkedIn
  if (url.includes('linkedin.com/jobs')) {
    const titleEl = document.querySelector(
      '.job-details-jobs-unified-top-card__job-title, .jobs-unified-top-card__job-title, .jobs-details-panel h2, h2.t-24, h1.t-24, [class*="job-title"]'
    );
    jobTitle = titleEl?.textContent?.trim() ?? document.title;

    const companyEl = document.querySelector(
      '.job-details-jobs-unified-top-card__company-name, .jobs-unified-top-card__company-name, [class*="company-name"], [class*="company-link"]'
    );
    company = companyEl?.textContent?.trim() ?? '';

    const locEl = document.querySelector(
      '.job-details-jobs-unified-top-card__bullet, .jobs-unified-top-card__bullet, .jobs-unified-top-card__bullet-point, [class*="bullet-point"]'
    );
    location = locEl?.textContent?.trim() ?? '';

    const descEl = document.querySelector(
      '#job-details, .jobs-description__content, .jobs-description-content, .jobs-box__html-content, [class*="job-description"]'
    );
    jd = descEl?.textContent?.trim() ?? '';

    // Cascading fallback to ensure JD is never empty
    if (!jd) {
      const fallbackDescEl = document.querySelector('article, main, [class*="job-details"], [class*="job-description"], [id*="job-details"]');
      jd = fallbackDescEl?.textContent?.trim() ?? '';
    }
    if (!jd) {
      const candidates = Array.from(document.querySelectorAll('article, main, [class*="job-desc"], [class*="description"], [id*="description"]'));
      jd = candidates.sort((a, b) => b.textContent!.length - a.textContent!.length)[0]?.textContent?.trim() ?? '';
    }

    const nameEl = document.querySelector('.jobs-poster__name, .jobs-job-poster__name, [class*="hiring-team"] [class*="name"]');
    const titleHeadlineEl = document.querySelector('.jobs-poster__headline, .jobs-job-poster__headline, [class*="hiring-team"] [class*="headline"]');
    const linkEl = document.querySelector('.jobs-poster a, .jobs-job-poster a, [class*="hiring-team"] a') as HTMLAnchorElement | null;
    if (nameEl) {
      hiringManager = {
        name: nameEl.textContent?.trim() ?? '',
        title: titleHeadlineEl?.textContent?.trim() ?? 'Hiring Manager',
        profileUrl: linkEl?.href ?? '',
      };
    }
  }
  // Indeed
  else if (url.includes('indeed.com')) {
    jobTitle = document.querySelector('[data-testid="jobsearch-JobInfoHeader-title"]')?.textContent?.trim() ?? document.title;
    company = document.querySelector('[data-testid="inlineHeader-companyName"]')?.textContent?.trim() ?? '';
    location = document.querySelector('[data-testid="job-location"]')?.textContent?.trim() ?? '';
    jd = document.querySelector('#jobDescriptionText')?.textContent?.trim() ?? '';
  }
  // Workday
  else if (url.includes('myworkdayjobs.com') || url.includes('workday.com')) {
    jobTitle = document.querySelector('[data-automation-id="jobPostingHeader"]')?.textContent?.trim() ?? document.title;
    company = document.querySelector('[data-automation-id="jobPostingCompanyName"]')?.textContent?.trim() ?? '';
    jd = document.querySelector('[data-automation-id="jobPostingDescription"]')?.textContent?.trim() ?? '';
  }
  // Greenhouse
  else if (url.includes('greenhouse.io') || url.includes('boards.greenhouse.io')) {
    jobTitle = document.querySelector('h1.app-title')?.textContent?.trim() ?? document.title;
    jd = document.querySelector('#content')?.textContent?.trim() ?? '';
  }
  // Generic fallback - grab largest text block on page
  else {
    jobTitle = document.title;
    const candidates = Array.from(document.querySelectorAll('article, main, [class*="job-desc"], [class*="description"], [id*="description"]'));
    jd = candidates.sort((a, b) => b.textContent!.length - a.textContent!.length)[0]?.textContent?.trim() ?? document.body.innerText.slice(0, 5000);
  }

  return { jd, jobTitle, company, location, url, hiringManager };
}

// ─── Field Scanner ────────────────────────────────────────────────
function scanFormFields(): FormField[] {
  const fields: FormField[] = [];
  const seen = new Set<string>();

  const selectors = [
    'input:not([type="hidden"]):not([type="submit"]):not([type="button"]):not([type="image"]):not([type="reset"])',
    'textarea', 'select', '[contenteditable="true"]',
  ];
  const elements = document.querySelectorAll<HTMLElement>(selectors.join(', '));

  elements.forEach((el) => {
    if ((el as HTMLInputElement).disabled || (el as HTMLInputElement).readOnly) return;
    if (el.offsetParent === null) return;

    const id = (el as HTMLInputElement).id ?? '';
    const name = (el as HTMLInputElement).name ?? '';
    const identifier = id || name || `auto_${fields.length}`;
    if (seen.has(identifier)) return;
    seen.add(identifier);

    const field: FormField = {
      id,
      name,
      type: (el as HTMLInputElement).type ?? el.tagName.toLowerCase(),
      label: resolveLabel(el),
      placeholder: (el as HTMLInputElement).placeholder ?? '',
      required: (el as HTMLInputElement).required || el.getAttribute('aria-required') === 'true',
      options: [],
    };

    if (el.tagName === 'SELECT') {
      field.options = Array.from((el as HTMLSelectElement).options).map((o) => ({
        value: o.value,
        text: o.textContent?.trim() ?? '',
      }));
    }

    fields.push(field);
  });

  return fields;
}

function resolveLabel(el: HTMLElement): string {
  const id = (el as HTMLInputElement).id;
  if (id) {
    const label = document.querySelector(`label[for="${CSS.escape(id)}"]`);
    if (label) return label.textContent?.trim() ?? '';
  }
  const parentLabel = el.closest('label');
  if (parentLabel) {
    const clone = parentLabel.cloneNode(true) as HTMLElement;
    clone.querySelectorAll('input, select, textarea').forEach((e) => e.remove());
    const text = clone.textContent?.trim();
    if (text) return text;
  }
  return el.getAttribute('aria-label') ?? (el as HTMLInputElement).placeholder ?? (el as HTMLInputElement).name ?? '';
}

// ─── Field Filler ─────────────────────────────────────────────────
function fillFields(mapping: Record<string, string>): number {
  let count = 0;
  const fields = scanFormFields();

  fields.forEach((f) => {
    const key = f.id || f.name;
    if (!key || !(key in mapping)) return;
    const value = mapping[key];
    if (!value) return;

    const el = f.id ? document.getElementById(f.id) : document.querySelector<HTMLElement>(`[name="${CSS.escape(f.name)}"]`);
    if (!el) return;

    try {
      const tag = el.tagName.toLowerCase();
      if (tag === 'select') fillSelect(el as HTMLSelectElement, value);
      else if ((el as HTMLInputElement).type === 'checkbox') fillCheckbox(el as HTMLInputElement, value);
      else if ((el as HTMLInputElement).type === 'radio') fillRadio(f.name, value);
      else fillText(el as HTMLInputElement, value);
      count++;
    } catch (e) {
      console.warn(`AutoApply: Failed to fill "${key}":`, e);
    }
  });
  return count;
}

function fillText(el: HTMLInputElement | HTMLTextAreaElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(
    el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype,
    'value'
  )?.set;
  setter ? setter.call(el, value) : (el.value = value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
  highlight(el);
}

function fillSelect(el: HTMLSelectElement, value: string) {
  const lower = value.toLowerCase();
  for (const opt of el.options) {
    if (opt.value === value || opt.textContent?.trim().toLowerCase() === lower) {
      const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')?.set;
      setter ? setter.call(el, opt.value) : (el.value = opt.value);
      el.dispatchEvent(new Event('change', { bubbles: true }));
      highlight(el);
      return;
    }
  }
}

function fillCheckbox(el: HTMLInputElement, value: string) {
  const check = ['true', 'yes', '1'].includes(value.toLowerCase());
  if (el.checked !== check) { el.click(); highlight(el); }
}

function fillRadio(name: string, value: string) {
  const radios = document.querySelectorAll<HTMLInputElement>(`input[type="radio"][name="${CSS.escape(name)}"]`);
  radios.forEach((r) => {
    if (r.value === value) { r.click(); highlight(r); }
  });
}

function highlight(el: HTMLElement) {
  const prev = el.style.outline;
  el.style.outline = '2px solid #6366f1';
  el.style.boxShadow = '0 0 0 3px rgba(99,102,241,0.3)';
  setTimeout(() => { el.style.outline = prev; el.style.boxShadow = ''; }, 2500);
}
