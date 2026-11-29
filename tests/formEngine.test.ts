// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createElement, useState, act } from 'react';
import { createRoot } from 'react-dom/client';
import { scanFormFields, fillFields } from '../src/content/formEngine';
import { matchFieldsLocally } from '../src/shared/profileUtils';
import { DEFAULT_PROFILE } from '../src/shared/storage';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const html = readFileSync(resolve(__dirname, 'fixtures/test-form.html'), 'utf8');

function loadForm() {
  document.documentElement.innerHTML = html.replace(/<!doctype[^>]*>/i, '');
}

const byKey = (fields: ReturnType<typeof scanFormFields>) => Object.fromEntries(fields.map((f) => [f.label, f]));

describe('SCAN_FIELDS (scanFormFields)', () => {
  beforeEach(loadForm);

  it('finds every fillable field type and skips hidden/disabled/readonly/submit', () => {
    const fields = scanFormFields();
    const labels = fields.map((f) => f.label);
    expect(labels).toEqual([
      'First Name', 'Last Name', 'Email Address', 'Mobile Phone', 'City', 'Postal Code',
      'LinkedIn Profile URL', 'Country', 'Are you legally authorized to work?', 'I agree to the terms',
      'Why do you want to work here?', 'Cover Letter', 'Favourite colour',
    ]);
    const names = fields.map((f) => f.name);
    for (const skipped of ['csrf', 'disabled_field', 'readonly_field', 'invisible_field']) {
      expect(names).not.toContain(skipped);
    }
  });

  it('reports types, options and one field per radio group', () => {
    const f = byKey(scanFormFields());
    expect(f['Email Address'].type).toBe('email');
    expect(f['Mobile Phone'].type).toBe('tel');
    expect(f['Country'].type).toBe('select-one');
    expect(f['Country'].options?.map((o) => o.value)).toEqual(['', 'US', 'IN', 'DE']);
    const radio = f['Are you legally authorized to work?'];
    expect(radio.type).toBe('radio');
    expect(radio.key).toBe('work_auth');
    expect(radio.options).toEqual([{ value: 'yes', text: 'Yes' }, { value: 'no', text: 'No' }]);
    expect(f['I agree to the terms'].type).toBe('checkbox');
    expect(f['Why do you want to work here?'].type).toBe('textarea');
    expect(f['Cover Letter'].type).toBe('contenteditable');
    expect(f['First Name'].required).toBe(true);
  });

  it('tags unnamed fields with stable data-autoapply-key values', () => {
    const first = scanFormFields();
    const unnamed = first.filter((f) => !f.id && !f.name);
    expect(unnamed.length).toBeGreaterThanOrEqual(3);
    for (const f of unnamed) {
      expect(document.querySelector(`[data-autoapply-key="${f.key}"]`)).not.toBeNull();
    }
    // Keys survive a DOM change between SCAN and INJECT
    const extra = document.createElement('input');
    document.getElementById('application')!.prepend(extra);
    const second = scanFormFields();
    for (const f of unnamed) expect(second.find((s) => s.key === f.key)?.label).toBe(f.label);
  });
});

describe('INJECT_ANSWERS (fillFields)', () => {
  beforeEach(loadForm);

  it('fills all input types and returns accurate counts', () => {
    const fields = scanFormFields();
    const f = byKey(fields);
    const events: string[] = [];
    document.getElementById('first_name')!.addEventListener('input', () => events.push('input'));
    document.getElementById('first_name')!.addEventListener('change', () => events.push('change'));

    const res = fillFields({
      [f['First Name'].key]: 'Asha',
      [f['Email Address'].key]: 'asha@x.dev',
      [f['Mobile Phone'].key]: '+91 9999',
      [f['City'].key]: 'Pune',
      [f['Postal Code'].key]: '411001',
      [f['LinkedIn Profile URL'].key]: 'https://linkedin.com/in/asha',
      [f['Country'].key]: 'india',
      [f['Are you legally authorized to work?'].key]: 'Yes',
      [f['I agree to the terms'].key]: 'true',
      [f['Why do you want to work here?'].key]: 'Mission',
      [f['Cover Letter'].key]: 'Dear team',
      [f['Favourite colour'].key]: 'Blue',
    });

    expect(res).toEqual({ filled: 12, total: fields.length });
    expect((document.getElementById('first_name') as HTMLInputElement).value).toBe('Asha');
    expect(events).toEqual(['input', 'change']);
    expect((document.querySelector('[name="email"]') as HTMLInputElement).value).toBe('asha@x.dev');
    expect((document.getElementById('country') as HTMLSelectElement).value).toBe('IN');
    expect((document.getElementById('auth_yes') as HTMLInputElement).checked).toBe(true);
    expect((document.getElementById('auth_no') as HTMLInputElement).checked).toBe(false);
    expect((document.getElementById('terms') as HTMLInputElement).checked).toBe(true);
    expect((document.getElementById('why') as HTMLTextAreaElement).value).toBe('Mission');
    expect(document.getElementById('cover')!.textContent).toBe('Dear team');
    expect((document.querySelector('[placeholder="Favourite colour"]') as HTMLInputElement).value).toBe('Blue');
  });

  it('does not count unmatched select/radio/checkbox values as filled', () => {
    const f = byKey(scanFormFields());
    const res = fillFields({
      [f['Country'].key]: 'Atlantis',
      [f['Are you legally authorized to work?'].key]: 'Maybe later',
      [f['I agree to the terms'].key]: 'perhaps',
      [f['City'].key]: '   ',
    });
    expect(res.filled).toBe(0);
    expect((document.getElementById('country') as HTMLSelectElement).value).toBe('');
  });

  it('works end-to-end with the zero-AI local matcher', () => {
    const profile = {
      ...structuredClone(DEFAULT_PROFILE),
      firstName: 'Asha', lastName: 'Rao', email: 'asha@x.dev', phone: '+91 9999', city: 'Pune',
      postalCode: '411001', country: 'India', linkedin: 'https://linkedin.com/in/asha', workAuthorization: 'Yes',
    };
    const mapping = matchFieldsLocally(scanFormFields(), profile);
    const res = fillFields(mapping);
    expect(res.filled).toBe(9);
    expect((document.getElementById('last_name') as HTMLInputElement).value).toBe('Rao');
    expect((document.getElementById('country') as HTMLSelectElement).value).toBe('IN');
    expect((document.getElementById('auth_yes') as HTMLInputElement).checked).toBe(true);
  });

  it('updates React controlled inputs (native setter + input event)', async () => {
    (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    document.body.innerHTML = '<div id="app"></div>';
    let seen = '';
    function Controlled() {
      const [v, setV] = useState('');
      seen = v;
      return createElement('input', { 'aria-label': 'Email', value: v, onChange: (e: { target: HTMLInputElement }) => setV(e.target.value) });
    }
    const root = createRoot(document.getElementById('app')!);
    await act(async () => root.render(createElement(Controlled)));
    const [field] = scanFormFields();
    await act(async () => { fillFields({ [field.key]: 'react@x.dev' }); });
    expect(seen).toBe('react@x.dev');
    expect((document.querySelector('input') as HTMLInputElement).value).toBe('react@x.dev');
    await act(async () => root.unmount());
  });
});
