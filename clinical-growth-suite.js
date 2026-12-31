/**
 * clinical-growth-suite.js
 * Isolated, Zero-Regression Growth & Patient Experience Suite:
 * 1. Instant "Smile Goal" Visual Treatment Simulator (Before/After Slider + Shade + Veneer/Aligner Guides)
 * 2. Smart "Chair-Gap Filler" Waitlist & 1-Tap Cancellation Rescue
 * 3. Interactive "Tooth Pain & Urgency Triage" Pre-Visit Assistant
 * 4. Multi-Stage "Treatment Journey Timeline" & Automated Post-Op Care Drip
 * 5. Automated "Happy Visit -> 5-Star Google Review" & Referral Loop (with Private Recovery Shield)
 */
(function (window) {
  'use strict';

  function getTenantId() {
    return (window.dbAPI && window.dbAPI.tenantId)
      ? window.dbAPI.tenantId
      : (sessionStorage.getItem('activeTenantSlug') || localStorage.getItem('activeTenantId') || 'default');
  }

  function getClinicName() {
    const s = window.currentClinicSettings || {};
    return s.clinic_name || s.name || 'Dental Clinic';
  }

  function readStore(key, fallback) {
    try {
      const raw = localStorage.getItem(`cgs_${getTenantId()}_${key}`);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function writeStore(key, val) {
    try {
      localStorage.setItem(`cgs_${getTenantId()}_${key}`, JSON.stringify(val));
    } catch (e) {}
    if (window.dbAPI && window.dbAPI.useFirebase && window.dbAPI.db) {
      try {
        window.dbAPI.getCollection('growth_suite').doc(key).set({ data: val, updatedAt: new Date().toISOString() }, { merge: true }).catch(() => {});
      } catch (e) {}
    }
  }

  function ensureModalRoot() {
    let root = document.getElementById('cgsModalRoot');
    if (!root) {
      root = document.createElement('div');
      root.id = 'cgsModalRoot';
      root.style.cssText = 'display:none; position:fixed; inset:0; background:rgba(15,23,42,0.68); z-index:9998; align-items:center; justify-content:center; padding:1rem; overflow-y:auto;';
      root.addEventListener('click', (e) => {
        if (e.target === root) closeModal();
      });
      document.body.appendChild(root);
    }
    return root;
  }

  function openModalShell(title, subtitle, bodyHtml, maxWidth = '820px') {
    const root = ensureModalRoot();
    root.innerHTML = `
      <div style="background:#FFFFFF; border-radius:20px; width:100%; max-width:${maxWidth}; max-height:92vh; overflow-y:auto; box-shadow:0 24px 60px rgba(15,23,42,0.32); border:1px solid #E2E8F0;">
        <div style="position:sticky; top:0; z-index:5; background:linear-gradient(135deg,#0F766E 0%,#0D9488 100%); color:#FFFFFF; padding:1rem 1.35rem; display:flex; justify-content:space-between; align-items:center; gap:1rem;">
          <div>
            <div style="font-weight:900; font-size:1.08rem;">${title}</div>
            <div style="font-size:0.76rem; opacity:0.9;">${subtitle}</div>
          </div>
          <button type="button" onclick="ClinicalGrowthSuite.closeModal()" style="background:rgba(255,255,255,0.2); border:none; color:#FFFFFF; width:34px; height:34px; border-radius:50%; cursor:pointer; font-size:1.15rem; flex-shrink:0;">&times;</button>
        </div>
        <div id="cgsModalBody" style="padding:1.35rem;">${bodyHtml}</div>
      </div>
    `;
    root.style.display = 'flex';
  }

  function closeModal() {
    const root = document.getElementById('cgsModalRoot');
    if (root) root.style.display = 'none';
  }

  // =========================================================================
  // 1. INSTANT "SMILE GOAL" VISUAL TREATMENT SIMULATOR
  // =========================================================================
  let simState = {
    imageSrc: '',
    splitPct: 52,
    shade: 'B1',
    veneerGrid: true,
    alignerGuide: false
  };

  const SHADE_FILTERS = {
    Natural: 'none',
    A2: 'brightness(1.06) contrast(1.03) saturate(0.92)',
    A1: 'brightness(1.13) contrast(1.06) saturate(0.84)',
    B1: 'brightness(1.20) contrast(1.09) saturate(0.75)'
  };

  function getDemoSmileSvgDataUrl() {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 340">
      <defs>
        <linearGradient id="lip" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#E11D48" stop-opacity="0.78"/><stop offset="100%" stop-color="#9F1239" stop-opacity="0.88"/></linearGradient>
        <linearGradient id="skin" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#FDE6D2"/><stop offset="100%" stop-color="#F5CBB0"/></linearGradient>
      </defs>
      <rect width="600" height="340" fill="url(#skin)"/>
      <path d="M90,170 Q300,70 510,170 Q300,295 90,170 Z" fill="url(#lip)"/>
      <path d="M135,170 Q300,122 465,170 Q300,235 135,170 Z" fill="#1F2937"/>
      <g fill="#FEF3C7" stroke="#E5E7EB" stroke-width="2">
        <rect x="165" y="144" width="38" height="44" rx="8"/>
        <rect x="206" y="140" width="42" height="48" rx="9"/>
        <rect x="251" y="138" width="47" height="52" rx="10"/>
        <rect x="302" y="138" width="47" height="52" rx="10"/>
        <rect x="352" y="140" width="42" height="48" rx="9"/>
        <rect x="397" y="144" width="38" height="44" rx="8"/>
      </g>
    </svg>`;
    return 'data:image/svg+xml,' + encodeURIComponent(svg);
  }

  function openSmileSimulator(patientName = '') {
    if (!simState.imageSrc) simState.imageSrc = getDemoSmileSvgDataUrl();
    openModalShell(
      '<i class="fas fa-magic"></i> Instant Smile Goal Visual Simulator',
      `Chairside Before / After Preview${patientName ? ' • ' + patientName : ''}`,
      renderSmileSimulatorInner()
    );
  }

  function renderSmileSimulatorInner() {
    const afterFilter = SHADE_FILTERS[simState.shade] || SHADE_FILTERS.B1;
    return `
      <div style="display:grid; grid-template-columns:1fr; gap:1rem;">
        <div style="display:flex; flex-wrap:wrap; gap:0.65rem; align-items:center; justify-content:space-between; background:#F8FAFC; padding:0.75rem 1rem; border-radius:12px; border:1px solid #E2E8F0;">
          <label style="display:inline-flex; align-items:center; gap:6px; background:#0D9488; color:#FFFFFF; padding:7px 14px; border-radius:8px; font-weight:800; font-size:0.8rem; cursor:pointer;">
            <i class="fas fa-camera"></i> Upload Patient Smile Photo
            <input type="file" accept="image/*" style="display:none;" onchange="ClinicalGrowthSuite.onSmilePhotoSelected(event)">
          </label>
          <div style="display:flex; flex-wrap:wrap; gap:6px; align-items:center;">
            <span style="font-size:0.75rem; font-weight:800; color:#475569;">Shade:</span>
            ${['Natural', 'A2', 'A1', 'B1'].map(sh => `
              <button type="button" onclick="ClinicalGrowthSuite.updateSim({shade:'${sh}'})" style="padding:5px 10px; border-radius:8px; font-size:0.75rem; font-weight:800; cursor:pointer; border:1.5px solid ${simState.shade === sh ? '#0D9488' : '#CBD5E1'}; background:${simState.shade === sh ? '#0D9488' : '#FFFFFF'}; color:${simState.shade === sh ? '#FFFFFF' : '#334155'};">${sh}</button>
            `).join('')}
            <button type="button" onclick="ClinicalGrowthSuite.updateSim({veneerGrid:${!simState.veneerGrid}})" style="padding:5px 10px; border-radius:8px; font-size:0.75rem; font-weight:800; cursor:pointer; border:1.5px solid ${simState.veneerGrid ? '#6366F1' : '#CBD5E1'}; background:${simState.veneerGrid ? '#EEF2FF' : '#FFFFFF'}; color:${simState.veneerGrid ? '#4338CA' : '#475569'};">Veneer Grid</button>
            <button type="button" onclick="ClinicalGrowthSuite.updateSim({alignerGuide:${!simState.alignerGuide}})" style="padding:5px 10px; border-radius:8px; font-size:0.75rem; font-weight:800; cursor:pointer; border:1.5px solid ${simState.alignerGuide ? '#0284C7' : '#CBD5E1'}; background:${simState.alignerGuide ? '#E0F2FE' : '#FFFFFF'}; color:${simState.alignerGuide ? '#0369A1' : '#475569'};">Aligner Arch</button>
          </div>
        </div>

        <div style="position:relative; width:100%; height:310px; border-radius:16px; overflow:hidden; border:2px solid #CBD5E1; background:#0F172A;">
          <img src="${simState.imageSrc}" alt="Before Smile" style="position:absolute; inset:0; width:100%; height:100%; object-fit:cover;">
          <div style="position:absolute; inset:0; width:${simState.splitPct}%; overflow:hidden; border-right:3px solid #FFFFFF;">
            <img src="${simState.imageSrc}" alt="Target Smile" style="width:100%; max-width:none; height:100%; object-fit:cover; filter:${afterFilter};">
            ${simState.veneerGrid ? `<div style="position:absolute; inset:0; background-image:linear-gradient(to right, rgba(99,102,241,0.28) 1px, transparent 1px), linear-gradient(to bottom, rgba(99,102,241,0.22) 1px, transparent 1px); background-size:46px 46px; pointer-events:none;"></div>` : ''}
            ${simState.alignerGuide ? `<div style="position:absolute; left:18%; right:18%; top:34%; bottom:26%; border:2.5px dashed #38BDF8; border-radius:50%; pointer-events:none;"></div>` : ''}
          </div>
          <span style="position:absolute; top:10px; left:12px; background:rgba(13,148,136,0.92); color:#FFFFFF; font-size:0.72rem; font-weight:800; padding:4px 10px; border-radius:99px;">TARGET (${simState.shade})</span>
          <span style="position:absolute; top:10px; right:12px; background:rgba(15,23,42,0.82); color:#FFFFFF; font-size:0.72rem; font-weight:800; padding:4px 10px; border-radius:99px;">BEFORE</span>
        </div>

        <div style="display:flex; align-items:center; gap:12px;">
          <span style="font-size:0.78rem; font-weight:800; color:#475569;">Before / After Split:</span>
          <input type="range" min="10" max="90" value="${simState.splitPct}" oninput="ClinicalGrowthSuite.updateSim({splitPct:Number(this.value)})" style="flex:1; accent-color:#0D9488;">
          <span style="font-size:0.8rem; font-weight:900; color:#0D9488;">${simState.splitPct}%</span>
        </div>
      </div>
    `;
  }

  function updateSim(patch) {
    simState = { ...simState, ...patch };
    const body = document.getElementById('cgsModalBody');
    if (body) body.innerHTML = renderSmileSimulatorInner();
  }

  function onSmilePhotoSelected(event) {
    const file = event && event.target && event.target.files && event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => updateSim({ imageSrc: e.target.result });
    reader.readAsDataURL(file);
  }

  // =========================================================================
  // 2. SMART "CHAIR-GAP FILLER" WAITLIST & 1-TAP CANCELLATION RESCUE
  // =========================================================================
  async function openGapFillerModal() {
    let appts = [];
    if (window.dbAPI && typeof window.dbAPI.getAppointments === 'function') {
      try { appts = await window.dbAPI.getAppointments(); } catch (e) {}
    }
    const gaps = (appts || []).filter(a => ['cancelled', 'no-show', 'no show'].includes(String(a.status || '').toLowerCase())).slice(0, 6);
    const waitlist = readStore('waitlist', []);

    const gapsHtml = gaps.length
      ? gaps.map(g => `
          <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; background:#FEF2F2; border:1px solid #FECACA; border-radius:10px; padding:0.7rem 0.9rem;">
            <div>
              <div style="font-weight:800; font-size:0.85rem; color:#991B1B;">Open Slot: ${g.date || 'Today'} • ${g.time || 'Priority Slot'}</div>
              <div style="font-size:0.74rem; color:#7F1D1D;">Released from ${g.name || 'Patient'} (${g.status})</div>
            </div>
            <span style="font-size:0.72rem; font-weight:800; background:#FFFFFF; color:#DC2626; padding:4px 10px; border-radius:99px; border:1px solid #FCA5A5;">Ready to Fill</span>
          </div>
        `).join('')
      : `<div style="background:#F8FAFC; border:1px dashed #CBD5E1; border-radius:10px; padding:0.85rem; font-size:0.82rem; color:#64748B;">No cancelled slots detected right now — add priority waitlist patients below so you can fill cancellations in 1 tap.</div>`;

    const waitHtml = waitlist.length
      ? waitlist.map((w, idx) => {
          const slotTxt = gaps[0] ? `${gaps[0].date || 'Today'} at ${gaps[0].time || 'Next Available'}` : 'Today (Priority Open Slot)';
          const msg = encodeURIComponent(`Hello ${w.name}, a priority dental appointment slot just opened for ${slotTxt} at ${getClinicName()}. Reply YES to confirm your visit!`);
          const cleanPhone = String(w.mobile || '').replace(/[^\d]/g, '');
          return `
            <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; background:#FFFFFF; border:1px solid #E2E8F0; border-radius:12px; padding:0.75rem 0.95rem;">
              <div>
                <div style="font-weight:800; font-size:0.88rem; color:#0F172A;">${w.name} <span style="font-size:0.75rem; color:#64748B;">(${w.mobile})</span></div>
                <div style="font-size:0.75rem; color:#0D9488; font-weight:700;">${w.procedure || 'Consultation / Hygiene'} • Prefers ${w.prefTime || 'Anytime'}</div>
              </div>
              <div style="display:flex; gap:6px; align-items:center;">
                <a href="https://wa.me/${cleanPhone}?text=${msg}" target="_blank" style="background:#10B981; color:#FFFFFF; padding:6px 12px; border-radius:8px; font-size:0.76rem; font-weight:800; text-decoration:none;"><i class="fab fa-whatsapp"></i> Invite</a>
                <button type="button" onclick="ClinicalGrowthSuite.removeWaitlist(${idx})" style="background:#FEE2E2; color:#DC2626; border:none; padding:6px 10px; border-radius:8px; font-size:0.75rem; font-weight:800; cursor:pointer;">&times;</button>
              </div>
            </div>
          `;
        }).join('')
      : `<div style="font-size:0.82rem; color:#64748B; padding:0.5rem 0;">Waitlist is empty. Add patients who want an earlier appointment.</div>`;

    openModalShell(
      '<i class="fas fa-bolt"></i> Smart Chair-Gap Filler & Cancellation Rescue',
      'Turn empty cancelled chairs into filled production in 1 tap',
      `
        <div style="display:flex; flex-direction:column; gap:1.1rem;">
          <div>
            <div style="font-size:0.78rem; font-weight:800; color:#475569; text-transform:uppercase; margin-bottom:6px;">Detected Open Chair Gaps</div>
            <div style="display:flex; flex-direction:column; gap:6px;">${gapsHtml}</div>
          </div>

          <div style="background:#F0FDFA; border:1px solid #99F6E4; border-radius:14px; padding:1rem;">
            <div style="font-weight:800; font-size:0.86rem; color:#0F766E; margin-bottom:8px;">Add Patient to Earlier-Slot Waitlist</div>
            <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(150px, 1fr)); gap:8px;">
              <input id="cgsWaitName" type="text" placeholder="Patient Name" style="padding:0.55rem 0.75rem; border-radius:8px; border:1.5px solid #CBD5E1;">
              <input id="cgsWaitMobile" type="tel" placeholder="WhatsApp Number" style="padding:0.55rem 0.75rem; border-radius:8px; border:1.5px solid #CBD5E1;">
              <input id="cgsWaitProc" type="text" placeholder="Treatment (e.g. Scaling)" style="padding:0.55rem 0.75rem; border-radius:8px; border:1.5px solid #CBD5E1;">
              <button type="button" onclick="ClinicalGrowthSuite.addWaitlist()" style="background:#0D9488; color:#FFFFFF; border:none; border-radius:8px; font-weight:800; padding:0.55rem 0.9rem; cursor:pointer;">+ Add Waitlist</button>
            </div>
          </div>

          <div>
            <div style="font-size:0.78rem; font-weight:800; color:#475569; text-transform:uppercase; margin-bottom:6px;">Priority Waitlist (${waitlist.length})</div>
            <div style="display:flex; flex-direction:column; gap:8px;">${waitHtml}</div>
          </div>
        </div>
      `
    );
  }

  function addWaitlist() {
    const name = (document.getElementById('cgsWaitName')?.value || '').trim();
    const mobile = (document.getElementById('cgsWaitMobile')?.value || '').trim();
    const procedure = (document.getElementById('cgsWaitProc')?.value || '').trim();
    if (!name || !mobile) { alert('Enter patient name and WhatsApp number.'); return; }
    const list = readStore('waitlist', []);
    list.unshift({ name, mobile, procedure: procedure || 'Priority Consultation', prefTime: 'Earliest Open Slot', addedAt: new Date().toISOString() });
    writeStore('waitlist', list);
    openGapFillerModal();
  }

  function removeWaitlist(idx) {
    const list = readStore('waitlist', []);
    list.splice(idx, 1);
    writeStore('waitlist', list);
    openGapFillerModal();
  }

  // =========================================================================
  // 3. INTERACTIVE "TOOTH PAIN & URGENCY TRIAGE" PRE-VISIT ASSISTANT
  // =========================================================================
  let triageState = { zone: 'Upper Right', symptoms: [] };

  function openPainTriageModal() {
    openModalShell(
      '<i class="fas fa-stethoscope"></i> Interactive Tooth Pain & Urgency Triage',
      'Tap the affected mouth area and symptoms to get instant priority guidance',
      renderPainTriageInner(),
      '640px'
    );
  }

  function computeTriageScore() {
    const s = triageState.symptoms;
    if (s.includes('Swelling / Abscess') || s.includes('Severe Throbbing Pain') || s.includes('Knocked-Out / Broken Tooth')) {
      return { level: 'Same-Day Emergency', color: '#DC2626', bg: '#FEF2F2', tip: 'Avoid chewing on this side. Apply a cold compress externally and book our earliest same-day slot.' };
    }
    if (s.includes('Sharp Cold / Sweet Pain') || s.includes('Lost Crown / Filling')) {
      return { level: '48-Hr Priority Care', color: '#D97706', bg: '#FFFBEB', tip: 'Avoid extreme hot/cold drinks. Keep the area clean with warm saltwater rinses.' };
    }
    return { level: 'Routine Preventive Visit', color: '#059669', bg: '#ECFDF5', tip: 'Standard checkup & digital scan recommended at your preferred appointment time.' };
  }

  function renderPainTriageInner() {
    const zones = ['Upper Right', 'Upper Front', 'Upper Left', 'Lower Right', 'Lower Front', 'Lower Left'];
    const syms = ['Sharp Cold / Sweet Pain', 'Severe Throbbing Pain', 'Swelling / Abscess', 'Knocked-Out / Broken Tooth', 'Lost Crown / Filling', 'Bleeding Gums', 'Routine Checkup'];
    const score = computeTriageScore();

    return `
      <div style="display:flex; flex-direction:column; gap:1rem;">
        <div>
          <div style="font-size:0.78rem; font-weight:800; color:#475569; text-transform:uppercase; margin-bottom:6px;">1. Which Area Needs Attention?</div>
          <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:8px;">
            ${zones.map(z => `
              <button type="button" onclick="ClinicalGrowthSuite.setTriageZone('${z}')" style="padding:10px 8px; border-radius:10px; font-size:0.8rem; font-weight:800; cursor:pointer; border:1.5px solid ${triageState.zone === z ? '#0D9488' : '#CBD5E1'}; background:${triageState.zone === z ? '#0D9488' : '#FFFFFF'}; color:${triageState.zone === z ? '#FFFFFF' : '#334155'};">${z}</button>
            `).join('')}
          </div>
        </div>

        <div>
          <div style="font-size:0.78rem; font-weight:800; color:#475569; text-transform:uppercase; margin-bottom:6px;">2. Select Symptoms</div>
          <div style="display:flex; flex-wrap:wrap; gap:8px;">
            ${syms.map(sym => {
              const active = triageState.symptoms.includes(sym);
              return `<button type="button" onclick="ClinicalGrowthSuite.toggleTriageSymptom('${sym}')" style="padding:7px 12px; border-radius:99px; font-size:0.78rem; font-weight:700; cursor:pointer; border:1.5px solid ${active ? '#0D9488' : '#CBD5E1'}; background:${active ? '#CCFBF1' : '#F8FAFC'}; color:${active ? '#0F766E' : '#334155'};">${active ? '✓ ' : ''}${sym}</button>`;
            }).join('')}
          </div>
        </div>

        <div style="background:${score.bg}; border:1.5px solid ${score.color}; border-radius:14px; padding:1rem;">
          <div style="font-size:0.74rem; font-weight:800; color:${score.color}; text-transform:uppercase;">Priority Triage Result</div>
          <div style="font-size:1.15rem; font-weight:900; color:#0F172A; margin:2px 0 4px;">${score.level}</div>
          <div style="font-size:0.82rem; color:#334155;">${score.tip}</div>
        </div>

        <button type="button" onclick="ClinicalGrowthSuite.applyTriageToBooking()" style="background:#0D9488; color:#FFFFFF; border:none; padding:0.85rem; border-radius:12px; font-weight:900; font-size:0.92rem; cursor:pointer;">
          Attach Triage Summary to My Booking
        </button>
      </div>
    `;
  }

  function setTriageZone(z) {
    triageState.zone = z;
    const body = document.getElementById('cgsModalBody');
    if (body) body.innerHTML = renderPainTriageInner();
  }

  function toggleTriageSymptom(sym) {
    if (triageState.symptoms.includes(sym)) {
      triageState.symptoms = triageState.symptoms.filter(x => x !== sym);
    } else {
      triageState.symptoms.push(sym);
    }
    const body = document.getElementById('cgsModalBody');
    if (body) body.innerHTML = renderPainTriageInner();
  }

  function applyTriageToBooking() {
    const score = computeTriageScore();
    const summary = `[Triage: ${score.level}] Area: ${triageState.zone}${triageState.symptoms.length ? ' | Symptoms: ' + triageState.symptoms.join(', ') : ''}`;
    const reasonEl = document.getElementById('reason');
    if (reasonEl) {
      reasonEl.value = summary;
      reasonEl.dispatchEvent(new Event('input', { bubbles: true }));
    }
    const list = readStore('triage_logs', []);
    list.unshift({ zone: triageState.zone, symptoms: [...triageState.symptoms], level: score.level, createdAt: new Date().toISOString() });
    writeStore('triage_logs', list.slice(0, 50));
    closeModal();
  }

  // =========================================================================
  // 4. MULTI-STAGE "TREATMENT JOURNEY TIMELINE" & POST-OP CARE DRIP
  // =========================================================================
  const JOURNEY_TEMPLATES = {
    implant: { label: 'Dental Implant (4 Stages)', stages: ['3D CBCT & Implant Placement', 'Osseointegration Healing Check (4 Wks)', 'Abutment & Digital Impression', 'Final Zirconia Crown Delivery'] },
    rct: { label: 'Root Canal + Crown (3 Stages)', stages: ['Access & Biomechanical Cleaning', 'Obturation & Core Build-Up', 'Final Crown Preparation & Cementation'] },
    aligner: { label: 'Clear Aligners (4 Milestones)', stages: ['Digital Scan & 3D Smile Plan', 'Tray Set 1–8 Progress Check', 'Mid-Course Refinement Scan', 'Final Retainer & Whitening'] }
  };

  function openJourneyModal() {
    const journeys = readStore('journeys', [
      { id: 'j_demo', patientName: 'Sample Treatment Plan', mobile: '', templateKey: 'implant', completedStages: [0] }
    ]);
    const cardsHtml = journeys.map((j, jIdx) => {
      const tpl = JOURNEY_TEMPLATES[j.templateKey] || JOURNEY_TEMPLATES.implant;
      const doneSet = new Set(j.completedStages || []);
      const cleanPhone = String(j.mobile || '').replace(/[^\d]/g, '');
      const postOpMsg = encodeURIComponent(`Hello ${j.patientName}, checking in from ${getClinicName()} on your ${tpl.label}! How is your recovery feeling today (1 = Great, 5 = Need Doctor Call)?`);
      return `
        <div style="background:#FFFFFF; border:1.5px solid #E2E8F0; border-radius:14px; padding:1rem;">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
            <div>
              <div style="font-weight:900; font-size:0.95rem; color:#0F172A;">${j.patientName}</div>
              <div style="font-size:0.76rem; color:#0D9488; font-weight:800;">${tpl.label} • ${doneSet.size}/${tpl.stages.length} Completed</div>
            </div>
            <div style="display:flex; gap:6px;">
              ${cleanPhone ? `<a href="https://wa.me/${cleanPhone}?text=${postOpMsg}" target="_blank" style="background:#10B981; color:#FFFFFF; padding:5px 10px; border-radius:8px; font-size:0.74rem; font-weight:800; text-decoration:none;"><i class="fab fa-whatsapp"></i> Post-Op Check-In</a>` : ''}
              <button type="button" onclick="ClinicalGrowthSuite.deleteJourney(${jIdx})" style="background:#FEE2E2; color:#DC2626; border:none; padding:5px 10px; border-radius:8px; font-size:0.74rem; font-weight:800; cursor:pointer;">Remove</button>
            </div>
          </div>
          <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(160px, 1fr)); gap:8px;">
            ${tpl.stages.map((st, sIdx) => {
              const isDone = doneSet.has(sIdx);
              return `<button type="button" onclick="ClinicalGrowthSuite.toggleJourneyStage(${jIdx}, ${sIdx})" style="text-align:left; padding:8px 10px; border-radius:10px; cursor:pointer; font-size:0.76rem; font-weight:700; border:1.5px solid ${isDone ? '#10B981' : '#CBD5E1'}; background:${isDone ? '#ECFDF5' : '#F8FAFC'}; color:${isDone ? '#065F46' : '#334155'};">
                ${isDone ? '✓' : (sIdx + 1) + '.'} ${st}
              </button>`;
            }).join('')}
          </div>
        </div>
      `;
    }).join('');

    openModalShell(
      '<i class="fas fa-tasks"></i> Multi-Stage Treatment Journey & Post-Op Care',
      'Track multi-visit Implants, RCT + Crowns & Aligners + 1-Tap Post-Op WhatsApp Check-Ins',
      `
        <div style="display:flex; flex-direction:column; gap:1rem;">
          <div style="background:#F0FDFA; border:1px solid #99F6E4; border-radius:14px; padding:1rem;">
            <div style="font-weight:800; font-size:0.85rem; color:#0F766E; margin-bottom:8px;">Start New Treatment Journey</div>
            <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(150px, 1fr)); gap:8px;">
              <input id="cgsJName" type="text" placeholder="Patient Name" style="padding:0.55rem 0.75rem; border-radius:8px; border:1.5px solid #CBD5E1;">
              <input id="cgsJMobile" type="tel" placeholder="WhatsApp Number" style="padding:0.55rem 0.75rem; border-radius:8px; border:1.5px solid #CBD5E1;">
              <select id="cgsJTpl" style="padding:0.55rem 0.75rem; border-radius:8px; border:1.5px solid #CBD5E1; height:auto;">
                <option value="implant">Dental Implant (4 Stages)</option>
                <option value="rct">Root Canal + Crown (3 Stages)</option>
                <option value="aligner">Clear Aligners (4 Milestones)</option>
              </select>
              <button type="button" onclick="ClinicalGrowthSuite.addJourney()" style="background:#0D9488; color:#FFFFFF; border:none; border-radius:8px; font-weight:800; padding:0.55rem 0.9rem; cursor:pointer;">+ Create Journey</button>
            </div>
          </div>
          ${cardsHtml}
        </div>
      `
    );
  }

  function addJourney() {
    const patientName = (document.getElementById('cgsJName')?.value || '').trim();
    const mobile = (document.getElementById('cgsJMobile')?.value || '').trim();
    const templateKey = document.getElementById('cgsJTpl')?.value || 'implant';
    if (!patientName) { alert('Enter patient name.'); return; }
    const list = readStore('journeys', []);
    list.unshift({ id: 'j_' + Date.now(), patientName, mobile, templateKey, completedStages: [] });
    writeStore('journeys', list);
    openJourneyModal();
  }

  function toggleJourneyStage(jIdx, sIdx) {
    const list = readStore('journeys', []);
    if (!list[jIdx]) return;
    const set = new Set(list[jIdx].completedStages || []);
    if (set.has(sIdx)) set.delete(sIdx);
    else set.add(sIdx);
    list[jIdx].completedStages = [...set];
    writeStore('journeys', list);
    openJourneyModal();
  }

  function deleteJourney(jIdx) {
    const list = readStore('journeys', []);
    list.splice(jIdx, 1);
    writeStore('journeys', list);
    openJourneyModal();
  }

  // =========================================================================
  // 5. SMART 5-STAR GOOGLE REVIEW SHIELD & REFERRAL LOOP
  // =========================================================================
  function openReviewShieldModal(mode = 'doctor') {
    const cfg = readStore('review_cfg', { googleReviewUrl: 'https://g.page/r/' });
    const alerts = readStore('private_recovery_alerts', []);
    const referrals = readStore('referral_passes', []);

    if (mode === 'patient') {
      openModalShell(
        '<i class="fas fa-star"></i> How Was Your Visit Today?',
        `Quick 1-Tap Feedback for ${getClinicName()}`,
        renderPatientReviewInner(cfg),
        '560px'
      );
      return;
    }

    openModalShell(
      '<i class="fas fa-star"></i> 5-Star Review Shield & Referral Loop',
      'Route happy patients to Google Reviews + VIP Referral Passes; keep concerns private',
      `
        <div style="display:flex; flex-direction:column; gap:1rem;">
          <div style="background:#F8FAFC; border:1px solid #E2E8F0; border-radius:14px; padding:1rem;">
            <div style="font-weight:800; font-size:0.84rem; color:#0F172A; margin-bottom:6px;">Clinic Google Review Link</div>
            <div style="display:flex; gap:8px; flex-wrap:wrap;">
              <input id="cgsGoogleUrl" type="url" value="${cfg.googleReviewUrl || ''}" placeholder="https://g.page/r/your-clinic/review" style="flex:1; min-width:220px; padding:0.55rem 0.75rem; border-radius:8px; border:1.5px solid #CBD5E1;">
              <button type="button" onclick="ClinicalGrowthSuite.saveGoogleReviewUrl()" style="background:#0D9488; color:#FFFFFF; border:none; border-radius:8px; font-weight:800; padding:0.55rem 1rem; cursor:pointer;">Save Link</button>
              <button type="button" onclick="ClinicalGrowthSuite.openReviewShieldModal('patient')" style="background:#EEF2FF; color:#4338CA; border:1.5px solid #C7D2FE; border-radius:8px; font-weight:800; padding:0.55rem 1rem; cursor:pointer;">Preview Patient Flow</button>
            </div>
          </div>

          <div>
            <div style="font-size:0.78rem; font-weight:800; color:#991B1B; text-transform:uppercase; margin-bottom:6px;">Private Recovery Alerts (${alerts.length})</div>
            ${alerts.length ? alerts.map(a => `
              <div style="background:#FEF2F2; border:1px solid #FECACA; border-radius:10px; padding:0.7rem 0.9rem; margin-bottom:6px; font-size:0.82rem;">
                <strong>${a.patient || 'Patient'}</strong>: ${a.note || 'Requested follow-up'} <span style="color:#64748B;">(${new Date(a.createdAt).toLocaleDateString()})</span>
              </div>
            `).join('') : '<div style="font-size:0.82rem; color:#64748B;">No private recovery alerts yet.</div>'}
          </div>

          <div>
            <div style="font-size:0.78rem; font-weight:800; color:#065F46; text-transform:uppercase; margin-bottom:6px;">VIP Family/Friend Referral Passes Issued (${referrals.length})</div>
            <div style="display:flex; flex-wrap:wrap; gap:6px;">
              ${referrals.length ? referrals.map(r => `<span style="background:#ECFDF5; border:1px solid #6EE7B7; color:#065F46; padding:4px 10px; border-radius:99px; font-size:0.76rem; font-weight:800;">${r.code}</span>`).join('') : '<span style="font-size:0.82rem; color:#64748B;">Referral passes appear here when happy patients rate their visit.</span>'}
            </div>
          </div>
        </div>
      `
    );
  }

  function renderPatientReviewInner(cfg) {
    return `
      <div id="cgsPatientReviewStep" style="text-align:center; display:flex; flex-direction:column; gap:1rem;">
        <p style="margin:0; font-size:0.92rem; color:#334155;">Tap below to let us know how your experience was today:</p>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px;">
          <button type="button" onclick="ClinicalGrowthSuite.handlePatientRating('happy')" style="background:#ECFDF5; border:2px solid #10B981; border-radius:14px; padding:1.25rem 0.75rem; cursor:pointer; font-weight:900; color:#065F46; font-size:0.95rem;">
            <div style="font-size:2rem; margin-bottom:4px;">😊</div>
            Great Experience!
          </button>
          <button type="button" onclick="ClinicalGrowthSuite.handlePatientRating('concern')" style="background:#FFFBEB; border:2px solid #F59E0B; border-radius:14px; padding:1.25rem 0.75rem; cursor:pointer; font-weight:900; color:#92400E; font-size:0.95rem;">
            <div style="font-size:2rem; margin-bottom:4px;">😐</div>
            Needs Attention
          </button>
        </div>
      </div>
    `;
  }

  function handlePatientRating(choice) {
    const step = document.getElementById('cgsPatientReviewStep');
    if (!step) return;
    const cfg = readStore('review_cfg', { googleReviewUrl: 'https://g.page/r/' });
    if (choice === 'happy') {
      const code = `VIP-${Math.random().toString(36).slice(2, 6).toUpperCase()}-${Math.floor(100 + Math.random() * 899)}`;
      const refs = readStore('referral_passes', []);
      refs.unshift({ code, createdAt: new Date().toISOString() });
      writeStore('referral_passes', refs.slice(0, 50));
      step.innerHTML = `
        <div style="background:#ECFDF5; border:1.5px solid #10B981; border-radius:14px; padding:1.2rem;">
          <div style="font-weight:900; font-size:1.05rem; color:#065F46; margin-bottom:6px;">Thank You! You Unlocked a VIP Family Pass</div>
          <div style="font-size:0.84rem; color:#047857; margin-bottom:10px;">Share code <strong style="background:#FFFFFF; padding:2px 8px; border-radius:6px; border:1px solid #6EE7B7;">${code}</strong> with family &amp; friends for priority care.</div>
          <a href="${cfg.googleReviewUrl || 'https://www.google.com'}" target="_blank" style="display:inline-flex; align-items:center; gap:6px; background:#0D9488; color:#FFFFFF; padding:0.75rem 1.25rem; border-radius:10px; font-weight:900; text-decoration:none;"><i class="fab fa-google"></i> Leave a 5-Star Google Review</a>
        </div>
      `;
    } else {
      step.innerHTML = `
        <div style="text-align:left; background:#FFFBEB; border:1.5px solid #F59E0B; border-radius:14px; padding:1rem;">
          <div style="font-weight:900; font-size:0.95rem; color:#92400E; margin-bottom:6px;">We Want to Make This Right Privately</div>
          <textarea id="cgsPrivateNote" rows="3" placeholder="Tell our Clinic Director what we can improve..." style="width:100%; padding:0.65rem; border-radius:8px; border:1.5px solid #FCD34D; margin-bottom:8px;"></textarea>
          <button type="button" onclick="ClinicalGrowthSuite.submitPrivateAlert()" style="width:100%; background:#D97706; color:#FFFFFF; border:none; padding:0.7rem; border-radius:8px; font-weight:800; cursor:pointer;">Send Privately to Clinic Director</button>
        </div>
      `;
    }
  }

  function submitPrivateAlert() {
    const note = (document.getElementById('cgsPrivateNote')?.value || '').trim();
    const alerts = readStore('private_recovery_alerts', []);
    alerts.unshift({ patient: (document.getElementById('patientWelcomeName')?.innerText || 'Patient'), note: note || 'Requested follow-up', createdAt: new Date().toISOString() });
    writeStore('private_recovery_alerts', alerts.slice(0, 50));
    const step = document.getElementById('cgsPatientReviewStep');
    if (step) step.innerHTML = `<div style="background:#ECFDF5; border:1px solid #10B981; border-radius:12px; padding:1rem; font-weight:800; color:#065F46;">Thank you — our Clinic Director has been notified privately and will reach out shortly.</div>`;
  }

  function saveGoogleReviewUrl() {
    const url = (document.getElementById('cgsGoogleUrl')?.value || '').trim();
    writeStore('review_cfg', { googleReviewUrl: url });
    alert('Google Review link saved!');
  }

  // =========================================================================
  // 6. LIVE DOCTOR-TO-PATIENT VISUAL EXPLAINER (PROCEDURE STORYCARDS)
  // =========================================================================
  const EXPLAINER_TOPICS = {
    crown_rct: {
      title: 'Why a Crown is Needed After Root Canal',
      badge: 'TOOTH PROTECTION',
      steps: [
        { label: '1. Treated Tooth', desc: 'After root canal, the tooth becomes hollow and brittle under chewing force.' },
        { label: '2. Core Build-Up', desc: 'Internal reinforcement seals the canal and restores structural strength.' },
        { label: '3. Full Crown Shield', desc: 'A custom ceramic/zirconia crown wraps the tooth to prevent fracture.' }
      ],
      svg: `<svg viewBox="0 0 540 130" style="width:100%; height:auto; background:#F8FAFC; border-radius:12px; border:1px solid #E2E8F0;">
        <g transform="translate(30,15)"><rect x="20" y="15" width="55" height="65" rx="14" fill="#FEF3C7" stroke="#D97706" stroke-width="2.5"/><path d="M47,20 L47,75" stroke="#DC2626" stroke-width="3" stroke-dasharray="4 3"/><text x="47" y="98" font-size="11" font-weight="700" text-anchor="middle" fill="#334155">Hollow Risk</text></g>
        <text x="165" y="60" font-size="22" font-weight="900" fill="#0D9488">→</text>
        <g transform="translate(215,15)"><rect x="20" y="15" width="55" height="65" rx="14" fill="#E0F2FE" stroke="#0284C7" stroke-width="2.5"/><rect x="35" y="22" width="25" height="40" rx="6" fill="#38BDF8"/><text x="47" y="98" font-size="11" font-weight="700" text-anchor="middle" fill="#334155">Core Seal</text></g>
        <text x="350" y="60" font-size="22" font-weight="900" fill="#0D9488">→</text>
        <g transform="translate(400,15)"><rect x="16" y="10" width="63" height="70" rx="16" fill="#CCFBF1" stroke="#0D9488" stroke-width="3"/><text x="47" y="50" font-size="12" font-weight="900" text-anchor="middle" fill="#0F766E">CROWN</text><text x="47" y="98" font-size="11" font-weight="700" text-anchor="middle" fill="#065F46">Protected</text></g>
      </svg>`,
      takeaway: 'Without a crown, up to 65% of root-canal-treated back teeth risk vertical fracture within 2 years.'
    },
    implant_bridge: {
      title: 'Dental Implant vs. 3-Unit Bridge',
      badge: 'MISSING TOOTH OPTIONS',
      steps: [
        { label: 'Option A: Implant', desc: 'Replaces only the missing tooth root; neighboring healthy teeth stay 100% untouched.' },
        { label: 'Bone Preservation', desc: 'Titanium root stimulates jawbone and prevents facial bone shrinkage.' },
        { label: 'Option B: Bridge', desc: 'Requires reshaping the 2 adjacent healthy teeth to anchor a 3-unit span.' }
      ],
      svg: `<svg viewBox="0 0 540 130" style="width:100%; height:auto; background:#F8FAFC; border-radius:12px; border:1px solid #E2E8F0;">
        <g transform="translate(30,15)"><rect x="10" y="20" width="35" height="50" rx="10" fill="#E2E8F0"/><rect x="55" y="15" width="40" height="45" rx="10" fill="#CCFBF1" stroke="#0D9488" stroke-width="2.5"/><rect x="68" y="60" width="14" height="28" rx="3" fill="#64748B"/><rect x="105" y="20" width="35" height="50" rx="10" fill="#E2E8F0"/><text x="75" y="105" font-size="11" font-weight="800" text-anchor="middle" fill="#0F766E">Implant (Adjacent Intact)</text></g>
        <g transform="translate(320,15)"><rect x="10" y="18" width="130" height="42" rx="12" fill="#FEF3C7" stroke="#D97706" stroke-width="2.5"/><text x="75" y="44" font-size="11" font-weight="800" text-anchor="middle" fill="#92400E">3-UNIT BRIDGE</text><text x="75" y="105" font-size="11" font-weight="700" text-anchor="middle" fill="#64748B">Joins 3 Teeth</text></g>
      </svg>`,
      takeaway: 'An implant protects your adjacent natural teeth and preserves jawbone density long-term.'
    },
    rct_extract: {
      title: 'Root Canal Save vs. Extraction',
      badge: 'TOOTH PRESERVATION',
      steps: [
        { label: 'Save Natural Tooth', desc: 'Root canal removes infection inside the tooth while keeping your natural root & bite.' },
        { label: 'Natural Chewing Force', desc: 'Nothing matches natural periodontal ligament sensation when chewing.' },
        { label: 'Avoid Shifting', desc: 'Extraction leaves a gap that causes neighboring teeth to tilt unless replaced.' }
      ],
      svg: `<svg viewBox="0 0 540 130" style="width:100%; height:auto; background:#F8FAFC; border-radius:12px; border:1px solid #E2E8F0;">
        <g transform="translate(65,15)"><rect x="20" y="12" width="55" height="65" rx="14" fill="#ECFDF5" stroke="#10B981" stroke-width="2.5"/><text x="47" y="49" font-size="11" font-weight="900" text-anchor="middle" fill="#065F46">SAVED</text><text x="47" y="98" font-size="11" font-weight="700" text-anchor="middle" fill="#065F46">Natural Bite Intact</text></g>
        <g transform="translate(335,15)"><rect x="20" y="12" width="55" height="65" rx="14" fill="#FEF2F2" stroke="#EF4444" stroke-width="2" stroke-dasharray="5 3"/><text x="47" y="49" font-size="11" font-weight="900" text-anchor="middle" fill="#991B1B">GAP</text><text x="47" y="98" font-size="11" font-weight="700" text-anchor="middle" fill="#991B1B">Needs Implant/Bridge</text></g>
      </svg>`,
      takeaway: 'Preserving your natural tooth is faster, more comfortable, and more cost-effective than extraction + replacement.'
    },
    gum_therapy: {
      title: 'Routine Scaling vs. Deep Gum Therapy',
      badge: 'PERIODONTAL HEALTH',
      steps: [
        { label: '1. Plaque & Tartar', desc: 'Hardened tartar beneath the gumline causes bleeding, swelling, and bone loss.' },
        { label: '2. Deep Cleaning', desc: 'Gentle ultrasonic scaling & root planing clears deep pockets comfortably.' },
        { label: '3. Gum Reattachment', desc: 'Healthy pink gums tighten back around the tooth, halting mobility.' }
      ],
      svg: `<svg viewBox="0 0 540 130" style="width:100%; height:auto; background:#F8FAFC; border-radius:12px; border:1px solid #E2E8F0;">
        <g transform="translate(65,15)"><rect x="20" y="12" width="55" height="65" rx="12" fill="#FEF2F2" stroke="#EF4444" stroke-width="2"/><text x="47" y="49" font-size="11" font-weight="800" text-anchor="middle" fill="#991B1B">5mm Pocket</text><text x="47" y="98" font-size="11" font-weight="700" text-anchor="middle" fill="#991B1B">Inflamed Gum</text></g>
        <text x="250" y="60" font-size="22" font-weight="900" fill="#0D9488">→</text>
        <g transform="translate(345,15)"><rect x="20" y="12" width="55" height="65" rx="12" fill="#ECFDF5" stroke="#10B981" stroke-width="2.5"/><text x="47" y="49" font-size="11" font-weight="800" text-anchor="middle" fill="#065F46">2mm Tight</text><text x="47" y="98" font-size="11" font-weight="700" text-anchor="middle" fill="#065F46">Healthy Support</text></g>
      </svg>`,
      takeaway: 'Early deep gum therapy stops silent bone loss and protects teeth for life.'
    }
  };

  let activeExplainerKey = 'crown_rct';

  function openVisualExplainerModal(topicKey = null) {
    if (topicKey && EXPLAINER_TOPICS[topicKey]) activeExplainerKey = topicKey;
    const topic = EXPLAINER_TOPICS[activeExplainerKey] || EXPLAINER_TOPICS.crown_rct;
    const tabsHtml = Object.keys(EXPLAINER_TOPICS).map(k => {
      const t = EXPLAINER_TOPICS[k];
      const active = k === activeExplainerKey;
      return `<button type="button" onclick="ClinicalGrowthSuite.openVisualExplainerModal('${k}')" style="padding:7px 12px; border-radius:99px; font-size:0.76rem; font-weight:800; cursor:pointer; border:1.5px solid ${active ? '#0D9488' : '#CBD5E1'}; background:${active ? '#0D9488' : '#FFFFFF'}; color:${active ? '#FFFFFF' : '#334155'};">${t.title}</button>`;
    }).join('');

    const waMsg = encodeURIComponent(`From ${getClinicName()} — *${topic.title}*\n\n${topic.steps.map(s => `• ${s.label}: ${s.desc}`).join('\n')}\n\nKey Takeaway: ${topic.takeaway}`);

    openModalShell(
      '<i class="fas fa-chalkboard-teacher"></i> Live Doctor-to-Patient Visual Explainer',
      'Chairside procedure storycards you can show patients & share with family on WhatsApp',
      `
        <div style="display:flex; flex-direction:column; gap:1rem;">
          <div style="display:flex; flex-wrap:wrap; gap:6px;">${tabsHtml}</div>
          <div style="background:#FFFFFF; border:1.5px solid #E2E8F0; border-radius:16px; padding:1.1rem;">
            <span style="display:inline-block; background:#CCFBF1; color:#0F766E; font-size:0.7rem; font-weight:900; padding:3px 10px; border-radius:99px; margin-bottom:6px;">${topic.badge}</span>
            <h3 style="margin:0 0 0.75rem 0; font-size:1.15rem; font-weight:900; color:#0F172A;">${topic.title}</h3>
            ${topic.svg}
            <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(180px, 1fr)); gap:10px; margin-top:1rem;">
              ${topic.steps.map(s => `
                <div style="background:#F8FAFC; border:1px solid #E2E8F0; border-radius:12px; padding:0.75rem;">
                  <div style="font-weight:900; font-size:0.84rem; color:#0F766E; margin-bottom:3px;">${s.label}</div>
                  <div style="font-size:0.78rem; color:#475569; line-height:1.45;">${s.desc}</div>
                </div>
              `).join('')}
            </div>
            <div style="background:#FFFBEB; border:1px solid #FDE68A; border-radius:10px; padding:0.75rem 0.9rem; margin-top:0.9rem; font-size:0.82rem; color:#92400E; font-weight:700;">
              <i class="fas fa-lightbulb" style="color:#D97706;"></i> ${topic.takeaway}
            </div>
          </div>
          <a href="https://wa.me/?text=${waMsg}" target="_blank" style="display:inline-flex; justify-content:center; align-items:center; gap:8px; background:#10B981; color:#FFFFFF; padding:0.8rem 1.2rem; border-radius:12px; font-weight:900; text-decoration:none;">
            <i class="fab fa-whatsapp"></i> Share Visual Summary with Patient / Family
          </a>
        </div>
      `
    );
  }

  // =========================================================================
  // 7. PRE-PROCEDURE ANXIETY & COMFORT CONCIERGE
  // =========================================================================
  const COMFORT_OPTIONS = [
    'Topical Numbing Gel First',
    'Pause Signal (Hand-Raise)',
    'Explain Every Step Calmly',
    'No Lecture — Gentle Encouragement',
    'Quiet Room / Music / Earphones',
    'Extra Breaks During Treatment'
  ];

  let activeComfortPrefs = [];

  function openComfortConciergeModal(mode = 'patient') {
    const savedProfiles = readStore('comfort_profiles', []);
    if (mode === 'doctor') {
      const listHtml = savedProfiles.length
        ? savedProfiles.map(p => `
            <div style="background:#F0FDFA; border:1.5px solid #5EEAD4; border-radius:12px; padding:0.85rem 1rem;">
              <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; margin-bottom:6px;">
                <strong style="font-size:0.92rem; color:#0F172A;"><i class="fas fa-heart" style="color:#0D9488;"></i> ${p.patientName} ${p.mobile ? `(${p.mobile})` : ''}</strong>
                <span style="font-size:0.72rem; font-weight:800; color:#0F766E;">Comfort Banner Active</span>
              </div>
              <div style="display:flex; flex-wrap:wrap; gap:6px;">
                ${(p.prefs || []).map(pr => `<span style="background:#FFFFFF; border:1px solid #99F6E4; color:#0F766E; padding:3px 9px; border-radius:99px; font-size:0.74rem; font-weight:800;">✓ ${pr}</span>`).join('')}
              </div>
            </div>
          `).join('')
        : `<div style="font-size:0.84rem; color:#64748B;">No patient comfort profiles saved yet. Patients can choose their comfort preferences on the booking form or patient portal.</div>`;

      openModalShell(
        '<i class="fas fa-spa"></i> Anxiety & Comfort Concierge — Chairside Alerts',
        'Teal Comfort Banners showing each patient’s anxiety & comfort preferences before they sit in the chair',
        `<div style="display:flex; flex-direction:column; gap:0.85rem;">${listHtml}</div>`
      );
      return;
    }

    openModalShell(
      '<i class="fas fa-spa"></i> Pre-Procedure Comfort Concierge',
      'Let our dental team know how we can make your visit calm, gentle & anxiety-free',
      renderComfortPatientInner(),
      '600px'
    );
  }

  function renderComfortPatientInner() {
    const preName = (document.getElementById('name')?.value || document.getElementById('patientWelcomeName')?.innerText || '').replace('Welcome, ', '').trim();
    const preMobile = (document.getElementById('mobile')?.value || '').trim();
    return `
      <div style="display:flex; flex-direction:column; gap:1rem;">
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
          <input id="cgsComfortName" type="text" value="${preName}" placeholder="Your Name" style="padding:0.55rem 0.75rem; border-radius:8px; border:1.5px solid #CBD5E1;">
          <input id="cgsComfortMobile" type="tel" value="${preMobile}" placeholder="Mobile (Optional)" style="padding:0.55rem 0.75rem; border-radius:8px; border:1.5px solid #CBD5E1;">
        </div>
        <div>
          <div style="font-size:0.78rem; font-weight:800; color:#475569; text-transform:uppercase; margin-bottom:8px;">Tap Your Comfort Preferences</div>
          <div style="display:flex; flex-wrap:wrap; gap:8px;">
            ${COMFORT_OPTIONS.map(opt => {
              const active = activeComfortPrefs.includes(opt);
              return `<button type="button" onclick="ClinicalGrowthSuite.toggleComfortPref('${opt}')" style="padding:8px 12px; border-radius:99px; font-size:0.8rem; font-weight:800; cursor:pointer; border:1.5px solid ${active ? '#0D9488' : '#CBD5E1'}; background:${active ? '#CCFBF1' : '#F8FAFC'}; color:${active ? '#0F766E' : '#334155'};">${active ? '✓ ' : ''}${opt}</button>`;
            }).join('')}
          </div>
        </div>
        <div id="cgsComfortSavedMsg" style="display:none; background:#ECFDF5; border:1px solid #10B981; color:#065F46; padding:0.75rem; border-radius:10px; font-size:0.82rem; font-weight:800;"></div>
        <button type="button" onclick="ClinicalGrowthSuite.saveComfortProfile()" style="background:#0D9488; color:#FFFFFF; border:none; padding:0.85rem; border-radius:12px; font-weight:900; font-size:0.92rem; cursor:pointer;">
          Save Comfort Preferences for My Doctor
        </button>
      </div>
    `;
  }

  function toggleComfortPref(opt) {
    if (activeComfortPrefs.includes(opt)) {
      activeComfortPrefs = activeComfortPrefs.filter(x => x !== opt);
    } else {
      activeComfortPrefs.push(opt);
    }
    const body = document.getElementById('cgsModalBody');
    if (body) body.innerHTML = renderComfortPatientInner();
  }

  function saveComfortProfile() {
    if (!activeComfortPrefs.length) { alert('Please select at least one comfort preference.'); return; }
    const patientName = (document.getElementById('cgsComfortName')?.value || '').trim() || 'Patient';
    const mobile = (document.getElementById('cgsComfortMobile')?.value || '').trim();
    const list = readStore('comfort_profiles', []);
    list.unshift({ patientName, mobile, prefs: [...activeComfortPrefs], createdAt: new Date().toISOString() });
    writeStore('comfort_profiles', list.slice(0, 100));

    const reasonEl = document.getElementById('reason');
    if (reasonEl && !reasonEl.value.includes('[Comfort:')) {
      const tag = `[Comfort: ${activeComfortPrefs.join(', ')}]`;
      reasonEl.value = reasonEl.value ? `${reasonEl.value} ${tag}` : tag;
      reasonEl.dispatchEvent(new Event('input', { bubbles: true }));
    }

    const msg = document.getElementById('cgsComfortSavedMsg');
    if (msg) {
      msg.style.display = 'block';
      msg.innerHTML = `<i class="fas fa-check-circle"></i> Saved! Your doctor will see a Teal Comfort Banner for your visit.`;
    }
  }

  // =========================================================================
  // 8. "MORNING HUDDLE" 60-SECOND DAILY CLINIC BRIEFING (#2)
  // =========================================================================
  async function openMorningHuddleModal() {
    let appts = [];
    if (window.dbAPI && typeof window.dbAPI.getAppointments === 'function') {
      try { appts = await window.dbAPI.getAppointments(); } catch (e) {}
    }
    const todayStr = new Date().toISOString().split('T')[0];
    const todaysAppts = (appts || []).filter(a => String(a.date || '').startsWith(todayStr));
    const displayAppts = todaysAppts.length ? todaysAppts : (appts || []).filter(a => String(a.status || '').toLowerCase() !== 'cancelled').slice(0, 6);

    const comfortProfiles = readStore('comfort_profiles', []);
    const comfortNames = new Set(comfortProfiles.map(c => String(c.patientName || '').toLowerCase().trim()));
    const flaggedAppts = displayAppts.filter(a =>
      (a.medicalAlerts && a.medicalAlerts.length) ||
      String(a.reason || '').includes('[Comfort:') ||
      comfortNames.has(String(a.name || '').toLowerCase().trim())
    );
    const pendingAppts = displayAppts.filter(a => ['pending', ''].includes(String(a.status || '').toLowerCase()));
    const highValueAppts = displayAppts.filter(a => /implant|crown|rct|root canal|aligner|veneer|ortho/i.test(String(a.reason || '')));

    let labCases = [];
    try {
      labCases = JSON.parse(localStorage.getItem(`dental_lab_cases_${getTenantId()}`) || localStorage.getItem('dentalLabCases') || '[]');
    } catch (e) {}
    const pendingLabs = (labCases || []).filter(l => !['delivered', 'completed', 'fitted'].includes(String(l.status || '').toLowerCase())).slice(0, 5);

    openModalShell(
      '<i class="fas fa-sun"></i> Morning Huddle — 60-Second Daily Clinic Briefing',
      `Live Readiness Summary for ${todayStr} • ${displayAppts.length} Scheduled Visit(s)`,
      `
        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(260px, 1fr)); gap:1rem;">
          <div style="background:#F0FDFA; border:1.5px solid #99F6E4; border-radius:14px; padding:1rem;">
            <div style="font-weight:900; font-size:0.88rem; color:#0F766E; margin-bottom:6px;"><i class="fas fa-gem"></i> High-Value Procedures (${highValueAppts.length})</div>
            ${highValueAppts.length ? highValueAppts.map(a => `<div style="font-size:0.8rem; color:#115E59; margin-bottom:4px;">• <strong>${a.name}</strong> (${a.time || 'TBD'}) — ${String(a.reason || '').slice(0, 48)}</div>`).join('') : '<div style="font-size:0.8rem; color:#64748B;">No high-ticket restorative/ortho cases tagged yet.</div>'}
          </div>
          <div style="background:#FEF2F2; border:1.5px solid #FECACA; border-radius:14px; padding:1rem;">
            <div style="font-weight:900; font-size:0.88rem; color:#991B1B; margin-bottom:6px;"><i class="fas fa-heartbeat"></i> Medical Alerts &amp; Comfort Banners (${flaggedAppts.length})</div>
            ${flaggedAppts.length ? flaggedAppts.map(a => `<div style="font-size:0.8rem; color:#7F1D1D; margin-bottom:4px;">• <strong>${a.name}</strong> (${a.time || 'TBD'}) — Review chart before seating</div>`).join('') : '<div style="font-size:0.8rem; color:#64748B;">No special medical or anxiety flags in active queue.</div>'}
          </div>
          <div style="background:#FFFBEB; border:1.5px solid #FDE68A; border-radius:14px; padding:1rem;">
            <div style="font-weight:900; font-size:0.88rem; color:#92400E; margin-bottom:6px;"><i class="fas fa-flask"></i> Pending Lab Crowns &amp; Cases (${pendingLabs.length})</div>
            ${pendingLabs.length ? pendingLabs.map(l => `<div style="font-size:0.8rem; color:#78350F; margin-bottom:4px;">• <strong>${l.patientName || l.patient || 'Case'}</strong> — ${l.workType || l.caseType || 'Crown/Lab'} (${l.status || 'In Lab'})</div>`).join('') : '<div style="font-size:0.8rem; color:#64748B;">All prosthetic lab cases are marked ready/delivered.</div>'}
          </div>
          <div style="background:#EFF6FF; border:1.5px solid #BFDBFE; border-radius:14px; padding:1rem;">
            <div style="font-weight:900; font-size:0.88rem; color:#1E40AF; margin-bottom:6px;"><i class="fas fa-clock"></i> Unconfirmed Slots (${pendingAppts.length})</div>
            ${pendingAppts.length ? pendingAppts.slice(0, 4).map(a => {
              const ph = String(a.mobile || '').replace(/[^\d]/g, '');
              const wa = encodeURIComponent(`Hello ${a.name}, quick reminder for your dental visit at ${getClinicName()} (${a.date || todayStr} at ${a.time || ''}). Reply YES to confirm!`);
              return `<div style="display:flex; justify-content:space-between; align-items:center; gap:6px; font-size:0.8rem; margin-bottom:5px;"><span><strong>${a.name}</strong> (${a.time || 'TBD'})</span>${ph ? `<a href="https://wa.me/${ph}?text=${wa}" target="_blank" style="background:#10B981; color:#FFFFFF; padding:2px 8px; border-radius:6px; font-size:0.72rem; font-weight:800; text-decoration:none;">Confirm</a>` : ''}</div>`;
            }).join('') : '<div style="font-size:0.8rem; color:#64748B;">All upcoming slots confirmed!</div>'}
          </div>
        </div>
      `
    );
  }

  // =========================================================================
  // 9. SMART "ANTIBIOTIC & PHARMACOLOGY SAFETY GUARD" (#3)
  // =========================================================================
  let pharmaState = {
    risk: 'Pregnancy / Lactation',
    drug: 'Ibuprofen (NSAID)',
    pedWeightKg: 22
  };

  const PHARMA_RULES = {
    'Pregnancy / Lactation': {
      'Ibuprofen (NSAID)': { status: 'AVOID (3rd Trimester)', color: '#DC2626', bg: '#FEF2F2', note: 'NSAIDs are contraindicated in the 3rd trimester (premature ductus arteriosus closure).', alt: 'Use Paracetamol / Acetaminophen 500–650 mg.' },
      'Metronidazole': { status: 'CAUTION (Avoid 1st Trimester)', color: '#D97706', bg: '#FFFBEB', note: 'Avoid in 1st trimester and lactation if possible.', alt: 'Prefer Amoxicillin (Category B) when clinically appropriate.' },
      'Amoxicillin': { status: 'SAFE (Category B)', color: '#059669', bg: '#ECFDF5', note: 'First-line dental antibiotic in pregnancy when no penicillin allergy exists.', alt: 'Standard 500 mg TID if indicated.' },
      'Paracetamol / Acetaminophen': { status: 'SAFE (First-Line Analgesic)', color: '#059669', bg: '#ECFDF5', note: 'Safest analgesic option across trimesters at standard therapeutic dose.', alt: 'Max 3 g/day.' },
      'Lidocaine + Epinephrine': { status: 'SAFE (Aspirate & Limit Dose)', color: '#059669', bg: '#ECFDF5', note: '2% Lidocaine with 1:100,000 epinephrine is safe in 2nd trimester & emergencies.', alt: 'Use minimal effective carpules.' }
    },
    'Blood Thinners (Warfarin / Aspirin)': {
      'Ibuprofen (NSAID)': { status: 'AVOID (Bleeding Risk)', color: '#DC2626', bg: '#FEF2F2', note: 'NSAIDs increase GI bleeding and potentiate anticoagulants.', alt: 'Use Paracetamol / Acetaminophen instead.' },
      'Metronidazole': { status: 'AVOID WITH WARFARIN', color: '#DC2626', bg: '#FEF2F2', note: 'Inhibits warfarin metabolism and spikes INR/bleeding risk.', alt: 'Prefer Amoxicillin or Azithromycin.' },
      'Amoxicillin': { status: 'CAUTION (Monitor INR)', color: '#D97706', bg: '#FFFBEB', note: 'Mild INR elevation possible with prolonged courses.', alt: 'Keep course short (3–5 days) and check recent INR.' }
    },
    'Kidney Impairment': {
      'Ibuprofen (NSAID)': { status: 'AVOID (Nephrotoxic)', color: '#DC2626', bg: '#FEF2F2', note: 'NSAIDs reduce renal perfusion and can precipitate acute kidney injury.', alt: 'Use Paracetamol / Acetaminophen.' },
      'Amoxicillin': { status: 'CAUTION (Dose Adjust if eGFR <30)', color: '#D97706', bg: '#FFFBEB', note: 'Extend dosing interval to q12h–q24h in severe CKD.', alt: 'Verify renal function.' }
    },
    'Liver Impairment': {
      'Paracetamol / Acetaminophen': { status: 'CAUTION (Reduce Max Dose)', color: '#D97706', bg: '#FFFBEB', note: 'Limit total daily dose to <=2 g/day; avoid in severe hepatic failure.', alt: 'Consult physician before prolonged use.' },
      'Metronidazole': { status: 'CAUTION (Reduce Dose 50%)', color: '#D97706', bg: '#FFFBEB', note: 'Hepatically metabolized; reduce dose in cirrhosis.', alt: 'Prefer Amoxicillin if no allergy.' }
    },
    'Pediatric Patient': {
      'Amoxicillin': { status: 'WEIGHT-BASED DOSE', color: '#0284C7', bg: '#EFF6FF', note: 'Standard pediatric dental dose: 25–50 mg/kg/day divided every 8 hours.', alt: 'Verify penicillin allergy first.' },
      'Ibuprofen (NSAID)': { status: 'WEIGHT-BASED DOSE', color: '#0284C7', bg: '#EFF6FF', note: 'Pediatric analgesic dose: 5–10 mg/kg/dose every 6–8 hours (age >=6 months).', alt: 'Give after food.' },
      'Paracetamol / Acetaminophen': { status: 'WEIGHT-BASED DOSE', color: '#0284C7', bg: '#EFF6FF', note: 'Pediatric analgesic dose: 10–15 mg/kg/dose every 4–6 hours.', alt: 'Max 5 doses/24h.' }
    }
  };

  function getPharmaEvaluation() {
    const rule = (PHARMA_RULES[pharmaState.risk] && PHARMA_RULES[pharmaState.risk][pharmaState.drug]) || {
      status: 'STANDARD CLINICAL CHECK',
      color: '#059669',
      bg: '#ECFDF5',
      note: 'No major specific flag mapped for this pair — confirm patient allergies & renal/hepatic baseline.',
      alt: 'Follow standard dental formulary.'
    };
    let pedCalc = '';
    if (pharmaState.risk === 'Pediatric Patient') {
      const w = Math.max(5, Number(pharmaState.pedWeightKg) || 20);
      if (pharmaState.drug === 'Amoxicillin') {
        pedCalc = `Calculated for ${w} kg: ~${Math.round((w * 30) / 3)}–${Math.round((w * 50) / 3)} mg per dose (3× daily).`;
      } else if (pharmaState.drug === 'Ibuprofen (NSAID)') {
        pedCalc = `Calculated for ${w} kg: ${Math.round(w * 5)}–${Math.round(w * 10)} mg per dose (q6–8h).`;
      } else if (pharmaState.drug === 'Paracetamol / Acetaminophen') {
        pedCalc = `Calculated for ${w} kg: ${Math.round(w * 10)}–${Math.round(w * 15)} mg per dose (q4–6h).`;
      }
    }
    return { ...rule, pedCalc };
  }

  function openPharmacologyGuardModal() {
    openModalShell(
      '<i class="fas fa-pills"></i> Smart Antibiotic & Pharmacology Safety Guard',
      'Cross-check dental medications against high-risk conditions & calculate pediatric weight-based doses',
      renderPharmaGuardInner(),
      '660px'
    );
  }

  function renderPharmaGuardInner() {
    const risks = Object.keys(PHARMA_RULES);
    const drugs = ['Amoxicillin', 'Metronidazole', 'Ibuprofen (NSAID)', 'Paracetamol / Acetaminophen', 'Lidocaine + Epinephrine'];
    const evalRes = getPharmaEvaluation();
    return `
      <div style="display:flex; flex-direction:column; gap:1rem;">
        <div>
          <div style="font-size:0.76rem; font-weight:800; color:#475569; text-transform:uppercase; margin-bottom:6px;">1. Patient Risk Profile</div>
          <div style="display:flex; flex-wrap:wrap; gap:6px;">
            ${risks.map(r => `<button type="button" onclick="ClinicalGrowthSuite.updatePharma({risk:'${r}'})" style="padding:7px 11px; border-radius:99px; font-size:0.76rem; font-weight:800; cursor:pointer; border:1.5px solid ${pharmaState.risk === r ? '#0D9488' : '#CBD5E1'}; background:${pharmaState.risk === r ? '#0D9488' : '#FFFFFF'}; color:${pharmaState.risk === r ? '#FFFFFF' : '#334155'};">${r}</button>`).join('')}
          </div>
        </div>
        ${pharmaState.risk === 'Pediatric Patient' ? `
          <div style="display:flex; align-items:center; gap:10px; background:#F8FAFC; padding:0.75rem 1rem; border-radius:10px; border:1px solid #E2E8F0;">
            <label style="font-size:0.82rem; font-weight:800; color:#0F172A;">Child Weight (kg):</label>
            <input type="number" min="5" max="70" value="${pharmaState.pedWeightKg}" oninput="ClinicalGrowthSuite.updatePharma({pedWeightKg:Number(this.value)})" style="width:90px; padding:0.4rem 0.6rem; border-radius:8px; border:1.5px solid #0D9488;">
          </div>
        ` : ''}
        <div>
          <div style="font-size:0.76rem; font-weight:800; color:#475569; text-transform:uppercase; margin-bottom:6px;">2. Planned Medication</div>
          <div style="display:flex; flex-wrap:wrap; gap:6px;">
            ${drugs.map(d => `<button type="button" onclick="ClinicalGrowthSuite.updatePharma({drug:'${d}'})" style="padding:7px 11px; border-radius:99px; font-size:0.76rem; font-weight:800; cursor:pointer; border:1.5px solid ${pharmaState.drug === d ? '#4F46E5' : '#CBD5E1'}; background:${pharmaState.drug === d ? '#EEF2FF' : '#FFFFFF'}; color:${pharmaState.drug === d ? '#4338CA' : '#334155'};">${d}</button>`).join('')}
          </div>
        </div>
        <div style="background:${evalRes.bg}; border:1.5px solid ${evalRes.color}; border-radius:14px; padding:1rem;">
          <div style="font-size:0.74rem; font-weight:900; color:${evalRes.color}; text-transform:uppercase;">${evalRes.status}</div>
          <div style="font-size:0.9rem; font-weight:800; color:#0F172A; margin:4px 0;">${evalRes.note}</div>
          ${evalRes.pedCalc ? `<div style="font-size:0.84rem; font-weight:900; color:#0369A1; margin:4px 0;"><i class="fas fa-calculator"></i> ${evalRes.pedCalc}</div>` : ''}
          <div style="font-size:0.8rem; color:#334155; margin-top:4px;"><strong>Recommendation:</strong> ${evalRes.alt}</div>
        </div>
      </div>
    `;
  }

  function updatePharma(patch) {
    pharmaState = { ...pharmaState, ...patch };
    const body = document.getElementById('cgsModalBody');
    if (body) body.innerHTML = renderPharmaGuardInner();
  }

  // =========================================================================
  // 10. POST-SURGERY "SMART BLEEDING & DRY-SOCKET RECOVERY CHECK" (#5)
  // =========================================================================
  function openPostSurgeryCheckModal(mode = 'patient') {
    const alerts = readStore('postop_red_alerts', []);
    if (mode === 'doctor') {
      openModalShell(
        '<i class="fas fa-first-aid"></i> Post-Surgery Red-Flag Recovery Alerts',
        'Patients reporting severe Day-3+ pain, uncontrolled bleeding, or fever after extraction/implant',
        alerts.length
          ? alerts.map(a => `
              <div style="background:#FEF2F2; border:1.5px solid #FCA5A5; border-radius:12px; padding:0.9rem; margin-bottom:8px;">
                <div style="font-weight:900; color:#991B1B; font-size:0.92rem;">🚨 ${a.patientName} (${a.mobile || 'No phone'}) — ${a.symptom}</div>
                <div style="font-size:0.78rem; color:#7F1D1D; margin-top:3px;">Reported: ${new Date(a.createdAt).toLocaleString()}</div>
              </div>
            `).join('')
          : '<div style="font-size:0.85rem; color:#64748B;">No post-surgery red-flag alerts reported.</div>'
      );
      return;
    }

    openModalShell(
      '<i class="fas fa-first-aid"></i> Post-Surgery Smart Recovery & Bleeding Check',
      'Instant guidance after tooth extraction or implant placement',
      `
        <div id="cgsPostOpBody" style="display:flex; flex-direction:column; gap:0.9rem;">
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
            <input id="cgsPostOpName" type="text" placeholder="Your Name" style="padding:0.55rem 0.75rem; border-radius:8px; border:1.5px solid #CBD5E1;">
            <input id="cgsPostOpMobile" type="tel" placeholder="Mobile Number" style="padding:0.55rem 0.75rem; border-radius:8px; border:1.5px solid #CBD5E1;">
          </div>
          <div style="font-size:0.78rem; font-weight:800; color:#475569; text-transform:uppercase;">What are you experiencing?</div>
          <div style="display:grid; grid-template-columns:1fr; gap:8px;">
            <button type="button" onclick="ClinicalGrowthSuite.evaluatePostOp('normal_oozing', false)" style="text-align:left; background:#ECFDF5; border:1.5px solid #10B981; border-radius:10px; padding:0.75rem 1rem; font-weight:800; color:#065F46; cursor:pointer;">Mild Pink Saliva / Light Oozing (First 24 hrs)</button>
            <button type="button" onclick="ClinicalGrowthSuite.evaluatePostOp('normal_swelling', false)" style="text-align:left; background:#ECFDF5; border:1.5px solid #10B981; border-radius:10px; padding:0.75rem 1rem; font-weight:800; color:#065F46; cursor:pointer;">Mild Cheek Swelling or Jaw Stiffness (Day 1–2)</button>
            <button type="button" onclick="ClinicalGrowthSuite.evaluatePostOp('Dry Socket Alert (Severe Day-3+ Pain)', true)" style="text-align:left; background:#FEF2F2; border:1.5px solid #EF4444; border-radius:10px; padding:0.75rem 1rem; font-weight:800; color:#991B1B; cursor:pointer;">🚨 Severe Throbbing Pain Worsening on Day 3+ (Dry Socket Risk)</button>
            <button type="button" onclick="ClinicalGrowthSuite.evaluatePostOp('Uncontrolled Bright Red Bleeding', true)" style="text-align:left; background:#FEF2F2; border:1.5px solid #EF4444; border-radius:10px; padding:0.75rem 1rem; font-weight:800; color:#991B1B; cursor:pointer;">🚨 Heavy Bright-Red Bleeding Not Stopping After 30 Min Gauze Bite</button>
            <button type="button" onclick="ClinicalGrowthSuite.evaluatePostOp('Fever / Pus / Foul Taste', true)" style="text-align:left; background:#FEF2F2; border:1.5px solid #EF4444; border-radius:10px; padding:0.75rem 1rem; font-weight:800; color:#991B1B; cursor:pointer;">🚨 Fever, Pus, or Spreading Swelling</button>
          </div>
          <div id="cgsPostOpResult"></div>
        </div>
      `,
      '600px'
    );
  }

  function evaluatePostOp(symptom, isRedFlag) {
    const resEl = document.getElementById('cgsPostOpResult');
    if (!resEl) return;
    if (!isRedFlag) {
      const tip = symptom === 'normal_oozing'
        ? 'Light pink-tinged saliva is completely normal for 24 hours. Bite firmly on a clean damp gauze pad for 30 minutes, avoid spitting, straws, and hot drinks today.'
        : 'Peak swelling occurs at 24–48 hours. Apply an ice pack (15 min on / 15 min off) today, sleep slightly elevated, and take prescribed medications on schedule.';
      resEl.innerHTML = `
        <div style="background:#ECFDF5; border:1.5px solid #10B981; border-radius:12px; padding:1rem; color:#065F46;">
          <div style="font-weight:900; margin-bottom:4px;"><i class="fas fa-check-circle"></i> Normal Healing Milestone</div>
          <div style="font-size:0.84rem; line-height:1.5;">${tip}</div>
        </div>
      `;
    } else {
      const patientName = (document.getElementById('cgsPostOpName')?.value || '').trim() || 'Surgical Patient';
      const mobile = (document.getElementById('cgsPostOpMobile')?.value || '').trim();
      const alerts = readStore('postop_red_alerts', []);
      alerts.unshift({ patientName, mobile, symptom, createdAt: new Date().toISOString() });
      writeStore('postop_red_alerts', alerts.slice(0, 50));
      resEl.innerHTML = `
        <div style="background:#FEF2F2; border:1.5px solid #DC2626; border-radius:12px; padding:1rem; color:#991B1B;">
          <div style="font-weight:900; margin-bottom:4px;"><i class="fas fa-exclamation-triangle"></i> Priority Doctor Call Alert Logged</div>
          <div style="font-size:0.84rem; line-height:1.5;">We have flagged <strong>${symptom}</strong> for our dental team. Bite gently on sterile gauze and contact the clinic immediately for a priority same-day check.</div>
        </div>
      `;
    }
  }

  // =========================================================================
  // 11. CHAIRSIDE "SPLIT-PAY & EMI / BNPL" CALCULATOR
  // =========================================================================
  let emiState = { amount: 45000, currency: '₹', downPct: 20, annualRate: 0, patientName: '', mobile: '' };

  function openEmiSplitModal(prefillAmount = null) {
    if (prefillAmount && Number(prefillAmount) > 0) emiState.amount = Number(prefillAmount);
    openModalShell(
      '<i class="fas fa-calculator"></i> Chairside Split-Pay &amp; Monthly EMI Estimator',
      'Eliminate sticker shock on Implants, Aligners &amp; Crowns — share a 3/6/12-month plan on WhatsApp',
      renderEmiCalcInner(),
      '660px'
    );
  }

  function calcMonthlyPayment(principal, months, annualRatePct) {
    if (principal <= 0) return 0;
    const r = (Number(annualRatePct) || 0) / 100 / 12;
    if (r === 0) return Math.round(principal / months);
    return Math.round((principal * r * Math.pow(1 + r, months)) / (Math.pow(1 + r, months) - 1));
  }

  function renderEmiCalcInner() {
    const amt = Math.max(0, Number(emiState.amount) || 0);
    const down = Math.round(amt * ((Number(emiState.downPct) || 0) / 100));
    const financed = Math.max(0, amt - down);
    const m3 = calcMonthlyPayment(financed, 3, emiState.annualRate);
    const m6 = calcMonthlyPayment(financed, 6, emiState.annualRate);
    const m12 = calcMonthlyPayment(financed, 12, emiState.annualRate);
    const cur = emiState.currency || '₹';
    const cleanPhone = String(emiState.mobile || '').replace(/[^\d]/g, '');
    const waText = encodeURIComponent(
      `Hello${emiState.patientName ? ' ' + emiState.patientName : ''}, here is your flexible care plan from ${getClinicName()}:\n` +
      `• Total Treatment Fee: ${cur}${amt.toLocaleString()}\n` +
      `• Today's Down Payment (${emiState.downPct}%): ${cur}${down.toLocaleString()}\n` +
      `• Monthly Options (${emiState.annualRate}% APR): ${cur}${m3.toLocaleString()}/mo (3 mo) | ${cur}${m6.toLocaleString()}/mo (6 mo) | ${cur}${m12.toLocaleString()}/mo (12 mo)\nReply with 3, 6, or 12 to confirm!`
    );

    return `
      <div style="display:flex; flex-direction:column; gap:1rem;">
        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(140px, 1fr)); gap:8px;">
          <div>
            <label style="font-size:0.72rem; font-weight:800; color:#475569; display:block; margin-bottom:3px;">Currency</label>
            <select onchange="ClinicalGrowthSuite.updateEmiCalc({currency:this.value})" style="width:100%; padding:0.5rem; border-radius:8px; border:1.5px solid #CBD5E1; height:auto;">
              ${['₹', '$', 'AED ', '€', '£'].map(c => `<option value="${c}" ${cur === c ? 'selected' : ''}>${c.trim()}</option>`).join('')}
            </select>
          </div>
          <div>
            <label style="font-size:0.72rem; font-weight:800; color:#475569; display:block; margin-bottom:3px;">Treatment Fee</label>
            <input type="number" min="0" value="${amt}" oninput="ClinicalGrowthSuite.updateEmiCalc({amount:Number(this.value)})" style="width:100%; padding:0.5rem; border-radius:8px; border:1.5px solid #0D9488; font-weight:800;">
          </div>
          <div>
            <label style="font-size:0.72rem; font-weight:800; color:#475569; display:block; margin-bottom:3px;">Down Payment (%)</label>
            <input type="number" min="0" max="80" value="${emiState.downPct}" oninput="ClinicalGrowthSuite.updateEmiCalc({downPct:Number(this.value)})" style="width:100%; padding:0.5rem; border-radius:8px; border:1.5px solid #CBD5E1;">
          </div>
          <div>
            <label style="font-size:0.72rem; font-weight:800; color:#475569; display:block; margin-bottom:3px;">Interest % (0 = No-Cost)</label>
            <input type="number" min="0" max="30" step="0.5" value="${emiState.annualRate}" oninput="ClinicalGrowthSuite.updateEmiCalc({annualRate:Number(this.value)})" style="width:100%; padding:0.5rem; border-radius:8px; border:1.5px solid #CBD5E1;">
          </div>
        </div>

        <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:10px;">
          <div style="background:#F0FDFA; border:1.5px solid #99F6E4; border-radius:12px; padding:0.85rem; text-align:center;">
            <div style="font-size:0.72rem; font-weight:800; color:#0F766E;">3 MONTHS</div>
            <div style="font-size:1.25rem; font-weight:900; color:#0F172A; margin:3px 0;">${cur}${m3.toLocaleString()}/mo</div>
          </div>
          <div style="background:#ECFDF5; border:2px solid #10B981; border-radius:12px; padding:0.85rem; text-align:center;">
            <div style="font-size:0.72rem; font-weight:800; color:#047857;">6 MONTHS (POPULAR)</div>
            <div style="font-size:1.25rem; font-weight:900; color:#065F46; margin:3px 0;">${cur}${m6.toLocaleString()}/mo</div>
          </div>
          <div style="background:#EFF6FF; border:1.5px solid #BFDBFE; border-radius:12px; padding:0.85rem; text-align:center;">
            <div style="font-size:0.72rem; font-weight:800; color:#1D4ED8;">12 MONTHS</div>
            <div style="font-size:1.25rem; font-weight:900; color:#0F172A; margin:3px 0;">${cur}${m12.toLocaleString()}/mo</div>
          </div>
        </div>

        <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
          <input type="text" value="${emiState.patientName}" placeholder="Patient Name (Optional)" oninput="emiState.patientName=this.value" style="padding:0.55rem 0.75rem; border-radius:8px; border:1.5px solid #CBD5E1;">
          <input type="tel" value="${emiState.mobile}" placeholder="WhatsApp Number (Optional)" oninput="ClinicalGrowthSuite.updateEmiCalc({mobile:this.value})" style="padding:0.55rem 0.75rem; border-radius:8px; border:1.5px solid #CBD5E1;">
        </div>

        <a href="https://wa.me/${cleanPhone}?text=${waText}" target="_blank" style="display:inline-flex; justify-content:center; align-items:center; gap:8px; background:#10B981; color:#FFFFFF; padding:0.8rem; border-radius:12px; font-weight:900; text-decoration:none;">
          <i class="fab fa-whatsapp"></i> Send Monthly Payment Schedule on WhatsApp
        </a>
      </div>
    `;
  }

  function updateEmiCalc(patch) {
    emiState = { ...emiState, ...patch };
    const body = document.getElementById('cgsModalBody');
    if (body) body.innerHTML = renderEmiCalcInner();
  }

  // =========================================================================
  // 12. UNFINISHED TREATMENT & QUOTE REVENUE RECOVERY ENGINE
  // =========================================================================
  function openRevenueRecoveryModal() {
    const items = readStore('recovery_quotes', []);
    const openItems = items.filter(i => i.status !== 'won');
    const recoverableTotal = openItems.reduce((sum, i) => sum + (Number(i.value) || 0), 0);

    const listHtml = items.length
      ? items.map((item, idx) => {
          const cleanPhone = String(item.mobile || '').replace(/[^\d]/g, '');
          const msg = encodeURIComponent(`Hello ${item.patientName}, checking in from ${getClinicName()} regarding your recommended ${item.procedure}. Completing it on time protects your tooth and avoids higher future costs — reply to reserve a priority slot this week!`);
          return `
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; background:${item.status === 'won' ? '#ECFDF5' : '#FFFFFF'}; border:1.5px solid ${item.status === 'won' ? '#10B981' : '#E2E8F0'}; border-radius:12px; padding:0.8rem 0.95rem;">
              <div>
                <div style="font-weight:900; font-size:0.9rem; color:#0F172A;">${item.patientName} • <span style="color:#0D9488;">${item.currency || '₹'}${Number(item.value || 0).toLocaleString()}</span></div>
                <div style="font-size:0.76rem; color:#475569;">${item.procedure} • Status: <strong>${item.status === 'won' ? 'Recovered ✓' : 'Pending Follow-Up'}</strong></div>
              </div>
              <div style="display:flex; gap:6px; align-items:center;">
                ${cleanPhone && item.status !== 'won' ? `<a href="https://wa.me/${cleanPhone}?text=${msg}" target="_blank" style="background:#10B981; color:#FFFFFF; padding:5px 10px; border-radius:8px; font-size:0.74rem; font-weight:800; text-decoration:none;"><i class="fab fa-whatsapp"></i> Follow Up</a>` : ''}
                ${item.status !== 'won' ? `<button type="button" onclick="ClinicalGrowthSuite.markRecoveryWon(${idx})" style="background:#0D9488; color:#FFFFFF; border:none; padding:5px 10px; border-radius:8px; font-size:0.74rem; font-weight:800; cursor:pointer;">Mark Booked</button>` : ''}
                <button type="button" onclick="ClinicalGrowthSuite.removeRecoveryQuote(${idx})" style="background:#FEE2E2; color:#DC2626; border:none; padding:5px 9px; border-radius:8px; font-size:0.74rem; font-weight:800; cursor:pointer;">&times;</button>
              </div>
            </div>
          `;
        }).join('')
      : `<div style="font-size:0.84rem; color:#64748B;">No pending quotes logged yet. Add unfinished crowns, implants, or aligner quotes below to recover dormant clinic revenue.</div>`;

    openModalShell(
      '<i class="fas fa-hand-holding-usd"></i> Unfinished Treatment &amp; Quote Revenue Recovery',
      `Recoverable Pipeline: ₹/${openItems.length ? recoverableTotal.toLocaleString() : '0'} across ${openItems.length} pending case(s)`,
      `
        <div style="display:flex; flex-direction:column; gap:1rem;">
          <div style="background:#FFFBEB; border:1.5px solid #FDE68A; border-radius:14px; padding:1rem;">
            <div style="font-weight:800; font-size:0.85rem; color:#92400E; margin-bottom:8px;">Log Unfinished Treatment or Undecided Quote</div>
            <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(140px, 1fr)); gap:8px;">
              <input id="cgsRecName" type="text" placeholder="Patient Name" style="padding:0.55rem; border-radius:8px; border:1.5px solid #CBD5E1;">
              <input id="cgsRecMobile" type="tel" placeholder="WhatsApp Number" style="padding:0.55rem; border-radius:8px; border:1.5px solid #CBD5E1;">
              <input id="cgsRecProc" type="text" placeholder="e.g. Zirconia Crown after RCT" style="padding:0.55rem; border-radius:8px; border:1.5px solid #CBD5E1;">
              <input id="cgsRecVal" type="number" placeholder="Est. Value (e.g. 12000)" style="padding:0.55rem; border-radius:8px; border:1.5px solid #CBD5E1;">
              <button type="button" onclick="ClinicalGrowthSuite.addRecoveryQuote()" style="background:#D97706; color:#FFFFFF; border:none; border-radius:8px; font-weight:800; padding:0.55rem; cursor:pointer;">+ Add to Recovery</button>
            </div>
          </div>
          <div style="display:flex; flex-direction:column; gap:8px;">${listHtml}</div>
        </div>
      `
    );
  }

  function addRecoveryQuote() {
    const patientName = (document.getElementById('cgsRecName')?.value || '').trim();
    const mobile = (document.getElementById('cgsRecMobile')?.value || '').trim();
    const procedure = (document.getElementById('cgsRecProc')?.value || '').trim();
    const value = Number(document.getElementById('cgsRecVal')?.value || 0);
    if (!patientName || !procedure) { alert('Enter patient name and treatment.'); return; }
    const list = readStore('recovery_quotes', []);
    list.unshift({ patientName, mobile, procedure, value, currency: '₹', status: 'pending', createdAt: new Date().toISOString() });
    writeStore('recovery_quotes', list);
    openRevenueRecoveryModal();
  }

  function markRecoveryWon(idx) {
    const list = readStore('recovery_quotes', []);
    if (list[idx]) list[idx].status = 'won';
    writeStore('recovery_quotes', list);
    openRevenueRecoveryModal();
  }

  function removeRecoveryQuote(idx) {
    const list = readStore('recovery_quotes', []);
    list.splice(idx, 1);
    writeStore('recovery_quotes', list);
    openRevenueRecoveryModal();
  }

  // =========================================================================
  // 13. "FAMILY HOUSEHOLD RECALL LINKER" (MULTI-CHAIR FAMILY BOOKINGS)
  // =========================================================================
  function openFamilyRecallModal() {
    const households = readStore('family_households', []);
    const listHtml = households.length
      ? households.map((h, idx) => {
          const cleanPhone = String(h.mobile || '').replace(/[^\d]/g, '');
          const msg = encodeURIComponent(`Hello ${h.headName}, it's time for your family's 6-month dental checkup & hygiene clean at ${getClinicName()} (${h.members}). Reply to reserve back-to-back family chairs!`);
          return `
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; background:#FFFFFF; border:1.5px solid #E2E8F0; border-radius:12px; padding:0.8rem 0.95rem;">
              <div>
                <div style="font-weight:900; font-size:0.9rem; color:#0F172A;"><i class="fas fa-users" style="color:#0D9488;"></i> ${h.headName} Household</div>
                <div style="font-size:0.76rem; color:#475569;">Members: <strong>${h.members}</strong> • Next Due: ${h.dueMonth || 'This Month'}</div>
              </div>
              <div style="display:flex; gap:6px;">
                ${cleanPhone ? `<a href="https://wa.me/${cleanPhone}?text=${msg}" target="_blank" style="background:#10B981; color:#FFFFFF; padding:5px 10px; border-radius:8px; font-size:0.74rem; font-weight:800; text-decoration:none;"><i class="fab fa-whatsapp"></i> Book Family Block</a>` : ''}
                <button type="button" onclick="ClinicalGrowthSuite.removeFamilyHousehold(${idx})" style="background:#FEE2E2; color:#DC2626; border:none; padding:5px 9px; border-radius:8px; font-size:0.74rem; font-weight:800; cursor:pointer;">&times;</button>
              </div>
            </div>
          `;
        }).join('')
      : `<div style="font-size:0.84rem; color:#64748B;">No family households linked yet. Group spouses, kids &amp; parents below to book 3–4 hygiene chairs in one WhatsApp invite.</div>`;

    openModalShell(
      '<i class="fas fa-users"></i> Family Household Recall Linker',
      'Turn 1 hygiene reminder into 3–4 back-to-back family chair bookings',
      `
        <div style="display:flex; flex-direction:column; gap:1rem;">
          <div style="background:#F0FDFA; border:1.5px solid #99F6E4; border-radius:14px; padding:1rem;">
            <div style="font-weight:800; font-size:0.85rem; color:#0F766E; margin-bottom:8px;">Link New Family Household</div>
            <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(150px, 1fr)); gap:8px;">
              <input id="cgsFamHead" type="text" placeholder="Primary Contact Name" style="padding:0.55rem; border-radius:8px; border:1.5px solid #CBD5E1;">
              <input id="cgsFamMobile" type="tel" placeholder="Family WhatsApp" style="padding:0.55rem; border-radius:8px; border:1.5px solid #CBD5E1;">
              <input id="cgsFamMembers" type="text" placeholder="Members (e.g. Spouse + 2 Kids)" style="padding:0.55rem; border-radius:8px; border:1.5px solid #CBD5E1;">
              <button type="button" onclick="ClinicalGrowthSuite.addFamilyHousehold()" style="background:#0D9488; color:#FFFFFF; border:none; border-radius:8px; font-weight:800; padding:0.55rem; cursor:pointer;">+ Link Family</button>
            </div>
          </div>
          <div style="display:flex; flex-direction:column; gap:8px;">${listHtml}</div>
        </div>
      `
    );
  }

  function addFamilyHousehold() {
    const headName = (document.getElementById('cgsFamHead')?.value || '').trim();
    const mobile = (document.getElementById('cgsFamMobile')?.value || '').trim();
    const members = (document.getElementById('cgsFamMembers')?.value || '').trim();
    if (!headName || !members) { alert('Enter primary contact name and family members.'); return; }
    const list = readStore('family_households', []);
    list.unshift({ headName, mobile, members, dueMonth: 'Ready for Recall', createdAt: new Date().toISOString() });
    writeStore('family_households', list);
    openFamilyRecallModal();
  }

  function removeFamilyHousehold(idx) {
    const list = readStore('family_households', []);
    list.splice(idx, 1);
    writeStore('family_households', list);
    openFamilyRecallModal();
  }

  // =========================================================================
  // 14. CHAIRSIDE "TREATMENT DELAY COST & RISK" VISUAL COMPARATOR
  // =========================================================================
  const DELAY_SCENARIOS = {
    cavity: {
      label: 'Early Cavity / Tooth Decay',
      today: { title: 'Treat Today: Composite Filling', time: '1 Visit (30 mins)', cost: '1× Base Cost', outcome: '99% Natural Tooth Preserved' },
      mid: { title: 'Wait 6–12 Months: Root Canal + Crown', time: '2–3 Visits + Pain', cost: '4×–6× Higher Cost', outcome: 'Nerve Infected; Needs Crown' },
      late: { title: 'Wait 24+ Months: Extraction + Implant', time: '3–6 Months Healing', cost: '10×–15× Higher Cost', outcome: 'Natural Tooth Lost' }
    },
    crown: {
      label: 'Crown After Root Canal',
      today: { title: 'Treat Today: Protective Crown', time: '2 Quick Visits', cost: '1× Base Cost', outcome: 'Tooth Sealed & Protected' },
      mid: { title: 'Wait 6–12 Months: Cusp Fracture', time: 'Emergency Repair', cost: '2×–3× Higher Cost', outcome: 'Risk of Deep Split' },
      late: { title: 'Wait 24+ Months: Vertical Root Split', time: 'Extraction + Implant', cost: '5×–8× Higher Cost', outcome: 'Tooth Cannot Be Saved' }
    },
    gum: {
      label: 'Bleeding Gums / Periodontitis',
      today: { title: 'Treat Today: Deep Gum Clean', time: '1–2 Comfortable Visits', cost: '1× Base Cost', outcome: 'Gums Tighten & Heal' },
      mid: { title: 'Wait 6–12 Months: Bone Loss Starts', time: 'Periodontal Therapy', cost: '3×–4× Higher Cost', outcome: 'Recession & Sensitivity' },
      late: { title: 'Wait 24+ Months: Loose Teeth + Grafts', time: 'Surgical Rehab', cost: '8×–12× Higher Cost', outcome: 'Risk of Tooth Loss' }
    }
  };

  let activeDelayKey = 'cavity';

  function openDelayCostModal(key = null) {
    if (key && DELAY_SCENARIOS[key]) activeDelayKey = key;
    const sc = DELAY_SCENARIOS[activeDelayKey] || DELAY_SCENARIOS.cavity;
    const tabs = Object.keys(DELAY_SCENARIOS).map(k => {
      const active = k === activeDelayKey;
      return `<button type="button" onclick="ClinicalGrowthSuite.openDelayCostModal('${k}')" style="padding:6px 12px; border-radius:99px; font-size:0.76rem; font-weight:800; cursor:pointer; border:1.5px solid ${active ? '#0D9488' : '#CBD5E1'}; background:${active ? '#0D9488' : '#FFFFFF'}; color:${active ? '#FFFFFF' : '#334155'};">${DELAY_SCENARIOS[k].label}</button>`;
    }).join('');
    const waMsg = encodeURIComponent(`From ${getClinicName()} — *Why Treating ${sc.label} Early Saves Money & Your Natural Tooth:*\n• Today: ${sc.today.title} (${sc.today.cost})\n• In 6–12 Mo: ${sc.mid.title} (${sc.mid.cost})\n• In 24+ Mo: ${sc.late.title} (${sc.late.cost})`);

    openModalShell(
      '<i class="fas fa-chart-line"></i> Treatment Delay Cost &amp; Risk Comparator',
      'Help hesitant patients see why acting early saves their natural tooth and 4×–10× in future costs',
      `
        <div style="display:flex; flex-direction:column; gap:1rem;">
          <div style="display:flex; flex-wrap:wrap; gap:6px;">${tabs}</div>
          <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(180px, 1fr)); gap:10px;">
            <div style="background:#ECFDF5; border:2px solid #10B981; border-radius:14px; padding:1rem;">
              <div style="font-size:0.7rem; font-weight:900; color:#047857;">STAGE 1 • BEST CHOICE</div>
              <div style="font-weight:900; font-size:0.95rem; color:#065F46; margin:4px 0;">${sc.today.title}</div>
              <div style="font-size:0.78rem; color:#047857;">⏱ ${sc.today.time}<br>💰 ${sc.today.cost}<br>✓ ${sc.today.outcome}</div>
            </div>
            <div style="background:#FFFBEB; border:1.5px solid #F59E0B; border-radius:14px; padding:1rem;">
              <div style="font-size:0.7rem; font-weight:900; color:#B45309;">STAGE 2 • IF DELAYED</div>
              <div style="font-weight:900; font-size:0.95rem; color:#92400E; margin:4px 0;">${sc.mid.title}</div>
              <div style="font-size:0.78rem; color:#92400E;">⏱ ${sc.mid.time}<br>💰 ${sc.mid.cost}<br>⚠ ${sc.mid.outcome}</div>
            </div>
            <div style="background:#FEF2F2; border:1.5px solid #EF4444; border-radius:14px; padding:1rem;">
              <div style="font-size:0.7rem; font-weight:900; color:#B91C1C;">STAGE 3 • HIGH RISK</div>
              <div style="font-weight:900; font-size:0.95rem; color:#991B1B; margin:4px 0;">${sc.late.title}</div>
              <div style="font-size:0.78rem; color:#991B1B;">⏱ ${sc.late.time}<br>💰 ${sc.late.cost}<br>✕ ${sc.late.outcome}</div>
            </div>
          </div>
          <a href="https://wa.me/?text=${waMsg}" target="_blank" style="display:inline-flex; justify-content:center; align-items:center; gap:8px; background:#10B981; color:#FFFFFF; padding:0.8rem; border-radius:12px; font-weight:900; text-decoration:none;">
            <i class="fab fa-whatsapp"></i> Share Delay Comparison with Patient on WhatsApp
          </a>
        </div>
      `
    );
  }

  // =========================================================================
  // 15. INSURANCE / TAX CLAIM READINESS SCORE & PRE-AUTH CHECKLIST
  // =========================================================================
  const CLAIM_ITEMS = [
    { id: 'xray', label: 'Pre-Op Radiograph / X-Ray Attached', pts: 25 },
    { id: 'tooth', label: 'FDI / Universal Tooth Number Recorded', pts: 20 },
    { id: 'note', label: 'Clinical Necessity & Diagnosis Note Logged', pts: 25 },
    { id: 'consent', label: 'Signed E-Consent / Treatment Plan Approved', pts: 15 },
    { id: 'itemized', label: 'Itemized Procedure & Tax Breakdown Ready', pts: 15 }
  ];
  let checkedClaimIds = ['tooth', 'itemized'];

  function openClaimReadinessModal() {
    openModalShell(
      '<i class="fas fa-file-medical-alt"></i> Insurance &amp; Tax Claim Readiness Checker',
      'Verify required clinical proof before generating claims so reimbursements never get rejected',
      renderClaimReadinessInner(),
      '620px'
    );
  }

  function renderClaimReadinessInner() {
    const score = CLAIM_ITEMS.reduce((s, it) => s + (checkedClaimIds.includes(it.id) ? it.pts : 0), 0);
    const color = score >= 85 ? '#059669' : (score >= 50 ? '#D97706' : '#DC2626');
    const bg = score >= 85 ? '#ECFDF5' : (score >= 50 ? '#FFFBEB' : '#FEF2F2');
    const status = score === 100 ? '100% Claim-Ready ✓' : (score >= 85 ? 'Strong Claim Packet' : 'Missing Critical Proof');

    return `
      <div style="display:flex; flex-direction:column; gap:1rem;">
        <div style="background:${bg}; border:2px solid ${color}; border-radius:14px; padding:1rem; display:flex; justify-content:space-between; align-items:center;">
          <div>
            <div style="font-size:0.72rem; font-weight:900; color:${color}; text-transform:uppercase;">Claim Approval Readiness</div>
            <div style="font-size:1.15rem; font-weight:900; color:#0F172A;">${status}</div>
          </div>
          <div style="font-size:2rem; font-weight:900; color:${color};">${score}%</div>
        </div>
        <div style="display:flex; flex-direction:column; gap:8px;">
          ${CLAIM_ITEMS.map(it => {
            const on = checkedClaimIds.includes(it.id);
            return `<button type="button" onclick="ClinicalGrowthSuite.toggleClaimCheck('${it.id}')" style="display:flex; justify-content:space-between; align-items:center; padding:0.75rem 1rem; border-radius:10px; cursor:pointer; font-weight:800; font-size:0.84rem; border:1.5px solid ${on ? '#10B981' : '#CBD5E1'}; background:${on ? '#ECFDF5' : '#FFFFFF'}; color:${on ? '#065F46' : '#334155'};">
              <span>${on ? '✓' : '○'} ${it.label}</span>
              <span style="font-size:0.74rem;">+${it.pts}%</span>
            </button>`;
          }).join('')}
        </div>
      </div>
    `;
  }

  function toggleClaimCheck(id) {
    if (checkedClaimIds.includes(id)) checkedClaimIds = checkedClaimIds.filter(x => x !== id);
    else checkedClaimIds.push(id);
    const body = document.getElementById('cgsModalBody');
    if (body) body.innerHTML = renderClaimReadinessInner();
  }

  // =========================================================================
  // 16. PATIENT BIRTHDAY, ANNIVERSARY & LOYALTY MILESTONE ENGINE
  // =========================================================================
  function openLoyaltyMilestonesModal() {
    const items = readStore('loyalty_milestones', []);
    const listHtml = items.length
      ? items.map((m, idx) => {
          const cleanPhone = String(m.mobile || '').replace(/[^\d]/g, '');
          const msg = encodeURIComponent(`Happy ${m.occasion || 'Smile Anniversary'} ${m.patientName}! 🎉 From all of us at ${getClinicName()}, enjoy a complimentary Digital Checkup & Polish pass this month. Reply to book!`);
          return `
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; background:#FFFFFF; border:1.5px solid #E2E8F0; border-radius:12px; padding:0.75rem 0.95rem;">
              <div>
                <div style="font-weight:900; font-size:0.9rem; color:#0F172A;">🎁 ${m.patientName}</div>
                <div style="font-size:0.76rem; color:#7C3AED; font-weight:700;">${m.occasion || 'Birthday / Loyalty'} • ${m.dateLabel || 'This Month'}</div>
              </div>
              <div style="display:flex; gap:6px;">
                ${cleanPhone ? `<a href="https://wa.me/${cleanPhone}?text=${msg}" target="_blank" style="background:#10B981; color:#FFFFFF; padding:5px 10px; border-radius:8px; font-size:0.74rem; font-weight:800; text-decoration:none;"><i class="fab fa-whatsapp"></i> Send Gift Pass</a>` : ''}
                <button type="button" onclick="ClinicalGrowthSuite.removeLoyaltyMilestone(${idx})" style="background:#FEE2E2; color:#DC2626; border:none; padding:5px 9px; border-radius:8px; font-size:0.74rem; font-weight:800; cursor:pointer;">&times;</button>
              </div>
            </div>
          `;
        }).join('')
      : `<div style="font-size:0.84rem; color:#64748B;">Add patient birthdays or annual smile anniversaries below to send 1-tap complimentary checkup gift passes.</div>`;

    openModalShell(
      '<i class="fas fa-gift"></i> Patient Birthday &amp; Loyalty Milestone Engine',
      'Turn special occasions into effortless hygiene bookings &amp; lifelong patient loyalty',
      `
        <div style="display:flex; flex-direction:column; gap:1rem;">
          <div style="background:#F5F3FF; border:1.5px solid #DDD6FE; border-radius:14px; padding:1rem;">
            <div style="font-weight:800; font-size:0.85rem; color:#6D28D9; margin-bottom:8px;">Add Patient Milestone</div>
            <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(140px, 1fr)); gap:8px;">
              <input id="cgsLoyName" type="text" placeholder="Patient Name" style="padding:0.55rem; border-radius:8px; border:1.5px solid #CBD5E1;">
              <input id="cgsLoyMobile" type="tel" placeholder="WhatsApp Number" style="padding:0.55rem; border-radius:8px; border:1.5px solid #CBD5E1;">
              <input id="cgsLoyOcc" type="text" placeholder="e.g. Birthday / 1-Yr Crown" style="padding:0.55rem; border-radius:8px; border:1.5px solid #CBD5E1;">
              <button type="button" onclick="ClinicalGrowthSuite.addLoyaltyMilestone()" style="background:#7C3AED; color:#FFFFFF; border:none; border-radius:8px; font-weight:800; padding:0.55rem; cursor:pointer;">+ Add Milestone</button>
            </div>
          </div>
          <div style="display:flex; flex-direction:column; gap:8px;">${listHtml}</div>
        </div>
      `
    );
  }

  function addLoyaltyMilestone() {
    const patientName = (document.getElementById('cgsLoyName')?.value || '').trim();
    const mobile = (document.getElementById('cgsLoyMobile')?.value || '').trim();
    const occasion = (document.getElementById('cgsLoyOcc')?.value || '').trim() || 'Birthday';
    if (!patientName) { alert('Enter patient name.'); return; }
    const list = readStore('loyalty_milestones', []);
    list.unshift({ patientName, mobile, occasion, dateLabel: 'Active', createdAt: new Date().toISOString() });
    writeStore('loyalty_milestones', list);
    openLoyaltyMilestonesModal();
  }

  function removeLoyaltyMilestone(idx) {
    const list = readStore('loyalty_milestones', []);
    list.splice(idx, 1);
    writeStore('loyalty_milestones', list);
    openLoyaltyMilestonesModal();
  }

  // =========================================================================
  // 17. SMART SECOND OPINION & SPECIALIST REFERRAL BRIEF
  // =========================================================================
  function openReferralBriefModal() {
    const saved = readStore('referral_briefs', []);
    const listHtml = saved.length
      ? saved.slice(0, 5).map(r => {
          const wa = encodeURIComponent(`*Specialist Referral Brief — ${getClinicName()}*\n• To: ${r.specialty}\n• Patient: ${r.patientName} (Tooth: ${r.tooth})\n• Diagnosis/Allergies: ${r.allergies || 'NKDA'}\n• Clinical Notes: ${r.notes}`);
          return `<div style="background:#FFFFFF; border:1.5px solid #E2E8F0; border-radius:12px; padding:0.8rem 0.95rem; margin-bottom:8px;">
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px;">
              <strong style="font-size:0.88rem; color:#0F172A;">${r.patientName} → ${r.specialty} (Tooth #${r.tooth})</strong>
              <a href="https://wa.me/?text=${wa}" target="_blank" style="background:#10B981; color:#FFFFFF; padding:4px 10px; border-radius:8px; font-size:0.72rem; font-weight:800; text-decoration:none;"><i class="fab fa-whatsapp"></i> Share Brief</a>
            </div>
            <div style="font-size:0.76rem; color:#475569; margin-top:4px;">Allergies: ${r.allergies || 'None'} • ${r.notes}</div>
          </div>`;
        }).join('')
      : `<div style="font-size:0.82rem; color:#64748B;">No specialist referral briefs generated yet.</div>`;

    openModalShell(
      '<i class="fas fa-user-md"></i> Specialist Referral &amp; Second-Opinion Brief',
      'Share tooth number, diagnosis &amp; allergies with specialists — without exposing clinic billing',
      `
        <div style="display:flex; flex-direction:column; gap:1rem;">
          <div style="background:#F8FAFC; border:1.5px solid #E2E8F0; border-radius:14px; padding:1rem;">
            <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(150px, 1fr)); gap:8px; margin-bottom:8px;">
              <input id="cgsRefPat" type="text" placeholder="Patient Name" style="padding:0.55rem; border-radius:8px; border:1.5px solid #CBD5E1;">
              <input id="cgsRefTooth" type="text" placeholder="Tooth # (e.g. FDI 46)" style="padding:0.55rem; border-radius:8px; border:1.5px solid #CBD5E1;">
              <select id="cgsRefSpec" style="padding:0.55rem; border-radius:8px; border:1.5px solid #CBD5E1; height:auto;">
                <option value="Endodontist">Endodontist</option>
                <option value="Oral & Maxillofacial Surgeon">Oral &amp; Maxillofacial Surgeon</option>
                <option value="Orthodontist">Orthodontist</option>
                <option value="Periodontist">Periodontist</option>
              </select>
            </div>
            <input id="cgsRefAllergy" type="text" placeholder="Medical Alerts / Allergies (e.g. Penicillin Allergy, Diabetes)" style="width:100%; padding:0.55rem; border-radius:8px; border:1.5px solid #CBD5E1; margin-bottom:8px; box-sizing:border-box;">
            <textarea id="cgsRefNotes" rows="2" placeholder="Clinical findings, vitality test & X-ray observations..." style="width:100%; padding:0.55rem; border-radius:8px; border:1.5px solid #CBD5E1; margin-bottom:8px; box-sizing:border-box;"></textarea>
            <button type="button" onclick="ClinicalGrowthSuite.generateReferralBrief()" style="background:#0D9488; color:#FFFFFF; border:none; border-radius:8px; font-weight:800; padding:0.65rem 1rem; cursor:pointer;">Generate Billing-Free Referral Brief</button>
          </div>
          <div>${listHtml}</div>
        </div>
      `
    );
  }

  function generateReferralBrief() {
    const patientName = (document.getElementById('cgsRefPat')?.value || '').trim();
    const tooth = (document.getElementById('cgsRefTooth')?.value || '').trim() || 'Full Arch';
    const specialty = document.getElementById('cgsRefSpec')?.value || 'Specialist';
    const allergies = (document.getElementById('cgsRefAllergy')?.value || '').trim() || 'NKDA';
    const notes = (document.getElementById('cgsRefNotes')?.value || '').trim() || 'For specialist evaluation.';
    if (!patientName) { alert('Enter patient name.'); return; }
    const list = readStore('referral_briefs', []);
    list.unshift({ patientName, tooth, specialty, allergies, notes, createdAt: new Date().toISOString() });
    writeStore('referral_briefs', list.slice(0, 30));
    openReferralBriefModal();
  }

  // =========================================================================
  // 18. CHAIRSIDE BEFORE & AFTER SMILE PORTFOLIO GALLERY
  // =========================================================================
  function openCaseGalleryModal() {
    const cases = readStore('case_gallery', [
      { title: 'Upper 6 Ceramic Veneers — Shade B1', category: 'Veneers', duration: '2 Visits', note: 'Closed midline diastema & bright natural symmetry.' },
      { title: 'Clear Aligner Arch Correction', category: 'Clear Aligners', duration: '6 Months', note: 'Non-extraction crowding correction with digital refinement.' }
    ]);
    const cardsHtml = cases.map((c, idx) => `
      <div style="background:#FFFFFF; border:1.5px solid #E2E8F0; border-radius:14px; padding:1rem;">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:6px;">
          <span style="background:#CCFBF1; color:#0F766E; font-size:0.7rem; font-weight:900; padding:2px 8px; border-radius:99px;">${c.category} • ${c.duration || 'Completed'}</span>
          <button type="button" onclick="ClinicalGrowthSuite.removeGalleryCase(${idx})" style="background:#FEE2E2; color:#DC2626; border:none; padding:2px 8px; border-radius:6px; font-size:0.72rem; font-weight:800; cursor:pointer;">&times;</button>
        </div>
        <div style="font-weight:900; font-size:0.92rem; color:#0F172A; margin-bottom:4px;">${c.title}</div>
        <div style="font-size:0.78rem; color:#475569;">${c.note}</div>
      </div>
    `).join('');

    openModalShell(
      '<i class="fas fa-images"></i> Chairside Before &amp; After Case Portfolio',
      'Show anonymized clinic results by treatment type to close cosmetic &amp; implant cases faster',
      `
        <div style="display:flex; flex-direction:column; gap:1rem;">
          <div style="background:#F0FDFA; border:1.5px solid #99F6E4; border-radius:14px; padding:1rem;">
            <div style="font-weight:800; font-size:0.84rem; color:#0F766E; margin-bottom:8px;">Add Portfolio Case</div>
            <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(140px, 1fr)); gap:8px;">
              <input id="cgsGalTitle" type="text" placeholder="Case Title (e.g. Molar Implant Crown)" style="padding:0.55rem; border-radius:8px; border:1.5px solid #CBD5E1;">
              <select id="cgsGalCat" style="padding:0.55rem; border-radius:8px; border:1.5px solid #CBD5E1; height:auto;">
                <option value="Veneers">Veneers</option>
                <option value="Clear Aligners">Clear Aligners</option>
                <option value="Implant Crown">Implant Crown</option>
                <option value="Whitening">Whitening</option>
              </select>
              <input id="cgsGalDur" type="text" placeholder="Duration (e.g. 2 Visits)" style="padding:0.55rem; border-radius:8px; border:1.5px solid #CBD5E1;">
              <input id="cgsGalNote" type="text" placeholder="Result summary..." style="padding:0.55rem; border-radius:8px; border:1.5px solid #CBD5E1;">
              <button type="button" onclick="ClinicalGrowthSuite.addGalleryCase()" style="background:#0D9488; color:#FFFFFF; border:none; border-radius:8px; font-weight:800; padding:0.55rem; cursor:pointer;">+ Save Case</button>
            </div>
          </div>
          <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(220px, 1fr)); gap:10px;">${cardsHtml}</div>
        </div>
      `
    );
  }

  function addGalleryCase() {
    const title = (document.getElementById('cgsGalTitle')?.value || '').trim();
    const category = document.getElementById('cgsGalCat')?.value || 'Cosmetic';
    const duration = (document.getElementById('cgsGalDur')?.value || '').trim() || 'Completed';
    const note = (document.getElementById('cgsGalNote')?.value || '').trim() || 'Successful clinical outcome.';
    if (!title) { alert('Enter case title.'); return; }
    const list = readStore('case_gallery', []);
    list.unshift({ title, category, duration, note });
    writeStore('case_gallery', list);
    openCaseGalleryModal();
  }

  function removeGalleryCase(idx) {
    const list = readStore('case_gallery', []);
    list.splice(idx, 1);
    writeStore('case_gallery', list);
    openCaseGalleryModal();
  }

  // =========================================================================
  // 19. AUTOMATED HYGIENE / IMPLANT WARRANTY & MAINTENANCE TRACKER
  // =========================================================================
  function openWarrantyTrackerModal() {
    const list = readStore('warranty_records', []);
    const listHtml = list.length
      ? list.map((w, idx) => {
          const cleanPhone = String(w.mobile || '').replace(/[^\d]/g, '');
          const msg = encodeURIComponent(`Hello ${w.patientName}, your ${w.warrantyYears}-Year ${w.treatment} Care Warranty at ${getClinicName()} stays active with your 6-month hygiene checkup! Reply to book your routine maintenance visit.`);
          return `<div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; background:#FFFFFF; border:1.5px solid #E2E8F0; border-radius:12px; padding:0.8rem 0.95rem;">
            <div>
              <div style="font-weight:900; font-size:0.9rem; color:#0F172A;">🛡 ${w.patientName} — ${w.treatment}</div>
              <div style="font-size:0.76rem; color:#059669; font-weight:800;">${w.warrantyYears}-Year Care Warranty • Requires 6-Month Hygiene Recall</div>
            </div>
            <div style="display:flex; gap:6px;">
              ${cleanPhone ? `<a href="https://wa.me/${cleanPhone}?text=${msg}" target="_blank" style="background:#10B981; color:#FFFFFF; padding:5px 10px; border-radius:8px; font-size:0.74rem; font-weight:800; text-decoration:none;"><i class="fab fa-whatsapp"></i> Send Warranty</a>` : ''}
              <button type="button" onclick="ClinicalGrowthSuite.removeWarrantyRecord(${idx})" style="background:#FEE2E2; color:#DC2626; border:none; padding:5px 9px; border-radius:8px; font-size:0.74rem; font-weight:800; cursor:pointer;">&times;</button>
            </div>
          </div>`;
        }).join('')
      : `<div style="font-size:0.84rem; color:#64748B;">No prosthetic warranties issued yet. Issue a 5-year Crown or 10-year Implant warranty tied to 6-month hygiene visits!</div>`;

    openModalShell(
      '<i class="fas fa-award"></i> Implant &amp; Crown Warranty Retention Tracker',
      'Keep patients returning for 6-month hygiene checkups by tying care warranties to routine maintenance',
      `
        <div style="display:flex; flex-direction:column; gap:1rem;">
          <div style="background:#ECFDF5; border:1.5px solid #6EE7B7; border-radius:14px; padding:1rem;">
            <div style="font-weight:800; font-size:0.85rem; color:#065F46; margin-bottom:8px;">Issue Digital Care Warranty</div>
            <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(140px, 1fr)); gap:8px;">
              <input id="cgsWarName" type="text" placeholder="Patient Name" style="padding:0.55rem; border-radius:8px; border:1.5px solid #CBD5E1;">
              <input id="cgsWarMobile" type="tel" placeholder="WhatsApp Number" style="padding:0.55rem; border-radius:8px; border:1.5px solid #CBD5E1;">
              <input id="cgsWarTx" type="text" placeholder="e.g. Zirconia Crown #46" style="padding:0.55rem; border-radius:8px; border:1.5px solid #CBD5E1;">
              <select id="cgsWarYrs" style="padding:0.55rem; border-radius:8px; border:1.5px solid #CBD5E1; height:auto;">
                <option value="5">5-Year Crown Warranty</option>
                <option value="10">10-Year Implant Warranty</option>
                <option value="3">3-Year Veneer Warranty</option>
              </select>
              <button type="button" onclick="ClinicalGrowthSuite.addWarrantyRecord()" style="background:#059669; color:#FFFFFF; border:none; border-radius:8px; font-weight:800; padding:0.55rem; cursor:pointer;">+ Issue Warranty</button>
            </div>
          </div>
          <div style="display:flex; flex-direction:column; gap:8px;">${listHtml}</div>
        </div>
      `
    );
  }

  function addWarrantyRecord() {
    const patientName = (document.getElementById('cgsWarName')?.value || '').trim();
    const mobile = (document.getElementById('cgsWarMobile')?.value || '').trim();
    const treatment = (document.getElementById('cgsWarTx')?.value || '').trim() || 'Dental Prosthesis';
    const warrantyYears = document.getElementById('cgsWarYrs')?.value || '5';
    if (!patientName) { alert('Enter patient name.'); return; }
    const list = readStore('warranty_records', []);
    list.unshift({ patientName, mobile, treatment, warrantyYears, createdAt: new Date().toISOString() });
    writeStore('warranty_records', list);
    openWarrantyTrackerModal();
  }

  function removeWarrantyRecord(idx) {
    const list = readStore('warranty_records', []);
    list.splice(idx, 1);
    writeStore('warranty_records', list);
    openWarrantyTrackerModal();
  }

  // =========================================================================
  // 20. MULTI-CHAIR DOCTOR UTILIZATION & DAILY PRODUCTION PULSE
  // =========================================================================
  async function openProductionPulseModal() {
    let appts = [];
    if (window.dbAPI && typeof window.dbAPI.getAppointments === 'function') {
      try { appts = await window.dbAPI.getAppointments(); } catch (e) {}
    }
    const cats = { 'Implants & Crowns': 0, 'Endo / RCT': 0, 'Ortho & Aligners': 0, 'Hygiene & Consults': 0 };
    const dayCounts = { Sun: 0, Mon: 0, Tue: 0, Wed: 0, Thu: 0, Fri: 0, Sat: 0 };
    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

    (appts || []).forEach(a => {
      const r = String(a.reason || '').toLowerCase();
      if (/implant|crown|bridge|prostho/.test(r)) cats['Implants & Crowns']++;
      else if (/rct|root|endo/.test(r)) cats['Endo / RCT']++;
      else if (/ortho|aligner|brace/.test(r)) cats['Ortho & Aligners']++;
      else cats['Hygiene & Consults']++;

      if (a.date) {
        const d = new Date(a.date);
        if (!isNaN(d.getTime())) dayCounts[dayNames[d.getDay()]]++;
      }
    });

    const total = Math.max(1, (appts || []).length);
    const slowestDay = Object.entries(dayCounts).sort((a, b) => a[1] - b[1])[0];

    openModalShell(
      '<i class="fas fa-chart-pie"></i> Chair Utilization &amp; Procedure Mix Pulse',
      `Live breakdown across ${(appts || []).length} recorded appointment(s)`,
      `
        <div style="display:flex; flex-direction:column; gap:1rem;">
          <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(170px, 1fr)); gap:10px;">
            ${Object.entries(cats).map(([k, v]) => {
              const pct = Math.round((v / total) * 100);
              return `<div style="background:#F8FAFC; border:1.5px solid #E2E8F0; border-radius:12px; padding:0.9rem;">
                <div style="font-size:0.74rem; font-weight:800; color:#475569;">${k}</div>
                <div style="font-size:1.35rem; font-weight:900; color:#0F172A; margin:2px 0;">${v} <span style="font-size:0.78rem; color:#0D9488;">(${pct}%)</span></div>
              </div>`;
            }).join('')}
          </div>
          <div style="background:#FFFBEB; border:1.5px solid #FDE68A; border-radius:12px; padding:0.95rem;">
            <div style="font-weight:900; color:#92400E; font-size:0.88rem;"><i class="fas fa-lightbulb" style="color:#D97706;"></i> Capacity Opportunity</div>
            <div style="font-size:0.82rem; color:#78350F; margin-top:4px;">Your lightest booking day is <strong>${slowestDay[0]}</strong> (${slowestDay[1]} visit(s)). Use <strong>Family Recall Linker</strong> or <strong>Chair-Gap Filler</strong> to pack those open hours.</div>
          </div>
        </div>
      `
    );
  }

  // =========================================================================
  // 21. 1-TAP PRE-VISIT DIRECTIONS, PARKING & WHAT-TO-BRING CONCIERGE
  // =========================================================================
  function openVisitPrepModal(mode = 'patient') {
    const cfg = readStore('visit_prep_cfg', {
      mapsUrl: 'https://maps.google.com',
      parkingTip: 'Free patient parking available right outside the clinic entrance.',
      bringItems: 'Photo ID, Previous X-Rays (if any), and current medication list.'
    });

    if (mode === 'doctor') {
      openModalShell(
        '<i class="fas fa-map-marked-alt"></i> Pre-Visit Directions &amp; Prep Card Setup',
        'Configure Google Maps link, parking instructions &amp; checklist shown to patients',
        `
          <div style="display:flex; flex-direction:column; gap:0.85rem;">
            <div>
              <label style="font-size:0.75rem; font-weight:800; color:#334155;">Google Maps Link</label>
              <input id="cgsPrepMaps" type="url" value="${cfg.mapsUrl || ''}" style="width:100%; padding:0.55rem; border-radius:8px; border:1.5px solid #CBD5E1; box-sizing:border-box;">
            </div>
            <div>
              <label style="font-size:0.75rem; font-weight:800; color:#334155;">Parking &amp; Arrival Instructions</label>
              <input id="cgsPrepPark" type="text" value="${cfg.parkingTip || ''}" style="width:100%; padding:0.55rem; border-radius:8px; border:1.5px solid #CBD5E1; box-sizing:border-box;">
            </div>
            <div>
              <label style="font-size:0.75rem; font-weight:800; color:#334155;">What to Bring Checklist</label>
              <input id="cgsPrepBring" type="text" value="${cfg.bringItems || ''}" style="width:100%; padding:0.55rem; border-radius:8px; border:1.5px solid #CBD5E1; box-sizing:border-box;">
            </div>
            <div style="display:flex; gap:8px;">
              <button type="button" onclick="ClinicalGrowthSuite.saveVisitPrepConfig()" style="background:#0D9488; color:#FFFFFF; border:none; border-radius:8px; font-weight:800; padding:0.65rem 1.1rem; cursor:pointer;">Save Prep Card</button>
              <button type="button" onclick="ClinicalGrowthSuite.openVisitPrepModal('patient')" style="background:#EEF2FF; color:#4338CA; border:1.5px solid #C7D2FE; border-radius:8px; font-weight:800; padding:0.65rem 1.1rem; cursor:pointer;">Preview Patient Card</button>
            </div>
          </div>
        `,
        '600px'
      );
      return;
    }

    const wa = encodeURIComponent(`*Visit Prep Card — ${getClinicName()}*\n📍 Directions: ${cfg.mapsUrl}\n🚗 Parking: ${cfg.parkingTip}\n📋 What to Bring: ${cfg.bringItems}`);
    openModalShell(
      '<i class="fas fa-map-marked-alt"></i> Your Visit Prep &amp; Directions Card',
      `Everything you need for a smooth arrival at ${getClinicName()}`,
      `
        <div style="display:flex; flex-direction:column; gap:0.9rem;">
          <div style="background:#F0FDFA; border:1.5px solid #99F6E4; border-radius:12px; padding:0.9rem;">
            <div style="font-weight:900; color:#0F766E; font-size:0.86rem;"><i class="fas fa-car"></i> Parking &amp; Arrival (Arrive 10 Mins Early)</div>
            <div style="font-size:0.82rem; color:#115E59; margin-top:4px;">${cfg.parkingTip}</div>
          </div>
          <div style="background:#F8FAFC; border:1.5px solid #E2E8F0; border-radius:12px; padding:0.9rem;">
            <div style="font-weight:900; color:#0F172A; font-size:0.86rem;"><i class="fas fa-clipboard-check" style="color:#0D9488;"></i> What to Bring</div>
            <div style="font-size:0.82rem; color:#334155; margin-top:4px;">${cfg.bringItems}</div>
          </div>
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <a href="${cfg.mapsUrl || 'https://maps.google.com'}" target="_blank" style="flex:1; text-align:center; background:#0D9488; color:#FFFFFF; padding:0.75rem; border-radius:10px; font-weight:900; text-decoration:none;"><i class="fas fa-directions"></i> Open Google Maps</a>
            <a href="https://wa.me/?text=${wa}" target="_blank" style="flex:1; text-align:center; background:#10B981; color:#FFFFFF; padding:0.75rem; border-radius:10px; font-weight:900; text-decoration:none;"><i class="fab fa-whatsapp"></i> Save / Share Card</a>
          </div>
        </div>
      `,
      '580px'
    );
  }

  function saveVisitPrepConfig() {
    writeStore('visit_prep_cfg', {
      mapsUrl: (document.getElementById('cgsPrepMaps')?.value || '').trim(),
      parkingTip: (document.getElementById('cgsPrepPark')?.value || '').trim(),
      bringItems: (document.getElementById('cgsPrepBring')?.value || '').trim()
    });
    alert('Pre-Visit Prep Card saved!');
  }

  // Growth Hub Launcher (all doctor tools in 1 clean drawer/modal)
  function openGrowthHub() {
    openModalShell(
      '<i class="fas fa-rocket"></i> Practice Growth & Patient Experience Hub',
      'High-conversion clinical tools designed to maximize case acceptance, chair utilization & 5-star reviews',
      `
        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(220px, 1fr)); gap:1rem;">
          <button type="button" onclick="ClinicalGrowthSuite.openReferralBriefModal()" style="text-align:left; background:#EFF6FF; border:1.5px solid #93C5FD; border-radius:14px; padding:1.1rem; cursor:pointer;">
            <div style="font-size:1.35rem; color:#2563EB; margin-bottom:6px;"><i class="fas fa-user-md"></i></div>
            <div style="font-weight:900; font-size:0.95rem; color:#0F172A;">Specialist Referral Brief</div>
            <div style="font-size:0.78rem; color:#475569; margin-top:4px;">Billing-free second-opinion &amp; specialist brief with tooth # and allergies.</div>
          </button>
          <button type="button" onclick="ClinicalGrowthSuite.openCaseGalleryModal()" style="text-align:left; background:#F0FDFA; border:1.5px solid #5EEAD4; border-radius:14px; padding:1.1rem; cursor:pointer;">
            <div style="font-size:1.35rem; color:#0D9488; margin-bottom:6px;"><i class="fas fa-images"></i></div>
            <div style="font-weight:900; font-size:0.95rem; color:#0F172A;">Before &amp; After Portfolio</div>
            <div style="font-size:0.78rem; color:#475569; margin-top:4px;">Showcase anonymized veneer, aligner &amp; implant results at chairside.</div>
          </button>
          <button type="button" onclick="ClinicalGrowthSuite.openWarrantyTrackerModal()" style="text-align:left; background:#ECFDF5; border:1.5px solid #6EE7B7; border-radius:14px; padding:1.1rem; cursor:pointer;">
            <div style="font-size:1.35rem; color:#059669; margin-bottom:6px;"><i class="fas fa-award"></i></div>
            <div style="font-weight:900; font-size:0.95rem; color:#0F172A;">Care Warranty Tracker</div>
            <div style="font-size:0.78rem; color:#475569; margin-top:4px;">Issue 5/10-yr Crown &amp; Implant warranties tied to 6-month hygiene visits.</div>
          </button>
          <button type="button" onclick="ClinicalGrowthSuite.openProductionPulseModal()" style="text-align:left; background:#FFFBEB; border:1.5px solid #FCD34D; border-radius:14px; padding:1.1rem; cursor:pointer;">
            <div style="font-size:1.35rem; color:#D97706; margin-bottom:6px;"><i class="fas fa-chart-pie"></i></div>
            <div style="font-weight:900; font-size:0.95rem; color:#0F172A;">Production &amp; Chair Pulse</div>
            <div style="font-size:0.78rem; color:#475569; margin-top:4px;">See procedure mix and spot underbooked clinic days instantly.</div>
          </button>
          <button type="button" onclick="ClinicalGrowthSuite.openVisitPrepModal('doctor')" style="text-align:left; background:#F5F3FF; border:1.5px solid #DDD6FE; border-radius:14px; padding:1.1rem; cursor:pointer;">
            <div style="font-size:1.35rem; color:#7C3AED; margin-bottom:6px;"><i class="fas fa-map-marked-alt"></i></div>
            <div style="font-weight:900; font-size:0.95rem; color:#0F172A;">Visit Prep &amp; Directions</div>
            <div style="font-size:0.78rem; color:#475569; margin-top:4px;">Configure Maps link, parking &amp; arrival checklist to cut late arrivals.</div>
          </button>
          <button type="button" onclick="ClinicalGrowthSuite.openDelayCostModal()" style="text-align:left; background:#FEF2F2; border:1.5px solid #FCA5A5; border-radius:14px; padding:1.1rem; cursor:pointer;">
            <div style="font-size:1.35rem; color:#DC2626; margin-bottom:6px;"><i class="fas fa-chart-line"></i></div>
            <div style="font-weight:900; font-size:0.95rem; color:#0F172A;">Delay Cost Comparator</div>
            <div style="font-size:0.78rem; color:#475569; margin-top:4px;">Show hesitant patients Today vs 6–12 Mo vs 24 Mo cost &amp; tooth risk.</div>
          </button>
          <button type="button" onclick="ClinicalGrowthSuite.openClaimReadinessModal()" style="text-align:left; background:#EFF6FF; border:1.5px solid #93C5FD; border-radius:14px; padding:1.1rem; cursor:pointer;">
            <div style="font-size:1.35rem; color:#2563EB; margin-bottom:6px;"><i class="fas fa-file-medical-alt"></i></div>
            <div style="font-weight:900; font-size:0.95rem; color:#0F172A;">Claim Readiness Score</div>
            <div style="font-size:0.78rem; color:#475569; margin-top:4px;">1-tap insurance/tax pre-auth checklist so reimbursements never get rejected.</div>
          </button>
          <button type="button" onclick="ClinicalGrowthSuite.openLoyaltyMilestonesModal()" style="text-align:left; background:#F5F3FF; border:1.5px solid #C4B5FD; border-radius:14px; padding:1.1rem; cursor:pointer;">
            <div style="font-size:1.35rem; color:#7C3AED; margin-bottom:6px;"><i class="fas fa-gift"></i></div>
            <div style="font-weight:900; font-size:0.95rem; color:#0F172A;">Birthday &amp; Loyalty Pass</div>
            <div style="font-size:0.78rem; color:#475569; margin-top:4px;">Send 1-tap complimentary checkup gift passes on patient milestones.</div>
          </button>
          <button type="button" onclick="ClinicalGrowthSuite.openEmiSplitModal()" style="text-align:left; background:#ECFDF5; border:1.5px solid #6EE7B7; border-radius:14px; padding:1.1rem; cursor:pointer;">
            <div style="font-size:1.35rem; color:#059669; margin-bottom:6px;"><i class="fas fa-calculator"></i></div>
            <div style="font-weight:900; font-size:0.95rem; color:#0F172A;">Split-Pay &amp; EMI Estimator</div>
            <div style="font-size:0.78rem; color:#475569; margin-top:4px;">3/6/12-month payment splits + instant WhatsApp schedule to close high-value cases.</div>
          </button>
          <button type="button" onclick="ClinicalGrowthSuite.openRevenueRecoveryModal()" style="text-align:left; background:#FFFBEB; border:1.5px solid #FCD34D; border-radius:14px; padding:1.1rem; cursor:pointer;">
            <div style="font-size:1.35rem; color:#D97706; margin-bottom:6px;"><i class="fas fa-hand-holding-usd"></i></div>
            <div style="font-weight:900; font-size:0.95rem; color:#0F172A;">Quote Revenue Recovery</div>
            <div style="font-size:0.78rem; color:#475569; margin-top:4px;">Track unfinished treatments &amp; undecided quotes with 1-tap WhatsApp follow-ups.</div>
          </button>
          <button type="button" onclick="ClinicalGrowthSuite.openFamilyRecallModal()" style="text-align:left; background:#F0FDFA; border:1.5px solid #5EEAD4; border-radius:14px; padding:1.1rem; cursor:pointer;">
            <div style="font-size:1.35rem; color:#0D9488; margin-bottom:6px;"><i class="fas fa-users"></i></div>
            <div style="font-weight:900; font-size:0.95rem; color:#0F172A;">Family Recall Linker</div>
            <div style="font-size:0.78rem; color:#475569; margin-top:4px;">Book 3–4 family hygiene chairs in one block with 1-tap household invites.</div>
          </button>
          <button type="button" onclick="ClinicalGrowthSuite.openMorningHuddleModal()" style="text-align:left; background:#FFF7ED; border:1.5px solid #FED7AA; border-radius:14px; padding:1.1rem; cursor:pointer;">
            <div style="font-size:1.35rem; color:#EA580C; margin-bottom:6px;"><i class="fas fa-sun"></i></div>
            <div style="font-weight:900; font-size:0.95rem; color:#0F172A;">Morning Huddle Briefing</div>
            <div style="font-size:0.78rem; color:#475569; margin-top:4px;">60-second daily readiness: VIP cases, lab crowns due, medical alerts &amp; confirmations.</div>
          </button>
          <button type="button" onclick="ClinicalGrowthSuite.openPharmacologyGuardModal()" style="text-align:left; background:#EEF2FF; border:1.5px solid #C7D2FE; border-radius:14px; padding:1.1rem; cursor:pointer;">
            <div style="font-size:1.35rem; color:#4F46E5; margin-bottom:6px;"><i class="fas fa-pills"></i></div>
            <div style="font-weight:900; font-size:0.95rem; color:#0F172A;">Pharmacology Safety Guard</div>
            <div style="font-size:0.78rem; color:#475569; margin-top:4px;">Pregnancy, blood thinner &amp; organ Rx checks + pediatric weight-based dose calculator.</div>
          </button>
          <button type="button" onclick="ClinicalGrowthSuite.openPostSurgeryCheckModal('doctor')" style="text-align:left; background:#FEF2F2; border:1.5px solid #FECACA; border-radius:14px; padding:1.1rem; cursor:pointer;">
            <div style="font-size:1.35rem; color:#DC2626; margin-bottom:6px;"><i class="fas fa-first-aid"></i></div>
            <div style="font-weight:900; font-size:0.95rem; color:#0F172A;">Post-Surgery Red Alerts</div>
            <div style="font-size:0.78rem; color:#475569; margin-top:4px;">Review surgical patients reporting Day-3+ dry-socket pain or active bleeding.</div>
          </button>
          <button type="button" onclick="ClinicalGrowthSuite.openSmileSimulator()" style="text-align:left; background:#F0FDFA; border:1.5px solid #99F6E4; border-radius:14px; padding:1.1rem; cursor:pointer;">
            <div style="font-size:1.35rem; color:#0D9488; margin-bottom:6px;"><i class="fas fa-magic"></i></div>
            <div style="font-weight:900; font-size:0.95rem; color:#0F172A;">Smile Goal Simulator</div>
            <div style="font-size:0.78rem; color:#475569; margin-top:4px;">Before/After chairside preview with Whitening Shades, Veneer Grid &amp; Aligner Arch.</div>
          </button>
          <button type="button" onclick="ClinicalGrowthSuite.openVisualExplainerModal()" style="text-align:left; background:#ECFEFF; border:1.5px solid #A5F3FC; border-radius:14px; padding:1.1rem; cursor:pointer;">
            <div style="font-size:1.35rem; color:#0891B2; margin-bottom:6px;"><i class="fas fa-chalkboard-teacher"></i></div>
            <div style="font-weight:900; font-size:0.95rem; color:#0F172A;">Visual Procedure Explainer</div>
            <div style="font-size:0.78rem; color:#475569; margin-top:4px;">Interactive SVG storycards (Crown after RCT, Implant vs Bridge) + WhatsApp share.</div>
          </button>
          <button type="button" onclick="ClinicalGrowthSuite.openComfortConciergeModal('doctor')" style="text-align:left; background:#F0FDF4; border:1.5px solid #BBF7D0; border-radius:14px; padding:1.1rem; cursor:pointer;">
            <div style="font-size:1.35rem; color:#16A34A; margin-bottom:6px;"><i class="fas fa-spa"></i></div>
            <div style="font-weight:900; font-size:0.95rem; color:#0F172A;">Comfort Concierge</div>
            <div style="font-size:0.78rem; color:#475569; margin-top:4px;">View patient anxiety &amp; comfort preferences as Teal Chairside Banners.</div>
          </button>
          <button type="button" onclick="ClinicalGrowthSuite.openGapFillerModal()" style="text-align:left; background:#EFF6FF; border:1.5px solid #BFDBFE; border-radius:14px; padding:1.1rem; cursor:pointer;">
            <div style="font-size:1.35rem; color:#2563EB; margin-bottom:6px;"><i class="fas fa-bolt"></i></div>
            <div style="font-weight:900; font-size:0.95rem; color:#0F172A;">Chair-Gap Filler</div>
            <div style="font-size:0.78rem; color:#475569; margin-top:4px;">Auto-detect cancelled slots &amp; 1-tap WhatsApp rescue invites for waitlist patients.</div>
          </button>
          <button type="button" onclick="ClinicalGrowthSuite.openJourneyModal()" style="text-align:left; background:#F5F3FF; border:1.5px solid #DDD6FE; border-radius:14px; padding:1.1rem; cursor:pointer;">
            <div style="font-size:1.35rem; color:#7C3AED; margin-bottom:6px;"><i class="fas fa-tasks"></i></div>
            <div style="font-weight:900; font-size:0.95rem; color:#0F172A;">Treatment Journeys</div>
            <div style="font-size:0.78rem; color:#475569; margin-top:4px;">Multi-visit Implant/RCT/Aligner stage tracker &amp; 1-tap Post-Op WhatsApp check-ins.</div>
          </button>
          <button type="button" onclick="ClinicalGrowthSuite.openReviewShieldModal('doctor')" style="text-align:left; background:#FFFBEB; border:1.5px solid #FDE68A; border-radius:14px; padding:1.1rem; cursor:pointer;">
            <div style="font-size:1.35rem; color:#D97706; margin-bottom:6px;"><i class="fas fa-star"></i></div>
            <div style="font-weight:900; font-size:0.95rem; color:#0F172A;">5-Star Review Shield</div>
            <div style="font-size:0.78rem; color:#475569; margin-top:4px;">Route happy visits to Google Reviews + VIP passes; keep concerns private.</div>
          </button>
        </div>
      `
    );
  }

  window.ClinicalGrowthSuite = {
    openGrowthHub,
    closeModal,
    openSmileSimulator,
    updateSim,
    onSmilePhotoSelected,
    openGapFillerModal,
    addWaitlist,
    removeWaitlist,
    openPainTriageModal,
    setTriageZone,
    toggleTriageSymptom,
    applyTriageToBooking,
    openJourneyModal,
    addJourney,
    toggleJourneyStage,
    deleteJourney,
    openReviewShieldModal,
    handlePatientRating,
    submitPrivateAlert,
    saveGoogleReviewUrl,
    openVisualExplainerModal,
    openComfortConciergeModal,
    toggleComfortPref,
    saveComfortProfile,
    openMorningHuddleModal,
    openPharmacologyGuardModal,
    updatePharma,
    openPostSurgeryCheckModal,
    evaluatePostOp,
    openEmiSplitModal,
    updateEmiCalc,
    openRevenueRecoveryModal,
    addRecoveryQuote,
    markRecoveryWon,
    removeRecoveryQuote,
    openFamilyRecallModal,
    addFamilyHousehold,
    removeFamilyHousehold,
    openDelayCostModal,
    openClaimReadinessModal,
    toggleClaimCheck,
    openLoyaltyMilestonesModal,
    addLoyaltyMilestone,
    removeLoyaltyMilestone,
    openReferralBriefModal,
    generateReferralBrief,
    openCaseGalleryModal,
    addGalleryCase,
    removeGalleryCase,
    openWarrantyTrackerModal,
    addWarrantyRecord,
    removeWarrantyRecord,
    openProductionPulseModal,
    openVisitPrepModal,
    saveVisitPrepConfig
  };
})(window);
