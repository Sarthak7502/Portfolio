(() => {
  "use strict";
  const defaultProfile = window.PORTFOLIO_DATA || {};
  let data = defaultProfile;
  try {
    const localProfile = localStorage.getItem("sj-profile-override");
    if (localProfile) data = JSON.parse(localProfile);
  } catch (error) { console.warn("Saved profile preview could not be loaded.", error); }
  const $ = (selector, root = document) => root.querySelector(selector);
  let currentSessionId = `session-${Date.now()}`;

  // Theme
  const themeToggle = $("#themeToggle");
  const savedTheme = localStorage.getItem("sj-theme") || "dark";
  document.body.dataset.theme = savedTheme;
  themeToggle.textContent = savedTheme === "light" ? "🌚" : "🌝";
  themeToggle.setAttribute("aria-label", savedTheme === "light" ? "Switch to dark mode" : "Switch to light mode");
  themeToggle.addEventListener("click", () => {
    const next = document.body.dataset.theme === "dark" ? "light" : "dark";
    document.body.dataset.theme = next;
    localStorage.setItem("sj-theme", next);
    themeToggle.textContent = next === "light" ? "🌚" : "🌝";
    themeToggle.setAttribute("aria-label", next === "light" ? "Switch to dark mode" : "Switch to light mode");
  });

  // Populate portfolio sections from profile.js
  $("#experienceTimeline").innerHTML = (data.experience || []).map((item, index) => `
    <details class="timeline-entry journey-accordion" ><summary><span class="timeline-number">0${index + 1}</span><span class="journey-title"><h3>${escapeHTML(item.role)}</h3><h4>${escapeHTML(item.company)}</h4><small>${escapeHTML(item.dates)} · ${escapeHTML(item.place)}</small></span><span class="journey-expand-label">Expand to explore this experience</span><span class="accordion-mark">+</span></summary><div class="journey-detail"><p class="expand-hint">A closer look at this chapter</p><ul>${(item.highlights || [item.detail]).map(point => `<li>${escapeHTML(point)}</li>`).join("")}</ul></div></details>
  `).join("");
  $("#educationStrip").innerHTML = (data.education || []).map(item => `
    <article><span class="mini-label">EDUCATION</span><h3>${escapeHTML(item.qualification)}</h3><p>${escapeHTML(item.institution)}</p><small>${escapeHTML(item.dates)}</small></article>
  `).join("");

  // VocalSplit AI is a separate hosted application. Keep the URL empty until deployment is complete.
  const vocalSplitUrl = typeof data.vocalSplitAppUrl === "string" ? data.vocalSplitAppUrl.trim() : "";
  const vocalSplitReady = /^https:\/\//i.test(vocalSplitUrl);
  function vocalSplitHref(source = "work") {
    if (!vocalSplitReady) return "";
    try {
      const url = new URL(vocalSplitUrl);
      if (window.SJOwnerBridge?.hasConsent?.()) {
        url.searchParams.set("sj_analytics_consent", "yes");
        url.searchParams.set("sj_session", currentSessionId);
      }
      url.searchParams.set("sj_source", source);
      return url.toString();
    } catch { return ""; }
  }

  $("#projectGrid").innerHTML = (data.projects || []).map(item => `
    <article class="project-card"><span class="card-index">${escapeHTML(item.type)}</span><h3>${escapeHTML(item.title)}</h3><p>${escapeHTML(item.description)}</p>${item.appKey === "vocalsplit" ? (vocalSplitReady ? `<a href="${escapeAttr(vocalSplitHref("work"))}" data-vocalsplit-launch="work" target="_blank" rel="noopener noreferrer">${escapeHTML(item.action || "Open app")} ↗</a>` : `<span class="coming-soon">Standalone deployment in progress</span>`) : item.link ? `<a href="${escapeAttr(item.link)}" target="_blank" rel="noopener">${escapeHTML(item.action || "Explore")} ↗</a>` : `<span class="coming-soon">${escapeHTML(item.action || "Details available on request")}</span>`}</article>
  `).join("");
  $("#projectGrid").addEventListener("click", event => {
    const link = event.target.closest("a[data-vocalsplit-launch]");
    if (!link) return;
    window.SJOwnerBridge?.track?.({event_type:"other",category:"vocalsplit",page_path:location.pathname,session_id:currentSessionId,details:{product:"VocalSplit AI",action:"app_open",source:"work"}});
  });

  // Chat assistant: source-grounded local responses; optional backend integration.
  const chatMessages = $("#chatMessages");
  chatMessages.addEventListener("click", event => {
    const link = event.target.closest("a[data-vocalsplit-launch]");
    if (link) window.SJOwnerBridge?.track?.({event_type:"other",category:"vocalsplit",page_path:location.pathname,session_id:currentSessionId,details:{product:"VocalSplit AI",action:"app_open",source:"luma"}});
  });
  const chatForm = $("#chatForm");
  const chatInput = $("#chatInput");
  const prompts = document.querySelectorAll("[data-prompt]");

  // ChatGPT-style jump-to-latest control: appears only when the reader is away from the bottom.
  const chatJumpBottom = document.createElement("button");
  chatJumpBottom.type = "button";
  chatJumpBottom.id = "chatJumpBottom";
  chatJumpBottom.className = "chat-jump-bottom";
  chatJumpBottom.setAttribute("aria-label", "Scroll to latest message");
  chatJumpBottom.title = "Scroll to latest message";
  chatJumpBottom.innerHTML = '<span aria-hidden="true">↓</span>';
  chatJumpBottom.hidden = true;
  chatMessages.insertAdjacentElement("afterend", chatJumpBottom);
  function updateChatJumpButton() {
    const distanceFromBottom = chatMessages.scrollHeight - chatMessages.clientHeight - chatMessages.scrollTop;
    chatJumpBottom.hidden = distanceFromBottom < 100;
  }
  chatMessages.addEventListener("scroll", updateChatJumpButton, { passive: true });
  chatJumpBottom.addEventListener("click", () => {
    chatMessages.scrollTo({ top: chatMessages.scrollHeight, behavior: "smooth" });
  });
  const chatJumpObserver = new MutationObserver(() => requestAnimationFrame(updateChatJumpButton));
  chatJumpObserver.observe(chatMessages, { childList: true, subtree: true, characterData: true });
  window.addEventListener("resize", updateChatJumpButton, { passive: true });
  updateChatJumpButton();

  function showTyping() {
    const row = document.createElement("div");
    row.className = "message assistant-message typing-row";
    row.innerHTML = '<div class="message-avatar">LU</div><div class="message-body"><span class="message-label">LUMA</span><div class="typing-dots"><i></i><i></i><i></i></div></div>';
    chatMessages.appendChild(row); chatMessages.scrollTop = chatMessages.scrollHeight;
    return row;
  }
  function addMessage(text, role = "assistant", html = false) {
    const row = document.createElement("div");
    row.className = `message ${role === "user" ? "user-message" : "assistant-message"}`;
    if (role === "assistant") {
      const avatar = document.createElement("div");
      avatar.className = "message-avatar";
      avatar.textContent = "LU";
      row.appendChild(avatar);
    }
    const body = document.createElement("div");
    body.className = "message-body";
    const label = document.createElement("span");
    label.className = "message-label";
    const pendingName = identityStep === "name" ? String(text).trim().replace(/^(my name is|i am|i'm|call me)\s+/i, "").slice(0, 40) : "";
    label.textContent = role === "user" ? (visitorContext.name || pendingName || "YOU") : "LUMA";
    const content = document.createElement(html ? "div" : "p");
    if (html) {
      content.className = "message-rich-content";
      content.innerHTML = text;
    } else {
      content.textContent = text;
    }
    body.append(label, content);
    row.appendChild(body);
    chatMessages.appendChild(row);
    chatMessages.scrollTop = chatMessages.scrollHeight;
    if (role === "user" || role === "assistant") {
      currentTranscript.push({ role, text: content.textContent || content.innerText || text, at: new Date().toISOString() });
      if (typeof logEvent === "function") logEvent("chat_message", { role, text: (content.textContent || text).slice(0, 3000) });
      scheduleConversationSave(conversationState);
    }
  }

  let identityStep = "relationship";
  let currentTranscript = [];
  const createConversationState = (transcript) => ({
    transcript,
    savedCount: 0,
    idempotencyKey: null,
    pendingSave: null,
    inFlight: null,
    saveTimer: null,
    retryTimer: null,
    saveQueued: false
  });
  let conversationState = createConversationState(currentTranscript);
  const CONVERSATION_IDLE_MS = 60 * 1000;
  const CONVERSATION_RETRY_MS = 15 * 1000;
  let visitorContext = { name: "", relationship: "", category: "unknown" };

  function addChoices(items) {
    const wrap = document.createElement("div");
    wrap.className = "visitor-choice-row";
    items.forEach(item => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "visitor-choice";
      button.textContent = item.label;
      button.addEventListener("click", () => {
        logEvent("choice", { choice: item.label, category: visitorContext.category || relationshipKey(visitorContext.relationship) });
        const value = String(item.value || "").trim();
        const relationshipChoice = /^(family|friend|colleague|work connection|recruiter|recruiter \/ hiring|just exploring)$/i.test(value);
        const occasionChoice = /^(birthday|sarthakBirthday|special|casual)$/i.test(value);
        if (relationshipChoice && identityStep === "relationship") {
          addMessage(item.label, "user");
          showTyping();
          setTimeout(() => {
            const typing = chatMessages.querySelector(".typing-row"); if (typing) typing.remove();
            handleVisitorChoice(value);
          }, 380);
          return;
        }
        if (occasionChoice && identityStep === "occasion") {
          addMessage(item.label, "user");
          showTyping();
          setTimeout(() => {
            const typing = chatMessages.querySelector(".typing-row"); if (typing) typing.remove();
            handleVisitorChoice(value);
          }, 380);
          return;
        }
        // Every informational suggestion must use the same answer pipeline as typed questions.
        sendWithTyping(item.value);
      });
      wrap.appendChild(button);
    });
    chatMessages.appendChild(wrap);
    chatMessages.scrollTop = chatMessages.scrollHeight;
  }

  function chooseRandom(items, fallback) {
    const list = Array.isArray(items) && items.length ? items : [fallback];
    return list[Math.floor(Math.random() * list.length)];
  }

  function relationshipKey(value) {
    const text = String(value || "").toLowerCase();
    if (/family|sister|brother|sibling|son|daughter|mom|mother|mummy|dad|daddy|father|parent|cousin|relative|wife|husband|aunt|uncle|grandma|grandmother|grandpa|grandfather/.test(text)) return "family";
    if (/friend|buddy|bestie|mate|girlfriend|boyfriend|partner/.test(text)) return "friend";
    if (/colleague|coworker|team|office|manager|mentor|teacher/.test(text)) return "colleague";
    if (/work|client|customer|recruiter|professional/.test(text)) return "work";
    return "other";
  }

  function askRelationship() {
    identityStep = "relationship";
    addMessage("First, who's visiting today? You can tell me naturally - like ‘I'm Sarthak's sister’ - or pick one below. 😊");
    addChoices([
      { label: "Family 💛", value: "Family" },
      { label: "Friend 😄", value: "Friend" },
      { label: "Colleague 🤝", value: "Colleague" },
      { label: "Recruiter / Hiring 🚀", value: "Recruiter" },
      { label: "Just exploring ✨", value: "Just exploring" }
    ]);
  }

  function askVisitorName() {
    identityStep = "name";
    addMessage(`Lovely. What should I call you? Just your first name is perfect. 👋`);
  }

  function askOccasion() {
    identityStep = "occasion";
    addMessage(`Nice to meet you, ${visitorContext.name}! One more thing - is there a reason you're dropping by, or should I surprise you?`);
    addChoices([
      { label: "Just dropping by 👋", value: "casual" },
      { label: "It's my birthday 🎂", value: "birthday" },
      { label: "It's Sarthak's birthday 🎉", value: "sarthakBirthday" },
      { label: "A special occasion ✨", value: "special" },
      { label: "Surprise me 🎁", value: "casual" }
    ]);
  }

  function handleVisitorChoice(value) {
    if (identityStep === "relationship") {
      visitorContext.relationship = value;
      visitorContext.category = /recruiter/i.test(value) ? "recruiter" : relationshipKey(value);
      logEvent("visitor_identified", { relationship: visitorContext.relationship, category: visitorContext.category });
      askVisitorName();
      return;
    }
    if (identityStep === "occasion") {
      const experience = data.visitorExperience || {};
      const relationship = relationshipKey(visitorContext.relationship);
      const general = chooseRandom(experience.surprises?.[relationship] || experience.surprises?.other, "Welcome! Make yourself at home. ✨");
      let occasion = "";
      if (value === "birthday") { occasion = chooseRandom(experience.birthday, "Happy birthday! Wishing you a wonderful year ahead. 🎂"); celebrateBirthday(); }
      else if (value === "sarthakBirthday") { occasion = chooseRandom(experience.sarthakBirthday, "It's Sarthak's birthday - send him your wishes! 🎉"); celebrateBirthday(); }
      else if (value === "special") occasion = chooseRandom(experience.special, "Wishing you a lovely special occasion. ✨");
      else occasion = chooseRandom(experience.casual, "No occasion needed - enjoy exploring! 🌱");
      identityStep = "ready";
      sessionStorage.setItem("sj-identity-known", "yes");
      addMessage(`${general}\n\n${occasion}\n\nNow, what would you like to explore about Sarthak?`);
      addChoices([
        { label: "His story & journey", value: "Tell me about Sarthak" },
        { label: "Projects & ideas", value: "What has Sarthak built?" },
        { label: "Play a mini game 🎮", value: "Show me something fun" }
      ]);
    }
  }

  function relationFromText(text) {
    const match = text.match(/\b(father|dad|daddy|mother|mom|mummy|parent|sister|brother|sibling|son|daughter|wife|husband|cousin|aunt|uncle|grandma|grandmother|grandpa|grandfather|friend|bestie|buddy|girlfriend|boyfriend|partner|colleague|coworker|manager|recruiter|hr|talent acquisition|client|customer|teacher|mentor)\b/i);
    return match ? match[1] : "";
  }
  function inlineVisitorName(text) {
    let m = text.match(/(?:my name is|call me|this is)\s+([A-Z][a-z]{1,25})/i);
    if (!m) m = text.match(/,\s*([A-Z][a-z]{1,25})\s*$/);
    if (!m) {
      const trimmed = text.trim();
      if (/^(?:i am|i'm)\s+(?:his|her|sarthak'?s)\s+/i.test(trimmed)) return "";
      if (/^(?:i am|i'm|this is)\s+([A-Z][a-z]{1,25})$/i.test(trimmed) && !relationFromText(trimmed)) m = trimmed.match(/(?:i am|i'm|this is)\s+([A-Z][a-z]{1,25})/i);
    }
    return m ? m[1] : "";
  }
  function beginRecruiterFlow() {
    visitorContext.category = "recruiter";
    identityStep = "recruiter-company";
    addMessage("Great to meet you. Which company or organisation are you hiring for?");
  }
  function safeLink(text, href) {
    return `<a href="${href}" target="_blank" rel="noopener">${text}</a>`;
  }
  function addSuggestions(items) {
    addChoices(items.map(x => ({label:x, value:x})));
  }
  function profileSummary() {
    const person = data.personality || {};
    const hobbies = Array.isArray(data.hobbies) ? data.hobbies : [];
    const interests = Array.isArray(data.interests) ? data.interests : [];
    const education = Array.isArray(data.education) ? data.education : [];
    const traits = Array.isArray(person.traits) ? person.traits : (data.strengths || []);
    const experience = Array.isArray(data.experience) ? data.experience : [];
    const schoolAccounts = "65+ school accounts across multiple Indian states";
    const educationText = education.map(item => item.qualification).join(" · ");
    const hobbyLabels = hobbies.map(item => item.split(":")[0]);
    const interestLabels = interests.slice(0, 4);
    return `<article class="luma-intro-card">
      <div class="intro-eyebrow">A LITTLE ABOUT THE PERSON BEHIND THE PROFILE</div>
      <h3>Meet <span>${escapeHTML(data.name || "Sarthak Jain")}</span></h3>
      <p class="intro-lead">${escapeHTML(person.introduction || "Curious, hands-on and always learning, Sarthak enjoys understanding people, exploring technology and building useful things.")}</p>
      <section class="intro-chapter">
        <div class="intro-chapter-label"><span>01</span> THE PERSON</div>
        <p>He is someone who likes to stay curious and keep moving. Whether he is at the gym, playing a game, experimenting with an app idea or exploring a new tool, he enjoys the process of learning by doing. He is drawn to things that challenge him, help him improve or let him create something useful.</p>
        <div class="intro-traits">${traits.map((item,index)=>`<div class="intro-trait"><i>${String(index+1).padStart(2,"0")}</i><span>${escapeHTML(item)}</span></div>`).join("")}</div>
        ${hobbyLabels.length ? `<div class="intro-tags">${hobbyLabels.map(item=>`<span>${escapeHTML(item)}</span>`).join("")}</div>` : ""}
      </section>
      <section class="intro-chapter">
        <div class="intro-chapter-label"><span>02</span> THE PROFESSIONAL</div>
        <p>Sarthak works at the intersection of customers, business needs and technology. His experience includes managing ${schoolAccounts}, supporting onboarding, training, engagement, product adoption and issue resolution, and building relationships with institutional stakeholders.</p>
        <ul class="intro-facts">
          <li><b>Customer Success & Account Management:</b> managed a portfolio of 65+ school accounts, supporting adoption and ongoing relationships.</li>
          <li><b>Enterprise technology:</b> product-consulting exposure at Cvent, alongside cloud and cybersecurity experience.</li>
          <li><b>Business development:</b> currently works on institutional relationships, understanding requirements and shaping relevant solutions.</li>
          <li><b>Education:</b> ${escapeHTML(educationText || "MCA with a BCA foundation in Cloud Technology and Internet Security")}.</li>
        </ul>
        <div class="intro-direction"><b>Where he wants to go</b><p>To build a long-term career in Account Management and Customer Success, combining technical understanding with communication, problem-solving and technology-focused client relationships.</p></div>
      </section>
      <section class="intro-chapter intro-curiosity">
        <div class="intro-chapter-label"><span>03</span> WHAT KEEPS HIM CURIOUS</div>
        <p>Outside the day-to-day, he enjoys building apps and exploring ideas. Current areas of curiosity include:</p>
        <div class="intro-tags">${interestLabels.map(item=>`<span>${escapeHTML(item)}</span>`).join("")}</div>
      </section>
      <div class="intro-signoff">A people person with a technical lens, a builder’s mindset and plenty still to explore.</div>
    </article>`;
  }
  function normalizeQuestion(question) {
    let text=String(question||"").toLowerCase().trim();
    [[/\bcarrer\b/g,"career"],[/\bcarear\b/g,"career"],[/\bintrests?\b/g,"interests"],[/\binterset(s)?\b/g,"interest$1"],[/\bprojetcs?\b/g,"projects"],[/\btecnical\b/g,"technical"],[/\btecnology\b/g,"technology"],[/\brecoginition\b/g,"recognition"],[/\bhobbys\b/g,"hobbies"],[/\bgmaing\b/g,"gaming"],[/\bgaiming\b/g,"gaming"],[/\bpicutre\b/g,"picture"],[/\bpictur\b/g,"picture"],[/\bale\b/g,"alive"],[/\brecuiter\b/g,"recruiter"],[/\bexperiance\b/g,"experience"],[/\bmanagment\b/g,"management"],[/\bteck\b/g,"tech"],[/\bappss\b/g,"apps"]].forEach(([p,v])=>text=text.replace(p,v));
    return text;
  }

  function answerFromProfile(question) {
    const q = normalizeQuestion(question);
    const list = (items, mapper) => (items || []).map(mapper).join("\n\n");

    // Playful personal-life replies: keep the status honest and never invent a portrait.
    if (/(relationship status|is he single|is sarthak single|single or committed|does he have a girlfriend|does he have a boyfriend|is he dating|who is he dating|girlfriend|boyfriend|dating life)/.test(q)) {
      return '<div class="luma-status-card"><span class="luma-status-orbit">♥</span><div class="luma-status-kicker">LUMA\'S OFFICIAL UPDATE</div><h3>Currently: <span>SINGLE.</span></h3><p>No plot twist, no secret relationship reveal. Sarthak is single, keeping life interesting, building his next chapter and making room for the right people and opportunities.</p><small>Relationship forecast: focused on growth, open to serendipity. ✨</small></div>';
    }

    if (/(show.*(photo|picture|pic|image)|send.*(photo|picture|pic|image)|sarthak.*(photo|picture|pic|image)|what does he look like|see sarthak|can i see (his|a) (photo|picture|pic|image)|his photo|his picture)/.test(q)) {
      return '<div class="luma-photo-card"><div class="luma-photo-frame"><div class="luma-photo-orbit"></div><div class="luma-photo-avatar">SJ</div><span class="luma-photo-stamp">PORTRAIT REQUEST</span></div><div class="luma-photo-copy"><b>Photo mission received.</b><p>I don’t have a verified portrait of Sarthak uploaded to this portfolio yet, so I won’t pass off a random image as him. Want the real profile? Find him on LinkedIn.</p><a class="luma-photo-link" href="https://www.linkedin.com/in/jainsarthak02/" target="_blank" rel="noopener">Meet Sarthak on LinkedIn ↗</a></div></div>';
    }

    if (/\b(luma|meaning|name.*mean|what can you do)\b/.test(q)) {
      return "I’m LUMA, your guide to Sarthak’s work, ideas and experience.\n\n• LUMA is a name associated with light and illumination.\n• Its idea is conceptually connected with Sanskrit प्रकाश (prakāśa), meaning light or illumination. LUMA itself is not a Sanskrit word.\n• I can explain his career, education, projects, skills, research, recognition and ways to contact him.\n• I can also guide you to the Play Lab and tailor the conversation for family, friends or recruiters.\n\nI use the information in this portfolio. If something is not documented, I’ll say so rather than invent an answer.";
    }

    if (/(30.?second|quick intro|short intro|summari[sz]e.*experience)/.test(q)) {
      return profileSummary();
    }

    if (/(birthday|born)/.test(q)) {
      const now = new Date();
      const birthday = new Date(now.getFullYear(), 6, 24);
      if (now > birthday) birthday.setFullYear(now.getFullYear() + 1);
      return `Sarthak’s birthday is 24 July. ${birthday.getFullYear() === now.getFullYear() ? "His birthday is coming up" : "His next birthday is"} ${birthday.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}.`;
    }

    if (/(resume|cv)/.test(q)) {
      const resume = data.resume || "Sarthak-Jain-Resume.pdf";
      return `Sarthak’s resume is available here:\n• <a href="${resume}" target="_blank" rel="noopener">Open resume in a new tab</a>\n• <a href="${resume}" download>Download resume</a>`;
    }

    if (/(contact|linkedin|connect|email|phone|call|reach)/.test(q)) {
      return `The easiest ways to reach Sarthak:\n• Email: <a href="mailto:${data.email}">${data.email}</a>\n• LinkedIn: <a href="${data.linkedin}" target="_blank" rel="noopener">View LinkedIn profile</a>\n• Phone: <a href="tel:${(data.phone || "").replace(/[^\d+]/g, "")}">${data.phone}</a>\n• Resume: <a href="${data.resume || "Sarthak-Jain-Resume.pdf"}" target="_blank" rel="noopener">Open resume</a>`;
    }

    if (/(play|mini game|game|play lab)/.test(q)) {
      return "Welcome to the Play Lab:\n• <a href=\"#reactionStart\">Reaction Sprint</a> - test your reflexes\n• <a href=\"#memoryStart\">Neon Sequence</a> - remember and repeat the light pattern\n• <a href=\"#wordScramble\">Word Flip</a> - solve a timed vocabulary scramble\n• <a href=\"#journeyScenario\">Customer Journey Rescue</a> - make customer-success decisions";
    }

    if (/(vocal.?split|vocal separator|vocal separation|separate vocals|remove vocals|remove the vocals|instrumental track|karaoke track|acapella|a cappella|audio separator)/.test(q)) {
      const href = vocalSplitHref("luma");
      if (href) return `Absolutely. Sarthak built VocalSplit AI, a standalone audio workspace for separating vocals and accompaniment, previewing stems and exporting audio. <a href="${escapeAttr(href)}" target="_blank" rel="noopener noreferrer" data-vocalsplit-launch="luma">Open VocalSplit AI in a new tab ↗</a>`;
      return "Sarthak has built VocalSplit AI using FastAPI and Demucs. The complete standalone app is being prepared for public hosting, so its launch link is not live yet. Once deployed, you’ll be able to open it here in a new tab.";
    }

    if (/(technical project|projects|project|idea|built|made|created|research|paper|ieee|gesture|gmail|prototype|controller|voice assistant)/.test(q)) {
      const projects = data.projects || [];
      const selected = /sentiment|ieee|research|publication/.test(q)
        ? projects.filter(x => /sentiment|ieee|research/i.test(`${x.title} ${x.type}`))
        : /gesture|controller|computer vision/.test(q)
          ? projects.filter(x => /gesture|controller/i.test(`${x.title} ${x.description}`))
          : /voice|gmail|mail/.test(q)
            ? projects.filter(x => /voice|gmail/i.test(`${x.title} ${x.description}`))
            : projects;
      if (!selected.length) return "I don’t have a separate, verified project entry matching that exact description. The documented projects include the IEEE Xplore sentiment-analysis research, Gesture-Based Media Controller, Voice-Gmail Assistant and Startup Business Plan.";
      return "Sarthak’s documented projects and research:\n\n" + list(selected, x => `• ${x.title}${x.type ? ` (${x.type})` : ""}\n${x.description}${x.link ? `\n${safeLink(x.action || "Read more", x.link)}` : ""}`);
    }

    if (/(education|degree|study|college|mca|bca|school)/.test(q)) {
      return "Education:\n\n" + list(data.education, x => `• ${x.qualification}\n  ${x.institution} · ${x.dates}`);
    }

    // Direct personal-interest and hobby questions should never fall through to a generic answer.
    if (/(current interests?|what is he interested in|what does he like|what is he into|areas? he follows|what is he exploring|what is he learning|what is sarthak (building|learning|exploring)|what is he building|what is he learning now)/.test(q)) {
      const interests = Array.isArray(data.interests) ? data.interests : [];
      return "Here’s what Sarthak is currently interested in and exploring, based on the portfolio:\n\n" +
        (interests.length ? interests.map(x => `• ${x}`).join("\n") : "• His current interests have not been added to the profile yet.") +
        "\n\nThese connect with his longer-term direction in Account Management, Customer Success and technology-focused client relationships.";
    }

    if (/(does sarthak go to the gym|does he go to the gym|is he into fitness|does he work out|gym|fitness routine)/.test(q)) return "Yes. Gym and fitness are among Sarthak’s personal interests. He enjoys staying active, building consistency and working towards his fitness goals. 💪";
    if (/(is he into gaming|does he game|does sarthak play games|gaming|video games)/.test(q)) return "Yes, Sarthak enjoys gaming, especially interactive, strategic and immersive experiences. 🎮";
    if (/(does he build apps|does sarthak build apps|has he made apps|app development|building apps|does he code)/.test(q)) return "Yes. Sarthak enjoys turning ideas into digital products and experimenting with app development. His hands-on interests include AI and automation and technologies such as Next.js, Supabase, Node.js and Python. 🚀";

    if ((/\bhobb(y|ies)\b|what does he do for fun|free.?time|outside work|weekend activities|pastimes|what does he enjoy|what does he do outside work/.test(q))) {
      const hobbies = Array.isArray(data.hobbies) ? data.hobbies : [];
      return "Sarthak’s interests go beyond work. He enjoys a mix of fitness, gaming and hands-on technology:\n\n" +
        (hobbies.length ? hobbies.map(x => `• ${x}`).join("\n") : "• His personal hobbies have not been added to the profile yet.") +
        "\n\nHe likes learning by doing, whether that means working towards a fitness goal, exploring a game or turning a new app idea into something people can use.";
    }

    if (/(recognition|award|achievement|publication|certification|course|training|what has he learned)/.test(q)) {
      return "Recognition and learning:\n• Rising Star Award, GoSharpener (2024–25)\n• Unstoppable Award, GoSharpener (2025–26)\n• Research paper presented at INDIACom 2025 and published on IEEE Xplore\n• McKinsey.org Forward Program\n• Career Essentials in Generative AI (Microsoft/LinkedIn)\n• Oracle Cloud, Google Cloud, AWS and data-focused learning\n• Continued learning in AI, automation, cloud, cybersecurity and SaaS";
    }

    if (/(skill|strength|different|capabilit|good at|what makes)/.test(q)) {
      return "Sarthak’s strengths:\n" + (data.strengths || []).map(x => `• ${x}`).join("\n") +
        "\n• Customer onboarding, adoption and engagement\n• Stakeholder communication and relationship management\n• Cross-functional coordination and issue resolution\n• Technical foundations in SaaS, cloud and cybersecurity\n\nHis differentiator is the combination of customer-facing experience and a technology-oriented education.";
    }

    if (/(is he alive|is sarthak alive|still alive)/.test(q)) {
      return "As far as this portfolio goes, Sarthak is very much the person this page is introducing! 😄 I can’t verify anyone’s real-time status, but you’ve reached his portfolio and LUMA is here to answer questions about the information he has shared.";
    }

    if (/(what kind of person|his personality|describe him personally|what is he like|his nature)/.test(q)) {
      return "Based on how Sarthak describes his approach, he values:\n• Clear communication and empathy\n• Learning and continuous improvement\n• Systems thinking and practical problem-solving\n• Building useful things rather than only discussing ideas\n\nThat’s a profile-based picture of his working style, not a claim about every part of his personal life.";
    }

    if (/(interest|explor|what is he building|what is sarthak building)/.test(q)) {
      return "Sarthak’s current areas of exploration:\n" + (data.interests || []).map(x => `• ${x}`).join("\n") +
        "\n\nHis longer-term direction is Account Management, Customer Success and technology-focused client relationships.";
    }

    if (/(role|position|hire|suitable|career fit|job fit|what jobs|which roles|recruit)/.test(q)) {
      return "Based on the experience documented here, relevant role directions include:\n• Account Manager / Key Account Manager\n• Customer Success Manager / Customer Success Executive\n• Client Success or Customer Experience roles\n• SaaS Customer Success and Implementation roles\n• Associate Product Consultant or Solutions Consulting roles\n\nSarthak is particularly interested in roles focused on existing customer relationships, adoption, stakeholder management and customer outcomes. This is a profile-based fit, not a claim about a specific vacancy.";
    }

    const specificExperience = (data.experience || []).find(x =>
      q.includes(String(x.company || "").toLowerCase()) ||
      q.includes(String(x.role || "").toLowerCase())
    );
    if (specificExperience) {
      return `${specificExperience.role} · ${specificExperience.company} (${specificExperience.dates})\n${specificExperience.detail}\n\nKey responsibilities:\n${(specificExperience.highlights || []).map(x => `• ${x}`).join("\n")}`;
    }

    if (/(his story|sarthak.?s story|story and journey|story & journey|personal journey|tell me about sarthak.?s journey|how did he get here)/.test(q) && !/professional journey|work history/.test(q)) {
      return `<article class="luma-story-card">
        <div class="story-kicker">A STORY OF CURIOSITY, PEOPLE & BUILDING</div>
        <h3>More than a job title.<br><span>A journey still unfolding.</span></h3>
        <p class="story-opening">Sarthak’s path brings together two things that continue to shape him: curiosity about technology and an interest in understanding people and the problems they need solved.</p>
        <div class="story-chapters">
          <section class="story-chapter"><b>01 · THE CURIOSITY</b><p>He began building his foundation through a BCA focused on Cloud Technology and Internet Security, followed by an MCA. That gave him a technical lens through which to understand systems, digital products and security.</p></section>
          <section class="story-chapter"><b>02 · LEARNING BY DOING</b><p>Early experiences across startup planning, cloud and cybersecurity introduced him to different ways technology and business problems are approached, including Azure exposure and vulnerability assessment work.</p></section>
          <section class="story-chapter"><b>03 · PEOPLE MEET TECHNOLOGY</b><p>At Cvent, he gained product-consulting exposure in an enterprise event-technology environment. At GoSharpener, he moved deeper into customer relationships, managing 65+ school accounts and supporting onboarding, adoption, engagement and issue resolution.</p></section>
          <section class="story-chapter"><b>04 · WHAT COMES NEXT</b><p>Today, his experience also includes business development and institutional relationships. His longer-term direction is clear: Account Management, Customer Success and technology-focused client relationships where he can combine communication, problem-solving and technical understanding.</p></section>
        </div>
        <div class="story-signoff">Still learning. Still building. Still becoming.</div>
      </article>`;
    }

    if (/(experience|career|journey|story|work history|job|company)/.test(q)) {
      return "Sarthak’s professional journey:\n\n" + list(data.experience, x =>
        `• ${x.role} · ${x.company} (${x.dates})\n${x.detail}\n${(x.highlights || []).map(h => `  - ${h}`).join("\n")}`
      );
    }

    if (/(who|introduc|about|profile|tell me about sarthak|what does.*do|currently doing)/.test(q)) {
      return profileSummary();
    }

    if (/(hello|hi|hey|namaste|good morning|good afternoon|good evening)/.test(q)) {
      return `Hello${visitorContext.name ? `, ${visitorContext.name}` : ""}! Welcome. What would you like to explore?\n• Sarthak’s story and professional journey\n• Customer Success and Account Management experience\n• Technical projects and research\n• Education, skills and recognition\n• Contact details and resume\n• The Play Lab`;
    }
    return null;
  }

  function followUpSuggestions(question) {
    const q=normalizeQuestion(question);
    if (/(his story|story.*journey|journey.*story|personal journey)/.test(q)) return [{label:"His professional journey",value:"Walk me through Sarthak’s professional journey"},{label:"Projects that shaped his path",value:"Show me Sarthak’s documented projects and research"},{label:"What he enjoys outside work",value:"What are Sarthak’s hobbies?"}];
    if (/(project|built|app|technical|technology|code)/.test(q)) return [{label:"Explore his app ideas",value:"Tell me about Sarthak’s app ideas"},{label:"Ask about his tech stack",value:"Which technologies does Sarthak use?"},{label:"See his professional journey",value:"Walk me through Sarthak’s professional journey"}];
    if (/(interest|learning|explor|building now)/.test(q)) return [{label:"His hobbies",value:"What are Sarthak’s hobbies?"},{label:"Gym & fitness",value:"Does Sarthak go to the gym?"},{label:"Apps he builds",value:"Does he build apps?"}];
    if (/(hobb|gym|fitness|gaming|single|relationship|picture|photo)/.test(q)) return [{label:"His current interests",value:"What are Sarthak’s current interests?"},{label:"Projects & ideas",value:"What has Sarthak built?"},{label:"Can I see his picture?",value:"Can I see his picture?"}];
    if (/(career|journey|experience|account management|customer success)/.test(q)) return [{label:"Technical projects",value:"Tell me about Sarthak’s technical projects"},{label:"Career direction",value:"What roles is Sarthak targeting?"},{label:"Contact Sarthak",value:"Contact Sarthak"}];
    if (/(game|play lab|mini game|fun)/.test(q)) return [{label:"Reaction Sprint",value:"Play Reaction Sprint"},{label:"Neon Sequence",value:"Play Neon Sequence"},{label:"Word Flip",value:"Play Word Flip"}];
    return [{label:"His story & journey",value:"Tell me Sarthak’s story and personal journey"},{label:"Projects & ideas",value:"Show me Sarthak’s projects and ideas"},{label:"Current interests",value:"What are Sarthak’s current interests?"}];
  }

  async function answerPrompt(question) {
    if (identityStep === "relationship" && relationFromText(question) && inlineVisitorName(question)) visitorContext.name = inlineVisitorName(question);
    addMessage(question, "user");
    chatInput.value = "";
    const lower = normalizeQuestion(question);

    if (/\b(i am sarthak|i'm sarthak|sarthak here|this is sarthak|owner)\b/.test(lower)) {
      identityStep = "ready";
      addMessage("Welcome back. Your private Owner Studio is available through its separate secure login.");
      return;
    }

    if (identityStep === "relationship") {
      const relation = relationFromText(question);
      const name = inlineVisitorName(question);
      if (relation) {
        visitorContext.relationship = relation;
        visitorContext.category = /recruiter|hr|talent acquisition/i.test(relation) ? "recruiter" : relationshipKey(relation);
        if (name && !relationFromText(name)) visitorContext.name = name;
        logEvent("visitor_identified", { relationship: relation, name: visitorContext.name || "" });
        if (visitorContext.name) {
          if (visitorContext.category === "recruiter" || visitorContext.category === "work") beginRecruiterFlow();
          else askOccasion();
        } else {
          identityStep = "name";
          addMessage(`A ${relation.toLowerCase()}! Lovely. What’s your name so I can address you properly?`);
        }
      } else if (/^(family|friend|colleague|work connection|just exploring)$/i.test(question.trim())) {
        visitorContext.relationship = question.trim();
        visitorContext.category = /recruiter/i.test(question) ? "recruiter" : relationshipKey(question);
        identityStep = "name";
        addMessage("Thanks for dropping by. What should I call you?");
      } else if (/(who|introduc|about|profile|experience|career|journey|project|built|education|degree|skill|strength|interest|learning|contact|linkedin|email|phone|resume|cv|luma|meaning|game|play|fun|recognition|award|role|position|hire|birthday|single|hobb|photo|picture|gym|gaming|apps|alive)/i.test(question)) {
        visitorContext.relationship = "Visitor";
        visitorContext.category = "other";
        identityStep = "ready";
      } else {
        addMessage("I’m not quite sure how you’re connected to Sarthak. You can say “I’m his father”, “I’m a friend”, “I’m a recruiter”, or choose a category below.");
        addChoices([{label:"Family",value:"Family"},{label:"Friend",value:"Friend"},{label:"Colleague",value:"Colleague"},{label:"Recruiter / Hiring",value:"Recruiter"},{label:"Just exploring",value:"Just exploring"}]);
        return;
      }
    }

    if (identityStep === "name") {
      const visitor = question.trim().replace(/[<>]/g, "").replace(/^(my name is|i am|i'm|call me)\s+/i,"").slice(0, 40);
      if (!visitor) { addMessage("Please enter a first name so I know how to address you."); return; }
      visitorContext.name = visitor;
      logEvent("visitor_name", { name: visitor, relationship: visitorContext.relationship });
      if (visitorContext.category === "recruiter" || visitorContext.category === "work") beginRecruiterFlow();
      else askOccasion();
      return;
    }

    if (identityStep === "occasion") {
      const occasion = /birthday|born today|my bday/.test(lower) ? "birthday"
        : /sarthak.*birthday|birthday.*sarthak/.test(lower) ? "sarthakBirthday"
        : /special|anniversary|celebrat/.test(lower) ? "special" : "casual";
      handleVisitorChoice(occasion);
      return;
    }

    if (identityStep === "recruiter-company") {
      visitorContext.company = question.trim().slice(0,120);
      identityStep = "recruiter-role";
      addMessage(`Thanks, ${visitorContext.name || "there"}. Which role or position are you hiring for?`);
      return;
    }
    if (identityStep === "recruiter-role") {
      visitorContext.role = question.trim().slice(0,120);
      identityStep = "ready";
      logEvent("recruiter_lead", { name: visitorContext.name, relationship: visitorContext.relationship, company: visitorContext.company, role: visitorContext.role, capturedAt: new Date().toISOString(), status: "completed" });
      addMessage(`Thanks for sharing. Here’s a concise overview relevant to ${visitorContext.role} at ${visitorContext.company}:\n• Managed 65+ school accounts across multiple states\n• Customer onboarding, adoption, engagement and retention\n• Senior stakeholder and cross-functional coordination\n• MCA with cloud, cybersecurity and enterprise SaaS foundations\n\nConnect with Sarthak:\n• <a href="mailto:${data.email}">Email Sarthak</a>\n• <a href="${data.linkedin}" target="_blank" rel="noopener">LinkedIn</a>\n• <a href="${data.resume || "Sarthak-Jain-Resume.pdf"}" target="_blank" rel="noopener">Open resume</a>`, "assistant", true);
      addChoices([{label:"Professional journey",value:"Tell me about Sarthak’s professional journey"},{label:"Relevant projects",value:"Show me Sarthak’s documented projects and research"},{label:"Contact Sarthak",value:"How can I contact Sarthak?"}]);
      return;
    }


    const q = lower;
    if (/(recruit|hiring|talent acquisition|job opportunity|interview|candidate|hr manager)/.test(q)) {
      visitorContext.category = "recruiter";
      if (!visitorContext.name) {
        identityStep = "name";
        visitorContext.relationship = "Recruiter";
        addMessage("I can tailor this for a hiring conversation. First, what’s your name?");
      } else beginRecruiterFlow();
      return;
    }

    const API_ENDPOINT = "";
    if (API_ENDPOINT) {
      try {
        const response = await fetch(API_ENDPOINT, {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({message:question,visitor:visitorContext})});
        if (!response.ok) throw new Error("Assistant unavailable");
        const result = await response.json();
        addMessage(result.reply || "I couldn’t prepare a response just now.");
        return;
      } catch (error) { addMessage("The live assistant is unavailable right now. I can still help with the verified information in this portfolio."); }
    }

    const reply = answerFromProfile(question);
    if (reply) {
      addMessage(reply, "assistant", /<(a|div|b|strong|article|section)\s/i.test(reply));
      addChoices(followUpSuggestions(question));
    } else {
      addMessage("I don’t have a verified answer for that in Sarthak’s portfolio, and I don’t want to guess. You could ask me about:\n• His customer success and account management experience\n• His education and technical foundation\n• Projects and research\n• Recognition and learning\n• Contact details or resume\n• The Play Lab");
    }
  }

  function sendWithTyping(question) {
    if (!question) return;
    showTyping();
    setTimeout(() => {
      const latest = chatMessages.querySelector(".typing-row");
      if (latest) latest.remove();
      answerPrompt(question);
    }, 420);
  }
  chatForm.addEventListener("submit", event => {
    event.preventDefault();
    const question = chatInput.value.trim();
    if (question) sendWithTyping(question);
  });
  prompts.forEach(button => button.addEventListener("click", () => sendWithTyping(button.dataset.prompt)));
  $("#clearChat").addEventListener("click", () => {
    finishSession();
    chatMessages.innerHTML = "";
    currentSessionId = `session-${Date.now()}`;
    currentTranscript = [];
    conversationState = createConversationState(currentTranscript);
    window.__sjSessionSent = false;
    visitorContext = { name: "", relationship: "", category: "unknown" };
    identityStep = "relationship";
    addMessage("A fresh conversation. Who’s visiting today? You can tell me your relationship or choose below.");
    addChoices([
      { label: "Family 💛", value: "Family" },
      { label: "Friend 😄", value: "Friend" },
      { label: "Colleague 🤝", value: "Colleague" },
      { label: "Recruiter / Hiring 🚀", value: "Recruiter" },
      { label: "Just exploring ✨", value: "Just exploring" }
    ]);
  });

  // Public-site event bridge. No private dashboard or owner password is shipped to GitHub Pages.
  const currentCategory = () => visitorContext.category && visitorContext.category !== "unknown" ? visitorContext.category : relationshipKey(visitorContext.relationship);
  function logEvent(type, details={}) {
    if (window.SJOwnerBridge) window.SJOwnerBridge.track({
      event_type: ({visit:"page_view",chat_session_saved:"chat_session_saved",recruiter_lead:"recruiter_lead"})[type] || type,
      category: currentCategory(), visitor_name: visitorContext.name || null,
      relationship: visitorContext.relationship || "Unknown", session_id: currentSessionId,
      page_path: location.pathname, details
    });
  }
  function makeIdempotencyKey() {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
      return window.crypto.randomUUID();
    }
    const bytes = new Uint8Array(16);
    window.crypto.getRandomValues(bytes);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = [...bytes].map(value => value.toString(16).padStart(2, "0")).join("");
    return `${hex.slice(0,8)}-${hex.slice(8,12)}-${hex.slice(12,16)}-${hex.slice(16,20)}-${hex.slice(20)}`;
  }

  function scheduleConversationSave(state = conversationState, delay = CONVERSATION_IDLE_MS) {
    if (!state || !state.transcript.length || !window.SJOwnerBridge ||
        (typeof window.SJOwnerBridge.hasConsent === "function" && !window.SJOwnerBridge.hasConsent())) return;
    clearTimeout(state.saveTimer);
    clearTimeout(state.retryTimer);
    state.saveTimer = window.setTimeout(() => {
      void finishSession(state);
    }, delay);
  }

  async function finishSession(state = conversationState) {
    if (!state || state.savedCount >= state.transcript.length) return true;
    if (!window.SJOwnerBridge || typeof window.SJOwnerBridge.saveConversation !== "function") return false;
    if (typeof window.SJOwnerBridge.hasConsent === "function" && !window.SJOwnerBridge.hasConsent()) return false;

    if (state.inFlight) {
      state.saveQueued = true;
      return state.inFlight;
    }

    if (!state.pendingSave) {
      const startIndex = state.savedCount;
      const endIndex = state.transcript.length;
      const transcriptSnapshot = state.transcript.slice(startIndex, endIndex);
      if (!transcriptSnapshot.length) return true;

      // Freeze each payload while it is being retried. A UUID must never be
      // reused with a changed transcript, even if the visitor keeps chatting.
      if (!state.idempotencyKey) state.idempotencyKey = makeIdempotencyKey();
      const questions = transcriptSnapshot.filter(item => item.role === "user").map(item => item.text);
      const summary = questions.slice(0, 4).map(question => `• ${question}`).join("\\n").slice(0, 520) || "Portfolio visit";
      state.pendingSave = {
        endIndex,
        payload: {
          visitor_name: visitorContext.name || "Guest",
          relationship: visitorContext.relationship || "Unknown",
          summary,
          transcript: transcriptSnapshot,
          idempotency_key: state.idempotencyKey
        }
      };
    }

    const pending = state.pendingSave;
    state.inFlight = (async () => {
      let saved = false;
      try {
        saved = await window.SJOwnerBridge.saveConversation(pending.payload);
      } catch (error) {
        console.warn("Conversation save failed; it will be retried.", error);
      }

      if (saved === true) {
        state.savedCount = pending.endIndex;
        state.idempotencyKey = null;
        state.pendingSave = null;
        window.__sjSessionSent = state === conversationState && state.savedCount >= state.transcript.length;
        logEvent("chat_session_saved", { messageCount: pending.payload.transcript.length });
      } else {
        console.warn("LUMA conversation was not confirmed as saved. A retry is scheduled.");
        clearTimeout(state.retryTimer);
        state.retryTimer = window.setTimeout(() => {
          void finishSession(state);
        }, CONVERSATION_RETRY_MS);
      }
      return saved === true;
    })();

    try {
      return await state.inFlight;
    } finally {
      state.inFlight = null;
      if (state.saveQueued) {
        state.saveQueued = false;
        if (state.savedCount < state.transcript.length) void finishSession(state);
      }
    }
  }

  window.addEventListener("pagehide", () => {
    clearTimeout(conversationState.saveTimer);
    clearTimeout(conversationState.retryTimer);
    void finishSession(conversationState);
  });
  function logVisit(){
    if (!sessionStorage.getItem("sj-visit-recorded")) {
      logEvent("visit",{path:location.pathname,referrer:document.referrer||"direct"});
      sessionStorage.setItem("sj-visit-recorded","yes");
    }
  }
  logVisit();
  addChoices([
    {label:"Family 💛",value:"Family"},{label:"Friend 😄",value:"Friend"},
    {label:"Colleague 🤝",value:"Colleague"},{label:"Recruiter / Hiring",value:"Recruiter"},
    {label:"Just exploring ✨",value:"Just exploring"}
  ]);

  // Game 1: reflex sprint.
  const reactionPad=$("#reactionPad"), reactionStart=$("#reactionStart"), reactionStatus=$("#reactionStatus"), reactionBest=$("#reactionBest");
  let reactionState="idle",reactionTimer=null,reactionAt=0,best=Number(localStorage.getItem("luma-reaction-best")||0);
  if(best)reactionBest.textContent=`Personal best: ${best} ms`;
  reactionStart.addEventListener("click",()=>{logEvent("game_start",{game:"Reaction Sprint"});clearTimeout(reactionTimer);reactionState="waiting";reactionPad.className="reaction-pad waiting";reactionPad.textContent="WAIT FOR GREEN";reactionStatus.textContent="Stay ready. Do not tap early.";reactionStart.disabled=true;reactionTimer=setTimeout(()=>{reactionState="go";reactionAt=performance.now();reactionPad.className="reaction-pad go";reactionPad.textContent="TAP NOW!";reactionStatus.textContent="GO!";},1100+Math.random()*2600);});
  reactionPad.addEventListener("click",()=>{if(reactionState==="waiting"){clearTimeout(reactionTimer);reactionState="idle";reactionPad.className="reaction-pad early";reactionPad.textContent="TOO SOON";reactionStatus.textContent="False start. Try another round.";reactionStart.disabled=false;}else if(reactionState==="go"){const ms=Math.round(performance.now()-reactionAt);reactionState="idle";reactionPad.className="reaction-pad done";reactionPad.textContent=`${ms} ms`;reactionStatus.textContent=ms<220?"Lightning reflexes! ⚡":ms<320?"Quick reaction! Can you go faster?":"Good run. One more try?";logEvent("game_result",{game:"Reaction Sprint",milliseconds:ms});if(!best||ms<best){best=ms;localStorage.setItem("luma-reaction-best",String(best));reactionBest.textContent=`New personal best: ${best} ms`;}reactionStart.disabled=false;}});

  // Game 2: repeat the memory sequence.
  const memoryGrid=$("#memoryGrid"),memoryStart=$("#memoryStart"),memoryStatus=$("#memoryStatus"),memoryBest=$("#memoryBest");
  let sequence=[],player=[],level=0,accepting=false,locked=false,bestLevel=Number(localStorage.getItem("luma-memory-best")||0);if(bestLevel)memoryBest.textContent=`Best level: ${bestLevel}`;
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  async function flashCell(n){const b=$(`[data-cell="${n}"]`,memoryGrid);b.classList.add("lit");await sleep(390);b.classList.remove("lit");await sleep(130);}
  async function showSequence(){accepting=false;player=[];memoryStatus.textContent=`Level ${level}: watch the lights...`;for(const n of sequence)await flashCell(n);accepting=true;memoryStatus.textContent=`Level ${level}: your turn. Repeat the pattern.`;}
  memoryStart.addEventListener("click",async()=>{logEvent("game_start",{game:"Neon Sequence"});sequence=[];level=1;player=[];locked=false;memoryGrid.classList.remove("locked");memoryStart.disabled=true;sequence.push(Math.floor(Math.random()*9));await showSequence();memoryStart.disabled=false;});
  memoryGrid.addEventListener("click",async e=>{const cell=e.target.closest("[data-cell]");if(!cell||!accepting||locked)return;const n=Number(cell.dataset.cell);accepting=false;await flashCell(n);player.push(n);if(n!==sequence[player.length-1]){logEvent("game_result",{game:"Neon Sequence",level,result:"incorrect"});locked=true;memoryGrid.classList.add("locked");memoryStatus.textContent=`Sequence ended at level ${level}. Tap Start sequence to try again.`;if(level-1>bestLevel){bestLevel=level-1;localStorage.setItem("luma-memory-best",String(bestLevel));memoryBest.textContent=`New best level: ${bestLevel}`;}return;}if(player.length===sequence.length){logEvent("game_result",{game:"Neon Sequence",level,result:"completed"});level++;sequence.push(Math.floor(Math.random()*9));await sleep(400);await showSequence();}else accepting=true;});

  const wordBank=[["ACCOUNT","A managed customer relationship"],["RETENTION","Keeping customers over time"],["EMPATHY","Understanding another person's perspective"],["ONBOARD","Help a new customer get started"],["CLOUD","Remote computing infrastructure"],["JOURNEY","The stages a customer experiences"]];
  let wordIndex=0,wordSeconds=20,wordInterval=null;
  function loadWord(){clearInterval(wordInterval);const [word,hint]=wordBank[wordIndex%wordBank.length];$("#wordScramble").textContent=word.split("").sort(()=>Math.random()-.5).join("");$("#wordHint").textContent="Hint: "+hint;$("#wordAnswer").value="";wordSeconds=20;$("#wordTimer").textContent="20 seconds";$("#wordResult").textContent="";wordInterval=setInterval(()=>{wordSeconds--;$("#wordTimer").textContent=wordSeconds+" seconds";if(wordSeconds<=0)revealWord("Time is up. Revealing the answer.");},1000);}
  function revealWord(msg){clearInterval(wordInterval);$("#wordResult").textContent=msg+" Answer: "+wordBank[wordIndex%wordBank.length][0];setTimeout(()=>{wordIndex++;loadWord()},1800);}
  $("#wordSubmit").addEventListener("click",()=>{if($("#wordAnswer").value.trim().toUpperCase()===wordBank[wordIndex%wordBank.length][0]){logEvent("game_result", { game: "Word Flip", word: wordBank[wordIndex%wordBank.length][0], result: "correct" });clearInterval(wordInterval);$("#wordResult").textContent="Correct! Next word...";setTimeout(()=>{wordIndex++;loadWord()},700)}else revealWord("Not quite. Here's the answer.");});
  $("#wordReveal").addEventListener("click",()=>revealWord("Here you go."));
  $("#wordAnswer").addEventListener("keydown",e=>{if(e.key==="Enter")$("#wordSubmit").click()});loadWord();
  const journeyScenarios=[
    {q:"A new customer has signed up but has not completed onboarding. What should you do first?",opts:["Send a generic reminder and wait","Reach out, understand the blocker and guide the next step","Escalate without understanding the issue"],correct:1,why:"Start with the customer's context. Identify the blocker, then make the next action easy."},
    {q:"A customer has stopped using a key feature. What is the best next move?",opts:["Assume they no longer need it","Review usage and ask what changed","Send a long product manual"],correct:1,why:"Usage signals are a starting point. Pair data with a conversation to understand the cause."},
    {q:"A renewal is approaching and the customer is unhappy. What should happen first?",opts:["Wait until the renewal call","Acknowledge the concern and agree on a recovery plan","Offer a discount immediately"],correct:1,why:"Own the concern, align on outcomes and communicate a measurable recovery plan."}
  ];
  let journeyIndex=0;
  function loadJourneyScenario(){const s=journeyScenarios[journeyIndex%journeyScenarios.length];$("#journeyScenario").textContent=s.q;$("#journeyOptions").innerHTML=s.opts.map((o,i)=>`<button data-journey="${i===s.correct?"right":"wrong"}" data-option="${i}">${escapeHTML(o)}</button>`).join("");$("#journeyFeedback").textContent="";$("#journeyNext").disabled=true;}
  $("#journeyOptions").addEventListener("click",e=>{const b=e.target.closest("[data-journey]");if(!b)return;const s=journeyScenarios[journeyIndex%journeyScenarios.length];$("#journeyFeedback").textContent=b.dataset.journey==="right"?"Exactly. "+s.why:"Not quite. "+s.why;$("#journeyFeedback").className="game-feedback "+(b.dataset.journey==="right"?"success-text":"");logEvent("game_result",{game:"Customer Journey Rescue",scenario:journeyIndex+1,result:b.dataset.journey});$("#journeyOptions").querySelectorAll("button").forEach(x=>x.disabled=true);$("#journeyNext").disabled=false;});
  $("#journeyNext").addEventListener("click",()=>{journeyIndex++;loadJourneyScenario()});loadJourneyScenario();

  // Reading progress and quick return to top.
  const progress=$("#readingProgress"), backTop=$("#backToTop");
  function updateProgress(){const max=document.documentElement.scrollHeight-innerHeight;progress.style.width=(max>0?scrollY/max*100:0)+"%";backTop.classList.toggle("visible",scrollY>500);}
  window.addEventListener("scroll",updateProgress,{passive:true});updateProgress();
  backTop.addEventListener("click",()=>{
    backTop.classList.remove("return-glow");
    void backTop.offsetWidth;
    backTop.classList.add("return-glow");
    window.scrollTo({top:0,behavior:"smooth"});
    setTimeout(()=>backTop.classList.remove("return-glow"),1300);
  });

  // Mobile navigation
  const menuToggle=$("#menuToggle"), topnav=$("#topnav");
  menuToggle.addEventListener("click",()=>{const open=topnav.classList.toggle("open");menuToggle.setAttribute("aria-expanded",String(open));menuToggle.textContent=open?"×":"☰";});
  topnav.querySelectorAll("a").forEach(a=>a.addEventListener("click",()=>{topnav.classList.remove("open");menuToggle.setAttribute("aria-expanded","false");menuToggle.textContent="☰"}));
  // Keep the active section visibly highlighted in both themes and on every screen size.
  const sectionLinks = [...topnav.querySelectorAll('a[href^="#"]')];
  const sectionTargets = sectionLinks
    .map(link => document.querySelector(link.getAttribute("href")))
    .filter(Boolean);
  function setActiveNav(id) {
    sectionLinks.forEach(link => {
      const active = link.getAttribute("href") === `#${id}`;
      link.classList.toggle("active", active);
      if (active) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    });
  }
  sectionLinks.forEach(link => link.addEventListener("click", () => {
    const id = link.getAttribute("href").slice(1);
    setActiveNav(id);
  }));
  if ("IntersectionObserver" in window) {
    const navObserver = new IntersectionObserver(entries => {
      const visible = entries.filter(entry => entry.isIntersecting)
        .sort((a,b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (visible) setActiveNav(visible.target.id);
    }, { rootMargin: "-24% 0px -58% 0px", threshold: [0, .15, .35, .6] });
    sectionTargets.forEach(section => navObserver.observe(section));
  }

  // Birthday celebration: play for 20 seconds, with no visible countdown.
  function celebrateBirthday(){
    const audio=new Audio("happy-birthday-357371.mp3");audio.volume=.65;audio.play().catch(()=>{});
    const until=Date.now()+20000,layer=document.createElement("div");layer.className="confetti-layer";document.body.appendChild(layer);
    for(let i=0;i<90;i++){const bit=document.createElement("i");bit.style.left=Math.random()*100+"%";bit.style.animationDelay=Math.random()*1.5+"s";bit.style.setProperty("--fall",2+Math.random()*2+"s");layer.appendChild(bit);}
    const stop=document.createElement("button");stop.textContent="Stop celebration";stop.className="celebration-stop";layer.appendChild(stop);
    const finish=()=>{audio.pause();layer.remove()};stop.addEventListener("click",finish);setTimeout(finish,20000);
  }
  document.addEventListener("click",e=>{if(e.target.closest('[data-birthday-celebrate]'))celebrateBirthday()});

  // Full viewport interactive starfield; background doesn't block scroll or clicks.
  const canvas = $("#starfield");
  const ctx = canvas.getContext("2d");
  let stars = [], width = 0, height = 0, pointer = { x: -1000, y: -1000 };
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth; height = window.innerHeight;
    canvas.width = width * dpr; canvas.height = height * dpr;
    canvas.style.width = `${width}px`; canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    stars = Array.from({ length: Math.min(150, Math.floor(width * height / 8500)) }, () => ({
      x: Math.random() * width, y: Math.random() * height,
      r: Math.random() * 1.5 + .3, vx: (Math.random() - .5) * .22,
      vy: (Math.random() - .5) * .22, hue: Math.random() * 300 + 40
    }));
  }
  function draw() {
    ctx.clearRect(0, 0, width, height);
    for (const star of stars) {
      const dx = star.x - pointer.x, dy = star.y - pointer.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 115 && dist > 0) {
        const force = (115 - dist) / 115;
        star.x += dx / dist * force * 1.8;
        star.y += dy / dist * force * 1.8;
      }
      star.x += star.vx; star.y += star.vy;
      if (star.x < 0) star.x = width; if (star.x > width) star.x = 0;
      if (star.y < 0) star.y = height; if (star.y > height) star.y = 0;
      ctx.beginPath(); ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
      ctx.fillStyle = `hsla(${star.hue}, 95%, 72%, .65)`; ctx.fill();
    }
    for (let i = 0; i < stars.length; i++) {
      for (let j = i + 1; j < stars.length; j++) {
        const a = stars[i], b = stars[j], d = Math.hypot(a.x - b.x, a.y - b.y);
        if (d < 85) {
          ctx.strokeStyle = `rgba(105,145,255,${(1 - d / 85) * .12})`;
          ctx.lineWidth = .6; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        }
      }
    }
    requestAnimationFrame(draw);
  }
  window.addEventListener("pointermove", e => { pointer.x = e.clientX; pointer.y = e.clientY; }, { passive: true });
  window.addEventListener("pointerleave", () => { pointer.x = -1000; pointer.y = -1000; });
  window.addEventListener("resize", resize);
  resize(); draw();

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
  }
  function escapeAttr(value) { return escapeHTML(value); }
})();
