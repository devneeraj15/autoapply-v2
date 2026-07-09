import{i as e,r as t}from"./assets/storage-CkLwV-ee.js";var n={openai:`gpt-4o-mini`,anthropic:`claude-3-haiku-20240307`,gemini:`gemini-2.0-flash`};chrome.runtime.onMessage.addListener((n,o,s)=>((async()=>{switch(n.type){case`CHECK_PROFILE`:{let n=await t(),r=await e();return{success:!0,data:{hasProfile:!!n.firstName,hasKey:!!r.apiKey,ready:!!n.firstName&&!!r.apiKey}}}case`GENERATE_CONTENT`:{let{profile:e,jd:t,settings:i}=n.payload;return await r(e,t,i)}case`FILL_FORM`:{let{fields:e,profile:t,jd:r,settings:a}=n.payload;return await i(e,t,r,a)}case`PARSE_RESUME`:{let{resumeText:e,settings:t}=n.payload;return await a(e,t)}default:return{success:!1,error:`Unknown message type: ${n.type}`}}})().then(s).catch(e=>s({success:!1,error:e.message})),!0));async function r(e,t,n){let r=await o(n,u(e,t,n),!0);try{return{success:!0,data:JSON.parse(r)}}catch{return{success:!1,error:`AI returned invalid JSON. Raw: `+r.slice(0,300)}}}async function i(e,t,n,r){let i=await o(r,d(e,t,n,r),!0);try{return{success:!0,data:{mapping:JSON.parse(i)}}}catch{return{success:!1,error:`AI returned invalid JSON for form fill.`}}}async function a(e,t){let n=await o(t,`You are an expert resume parser. Extract ALL structured information from the resume text below.

Return ONLY a valid JSON object with these exact fields:
{
  "firstName": "", "lastName": "", "email": "", "phone": "",
  "city": "", "country": "", "linkedin": "", "github": "", "portfolio": "",
  "summary": "",
  "skills": ["skill1", "skill2"],
  "experience": [{"company":"","title":"","startDate":"YYYY-MM","endDate":"YYYY-MM or null","description":""}],
  "education": [{"institution":"","degree":"","field":"","startYear":0,"endYear":0,"gpa":""}]
}

RESUME TEXT:
${e}`,!0);try{let e=n.replace(/```json\n?/g,``).replace(/```\n?/g,``).trim();return{success:!0,data:JSON.parse(e)}}catch{return{success:!1,error:`Failed to parse resume JSON.`}}}async function o(e,t,n=!1){let{aiProvider:r,apiKey:i}=e;if(!i)throw Error(`No API key configured.`);switch(r){case`openai`:return s(i,t,n);case`anthropic`:return c(i,t);case`gemini`:return l(i,t,n);default:throw Error(`Unknown provider: ${r}`)}}async function s(e,t,r){let i=await fetch(`https://api.openai.com/v1/chat/completions`,{method:`POST`,headers:{"Content-Type":`application/json`,Authorization:`Bearer ${e}`},body:JSON.stringify({model:n.openai,messages:[{role:`user`,content:t}],...r?{response_format:{type:`json_object`}}:{},temperature:.3})});if(!i.ok)throw Error(`OpenAI error ${i.status}: ${await i.text()}`);return(await i.json()).choices[0].message.content}async function c(e,t){let r=await fetch(`https://api.anthropic.com/v1/messages`,{method:`POST`,headers:{"Content-Type":`application/json`,"x-api-key":e,"anthropic-version":`2023-06-01`},body:JSON.stringify({model:n.anthropic,max_tokens:4096,messages:[{role:`user`,content:t}]})});if(!r.ok)throw Error(`Anthropic error ${r.status}: ${await r.text()}`);return(await r.json()).content[0].text}async function l(e,t,r){let i=`https://generativelanguage.googleapis.com/v1beta/models/${n.gemini}:generateContent?key=${e}`,a=await fetch(i,{method:`POST`,headers:{"Content-Type":`application/json`},body:JSON.stringify({contents:[{parts:[{text:t}]}],generationConfig:{temperature:.3,maxOutputTokens:8192,...r?{responseMimeType:`application/json`}:{}}})});if(!a.ok)throw Error(`Gemini error ${a.status}: ${await a.text()}`);return(await a.json()).candidates?.[0]?.content?.parts?.[0]?.text??``}function u(e,t,n){return`You are an expert career coach and resume writer. Generate tailored content for a job application.

Return ONLY a valid JSON object with these fields:
{
  "coverLetter": "Full cover letter text",
  "tailoredResumeSummary": "2-3 sentence tailored summary",
  "formAnswers": {
    "Why do you want to work here?": "...",
    "What are your salary expectations?": "...",
    "Why are you a good fit?": "..."
  }
}

## Candidate Profile
Name: ${e.firstName} ${e.lastName}
Current Title: ${e.experience[0]?.title??`N/A`}
Skills: ${e.skills.join(`, `)}
Experience: ${e.experience.map(e=>`${e.title} at ${e.company}`).join(`; `)}
Education: ${e.education.map(e=>`${e.degree} in ${e.field} from ${e.institution}`).join(`; `)}
Summary: ${e.summary}

## Target Preferences
Job Titles: ${n.targetJobTitles.join(`, `)}
Locations: ${n.targetLocations.join(`, `)}
Salary: ${n.targetSalary?`${n.targetSalary} ${n.targetCurrency}`:`Negotiable`}

## Job Description
Title: ${t.jobTitle}
Company: ${t.company}
Location: ${t.location}
---
${t.jd.slice(0,4e3)}`}function d(e,t,n,r){let i=e.map((e,t)=>{let n=`Field ${t+1}: id="${e.id}", name="${e.name}", type="${e.type}", label="${e.label}"`;return e.options?.length&&(n+=`, options=[${e.options.map(e=>`"${e.text}(${e.value})"`).join(`, `)}]`),e.required&&(n+=` [REQUIRED]`),n}).join(`
`);return`You are a job application assistant. Map the user's profile to the form fields.

Return ONLY valid JSON: { "fieldId_or_name": "value_to_fill" }

Rules:
1. Match fields to profile data accurately.
2. For select/dropdown fields, use the exact option VALUE.
3. For open-ended questions, write concise professional answers using the profile.
4. For checkboxes (consent/terms), return "true".
5. Target Salary: ${r.targetSalary} ${r.targetCurrency}.
6. Return ONLY the JSON, no markdown.

## Profile
${t.firstName} ${t.lastName} | ${t.email} | ${t.phone}
Skills: ${t.skills.join(`, `)}
Experience: ${t.experience.map(e=>`${e.title} at ${e.company}`).join(`; `)}

## Job Description
${n.slice(0,2e3)}

## Form Fields
${i}`}