/* Sarthak Owner Studio bridge. Set the deployment origin before publishing. */
(() => {
  'use strict';
  const OWNER_STUDIO_ORIGIN = 'https://sarthak-owner-studio-bm5b8v08l-sarthak-a6eb.vercel.app';
  const CONSENT_KEY = 'sj-owner-studio-consent-v2';
  const consent = () => localStorage.getItem(CONSENT_KEY) === 'yes';
  const endpoint = path => `${OWNER_STUDIO_ORIGIN}${path}`;
  async function post(path, payload) {
    if (!consent()) return false;
    try {
      const response = await fetch(endpoint(path), { method:'POST', mode:'cors', keepalive:true, headers:{'Content-Type':'application/json'}, body:JSON.stringify({...payload,consent:true}) });
      if (!response.ok) { console.warn(`Owner Studio request failed (${response.status}).`); return false; }
      return true;
    } catch (e) { console.warn('Owner Studio event could not be sent.'); return false; }
  }
  const supportedEvents = new Set(['page_view','chat_message','recruiter_lead','contact_click','choice','game_start','game_result','chat_session_saved','resume_click','section_view','profile_link_click','other']);
  function track(event) {
    const safeEvent = {...event, event_type:supportedEvents.has(event.event_type) ? event.event_type : 'other'};
    return post('/api/events', safeEvent);
  }
  function saveConversation(conversation) {
    // One UUID per conversation; retries of this same payload must reuse it.
    const payload = {...conversation, idempotency_key:conversation.idempotency_key || crypto.randomUUID()};
    return post('/api/conversations', payload);
  }
  window.SJOwnerBridge = { track, saveConversation, hasConsent:consent };
  if (localStorage.getItem(CONSENT_KEY)) return;
  const banner = document.createElement('aside');
  banner.id = 'sj-privacy-consent';
  banner.setAttribute('role','dialog'); banner.setAttribute('aria-label','Privacy choices');
  banner.innerHTML = `<div><strong>Your privacy choices</strong><p>With your permission, this portfolio records basic interaction analytics, recruiter enquiry details and LUMA conversation content in a private owner dashboard so the owner can improve the experience and respond to enquiries. Do not share sensitive personal information in chat. You can decline and still use the website.</p></div><div class="sj-consent-actions"><button type="button" data-choice="no">Decline</button><button type="button" data-choice="yes">Allow analytics & conversations</button></div>`;
  const style=document.createElement('style');style.textContent=`#sj-privacy-consent{position:fixed;z-index:99999;left:16px;right:16px;bottom:16px;max-width:900px;margin:auto;padding:18px 20px;border:1px solid rgba(150,170,220,.35);border-radius:18px;background:#10182cf2;color:#f4f6ff;box-shadow:0 18px 60px #0008;display:flex;gap:22px;align-items:center;justify-content:space-between;font:14px/1.5 system-ui,sans-serif;backdrop-filter:blur(18px)}#sj-privacy-consent p{margin:5px 0 0;color:#c4cee4;font-size:12px}.sj-consent-actions{display:flex;gap:8px;flex-shrink:0}.sj-consent-actions button{border:1px solid #6979a7;border-radius:10px;padding:10px 13px;background:#1b2745;color:#fff;font-weight:700;cursor:pointer}.sj-consent-actions button[data-choice=yes]{background:#6558c7;border-color:#6558c7}@media(max-width:650px){#sj-privacy-consent{display:block}.sj-consent-actions{margin-top:12px;flex-wrap:wrap}.sj-consent-actions button{flex:1}}`;
  document.head.appendChild(style); document.body.appendChild(banner);
  banner.addEventListener('click',e=>{const button=e.target.closest('button[data-choice]');if(!button)return;localStorage.setItem(CONSENT_KEY,button.dataset.choice==='yes'?'yes':'no');banner.remove();if(button.dataset.choice==='yes')track({event_type:'page_view',category:'general',page_path:location.pathname,details:{event:'consent_granted'}});});
})();
