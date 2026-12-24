import type { ScrapedJD } from '../shared/types';
import { scanFormFields, fillFields } from './formEngine';

// ─── Message Listener ─────────────────────────────────────────────
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type === 'PING') {
    sendResponse({ alive: true });
    return false;
  }
  if (message.type === 'SCAN_FIELDS') {
    const fields = scanFormFields();
    sendResponse({
      success: true,
      data: {
        fields,
        pageTitle: document.title,
        pageUrl: window.location.href,
      },
    });
    return false;
  }
  if (message.type === 'INJECT_ANSWERS') {
    const { mapping } = message.payload as { mapping: Record<string, string> };
    const result = fillFields(mapping);
    sendResponse({ success: true, ...result });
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
  const hiringManager: ScrapedJD['hiringManager'] = undefined;

  if (url.includes('indeed.com')) {
    jobTitle = document.querySelector('[data-testid="jobsearch-JobInfoHeader-title"]')?.textContent?.trim() ?? document.title;
    company = document.querySelector('[data-testid="inlineHeader-companyName"]')?.textContent?.trim() ?? '';
    location = document.querySelector('[data-testid="job-location"]')?.textContent?.trim() ?? '';
    jd = document.querySelector('#jobDescriptionText')?.textContent?.trim() ?? '';
  } else if (url.includes('myworkdayjobs.com') || url.includes('workday.com')) {
    jobTitle = document.querySelector('[data-automation-id="jobPostingHeader"]')?.textContent?.trim() ?? document.title;
    company = document.querySelector('[data-automation-id="jobPostingCompanyName"]')?.textContent?.trim() ?? '';
    jd = document.querySelector('[data-automation-id="jobPostingDescription"]')?.textContent?.trim() ?? '';
  } else if (url.includes('greenhouse.io') || url.includes('boards.greenhouse.io')) {
    jobTitle = document.querySelector('h1.app-title')?.textContent?.trim() ?? document.title;
    jd = document.querySelector('#content')?.textContent?.trim() ?? '';
  } else {
    jobTitle = document.title;
    const candidates = Array.from(document.querySelectorAll('article, main, [class*="job-desc"], [class*="description"], [id*="description"]'));
    jd = candidates.sort((a, b) => (b.textContent?.length ?? 0) - (a.textContent?.length ?? 0))[0]?.textContent?.trim() ?? document.body.innerText.slice(0, 5000);
  }

  return { jd, jobTitle, company, location, url, hiringManager };
}
