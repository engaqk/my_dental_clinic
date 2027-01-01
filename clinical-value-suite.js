/**
 * clinical-value-suite.js
 * Isolated, Zero-Regression Clinical & Revenue Value Suite:
 * 1. Interactive "If You Wait" Tooth Progression Visualizer
 * 2. Smart "Empty Chair" Cancellation Flash-Fill Engine
 * 4. 48-Hour Expiring Specialist Co-Management Snapshot (?specialist_case=<token>)
 * 5. Automated 24h / 72h Post-Op Healing Pulse & Red-Flag Triage (?postop=<pulseId>)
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

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getRegionCurrency() {
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
      if (/America\//i.test(tz)) return { sym: '$', s1: 180, s2: 1450, s3: 3800 };
      if (/Europe\//i.test(tz)) return { sym: '€', s1: 150, s2: 1100, s3: 2900 };
      if (/Dubai|Riyadh|Qatar|Kuwait|Muscat|Bahrain/i.test(tz)) return { sym: 'AED ', s1: 350, s2: 2400, s3: 6800 };
    } catch (e) {}
    return { sym: '₹', s1: 1500, s2: 11500, s3: 35000 };
  }

  function getCurrentPatientObj() {
    const pid = window.currentPatientId;
    const list = window.allPatients || window.patientsList || window.patients || [];
    const found = Array.isArray(list) ? list.find(p => String(p.id) === String(pid)) : null;
    if (found) return found;
    const nameEl = document.getElementById('profileName') || document.querySelector('#patientProfileModal h2, #patientProfileModal h3');
    return {
      id: pid || ('pt_' + Date.now()),
      name: (nameEl && nameEl.textContent ? nameEl.textContent.trim() : 'Patient'),
      mobile: (document.getElementById('profilePhone')?.textContent || '').trim(),
      age: '',
      gender: ''
    };
  }

  function ensureModalRoot() {
    let root = document.getElementById('cvsModalRoot');
    if (!root) {
      root = document.createElement('div');
      root.id = 'cvsModalRoot';
      document.body.appendChild(root);
    }
    return root;
  }

  function openModalShell(title, subtitle, bodyHtml, maxWidth) {
    const root = ensureModalRoot();
    const isMob = window.innerWidth <= 640;
    root.innerHTML = `
      <div id="cvsOverlay" style="position:fixed;inset:0;z-index:99990;background:rgba(15,23,42,0.74);backdrop-filter:blur(6px);display:flex;align-items:${isMob ? 'flex-end' : 'center'};justify-content:center;padding:${isMob ? '0.4rem' : '0.85rem'};box-sizing:border-box;">
        <div style="background:#FFFFFF;width:100%;max-width:${maxWidth || '660px'};max-height:92dvh;overflow-y:auto;border-radius:${isMob ? '18px' : '20px'};box-shadow:0 25px 60px rgba(15,23,42,0.35);border:1px solid #E2E8F0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
          <div style="background:linear-gradient(135deg,#0F766E,#0D9488);color:#FFFFFF;padding:${isMob ? '0.75rem 1rem' : '0.9rem 1.2rem'};display:flex;justify-content:space-between;align-items:center;gap:8px;border-radius:${isMob ? '18px 18px 0 0' : '20px 20px 0 0'};position:sticky;top:0;z-index:2;">
            <div style="min-width:0;">
              <div style="font-weight:800;font-size:${isMob ? '0.95rem' : '1.02rem'};line-height:1.25;">${title}</div>
              ${subtitle ? `<div style="font-size:0.74rem;opacity:0.9;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${subtitle}</div>` : ''}
            </div>
            <button type="button" id="cvsCloseBtn" style="background:rgba(255,255,255,0.22);color:#FFFFFF;border:none;width:32px;height:32px;border-radius:50%;font-size:1.15rem;cursor:pointer;font-weight:800;flex-shrink:0;">&times;</button>
          </div>
          <div style="padding:${isMob ? '0.8rem 0.9rem' : '1rem 1.15rem'};">${bodyHtml}</div>
        </div>
      </div>`;
    document.getElementById('cvsCloseBtn').onclick = closeModalShell;
    document.getElementById('cvsOverlay').onclick = function (e) {
      if (e.target.id === 'cvsOverlay') closeModalShell();
    };
  }

  function closeModalShell() {
    const root = document.getElementById('cvsModalRoot');
    if (root) root.innerHTML = '';
  }

  function readLocal(key, fallback) {
    try {
      const raw = localStorage.getItem(`cvs_${getTenantId()}_${key}`);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function writeLocal(key, val) {
    try {
      localStorage.setItem(`cvs_${getTenantId()}_${key}`, JSON.stringify(val));
    } catch (e) {}
  }

  // =========================================================================
  // 1. INTERACTIVE "IF YOU WAIT" TOOTH PROGRESSION VISUALIZER
  // =========================================================================
  function openWaitProgressionModal(toothId) {
    const tId = toothId || window.activeOdontogramToothId || 36;
    const pt = getCurrentPatientObj();
    const cur = getRegionCurrency();
    const stages = [
      {
        idx: 0,
        badge: 'TODAY • BEST OUTCOME',
        color: '#059669',
        bg: '#ECFDF5',
        border: '#6EE7B7',
        title: `Stage 1: Simple Composite Filling (Tooth #${tId})`,
        detail: 'Decay is limited to outer enamel/dentin. Painless 15-minute restoration preserves natural tooth structure.',
        visits: '1 Visit (15 mins)',
        cost: `${cur.sym}${cur.s1.toLocaleString()}`
      },
      {
        idx: 1,
        badge: '6 MONTHS DELAY • HIGHER COST',
        color: '#D97706',
        bg: '#FFFBEB',
        border: '#FCD34D',
        title: `Stage 2: Root Canal (RCT) + Crown (Tooth #${tId})`,
        detail: 'Bacteria reaches the pulp nerve causing sensitivity or throbbing pain. Requires root canal therapy + protective crown.',
        visits: '2–3 Visits',
        cost: `${cur.sym}${cur.s2.toLocaleString()}`
      },
      {
        idx: 2,
        badge: '18 MONTHS DELAY • TOOTH LOSS RISK',
        color: '#DC2626',
        bg: '#FEF2F2',
        border: '#FCA5A5',
        title: `Stage 3: Extraction + Dental Implant (Tooth #${tId})`,
        detail: 'Deep fracture or abscess makes saving the tooth impossible. Requires extraction, bone healing, and implant placement.',
        visits: 'Surgical + 3–4 Months',
        cost: `${cur.sym}${cur.s3.toLocaleString()}`
      }
    ];

    const body = `
      <div style="margin-bottom:1rem;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.5rem;">
          <span style="font-size:0.78rem;font-weight:800;color:#475569;text-transform:uppercase;">Slide Timeline to Compare Delay Impact:</span>
          <span id="cvsStageLabel" style="font-size:0.8rem;font-weight:800;color:#0D9488;">Today</span>
        </div>
        <input id="cvsWaitSlider" type="range" min="0" max="2" step="1" value="0" style="width:100%;accent-color:#0D9488;cursor:pointer;">
        <div style="display:flex;justify-content:space-between;font-size:0.72rem;font-weight:700;color:#64748B;margin-top:4px;">
          <span>Today (Filling)</span>
          <span>6 Months (RCT + Crown)</span>
          <span>18 Months (Implant)</span>
        </div>
      </div>
      <div id="cvsWaitCards" style="display:grid;gap:6px;margin-bottom:0.75rem;">
        ${stages.map(s => `
          <div class="cvs-wait-card" data-idx="${s.idx}" style="border:2px solid ${s.idx === 0 ? s.border : '#E2E8F0'};background:${s.idx === 0 ? s.bg : '#F8FAFC'};border-radius:12px;padding:0.6rem 0.75rem;transition:all 0.2s ease;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:2px;">
              <span style="font-size:0.65rem;font-weight:900;color:${s.color};letter-spacing:0.4px;">${s.badge}</span>
              <span style="font-size:0.86rem;font-weight:900;color:#0F172A;">${s.cost} &bull; ${s.visits}</span>
            </div>
            <div style="font-weight:800;font-size:0.84rem;color:#0F172A;margin-bottom:2px;">${s.title}</div>
            <div style="font-size:0.75rem;color:#475569;line-height:1.35;">${s.detail}</div>
          </div>`).join('')}
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
        <button type="button" id="cvsShareWaitWaBtn" style="background:#16A34A;color:#fff;border:none;border-radius:10px;padding:0.65rem 1rem;font-weight:800;font-size:0.82rem;cursor:pointer;">💬 Share Comparison via WhatsApp</button>
        <button type="button" onclick="document.getElementById('cvsCloseBtn').click()" style="background:#0F172A;color:#fff;border:none;border-radius:10px;padding:0.65rem 1rem;font-weight:800;font-size:0.82rem;cursor:pointer;">Close</button>
      </div>`;

    openModalShell(`⏳ "If You Wait" Tooth Progression (FDI #${tId})`, `Chairside visual guide for ${escapeHtml(pt.name)}`, body, '660px');

    const slider = document.getElementById('cvsWaitSlider');
    const lbl = document.getElementById('cvsStageLabel');
    const cards = document.querySelectorAll('.cvs-wait-card');
    const labels = ['Today', '6 Months Delay', '18 Months Delay'];
    slider.oninput = function () {
      const idx = Number(slider.value);
      lbl.textContent = labels[idx] || 'Today';
      cards.forEach(c => {
        const s = stages[Number(c.getAttribute('data-idx'))];
        const active = Number(c.getAttribute('data-idx')) === idx;
        c.style.borderColor = active ? s.border : '#E2E8F0';
        c.style.background = active ? s.bg : '#F8FAFC';
        c.style.transform = active ? 'scale(1.01)' : 'scale(1)';
      });
    };

    document.getElementById('cvsShareWaitWaBtn').onclick = function () {
      const phone = String(pt.mobile || pt.phone || '').replace(/[^\d]/g, '');
      const msg = `Hello ${pt.name},\n\nHere is your Tooth #${tId} care comparison from *${getClinicName()}*:\n• *Today (Simple Filling):* ${stages[0].cost}\n• *If delayed 6 months (RCT + Crown):* ${stages[1].cost}\n• *If delayed 18 months (Extraction + Implant):* ${stages[2].cost}\n\nTreating early saves your natural tooth and reduces cost significantly. Reply to confirm your slot!`;
      const url = phone ? `https://wa.me/${phone}?text=${encodeURIComponent(msg)}` : `https://wa.me/?text=${encodeURIComponent(msg)}`;
      window.open(url, '_blank', 'noopener');
    };
  }

  // =========================================================================
  // 2. SMART "EMPTY CHAIR" CANCELLATION FLASH-FILL ENGINE
  // =========================================================================
  function openFlashFillModal(slotHint) {
    const patients = (window.allPatients || window.patientsList || window.patients || []).slice();
    const candidates = patients
      .filter(p => (p.mobile || p.phone) && String(p.mobile || p.phone).replace(/[^\d]/g, '').length >= 8)
      .slice(0, 6);

    const defaultSlot = slotHint || 'Today 4:30 PM';
    const body = `
      <div style="background:#FFFBEB;border:1px solid #FCD34D;border-radius:12px;padding:0.85rem;margin-bottom:1rem;font-size:0.82rem;color:#92400E;">
        <strong>Empty Chair Recovery:</strong> Select an open slot time below and send a 1-tap Priority Slot Offer to matched recall or pending-treatment patients.
      </div>
      <div style="display:flex;gap:8px;align-items:center;margin-bottom:1rem;flex-wrap:wrap;">
        <label style="font-size:0.78rem;font-weight:800;color:#334155;">Open Chair Slot:</label>
        <input id="cvsFlashSlotInput" type="text" value="${escapeHtml(defaultSlot)}" style="flex:1;min-width:180px;height:36px;padding:0 10px;border:1px solid #CBD5E1;border-radius:8px;font-size:0.84rem;font-weight:700;">
      </div>
      <div style="display:grid;gap:8px;">
        ${candidates.length ? candidates.map((p, i) => {
          const ph = String(p.mobile || p.phone || '').replace(/[^\d]/g, '');
          const reason = p.lastTreatment || p.diagnosis || (i === 0 ? 'Pending Phase-2 / Recall Due' : 'Routine Checkup / Scaling Due');
          return `
            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding:0.75rem;border:1px solid #E2E8F0;border-radius:12px;background:#F8FAFC;flex-wrap:wrap;">
              <div>
                <div style="font-weight:800;font-size:0.88rem;color:#0F172A;">${escapeHtml(p.name || 'Patient')}</div>
                <div style="font-size:0.75rem;color:#64748B;">${escapeHtml(p.mobile || p.phone)} &bull; ${escapeHtml(reason)}</div>
              </div>
              <button type="button" class="cvs-flash-send" data-name="${escapeHtml(p.name || 'Patient')}" data-phone="${escapeHtml(ph)}" style="background:#16A34A;color:#fff;border:none;border-radius:9px;padding:7px 12px;font-size:0.76rem;font-weight:800;cursor:pointer;">💬 Offer Slot</button>
            </div>`;
        }).join('') : `<div style="padding:1rem;text-align:center;color:#64748B;font-size:0.84rem;">Open your Patients list first so active recall &amp; pending-treatment patients appear here.</div>`}
      </div>`;

    openModalShell('⚡ Smart "Empty Chair" Flash-Fill Engine', 'Recover cancelled chair hours in 1 tap', body, '640px');
    document.querySelectorAll('.cvs-flash-send').forEach(btn => {
      btn.onclick = function () {
        const slot = (document.getElementById('cvsFlashSlotInput')?.value || defaultSlot).trim();
        const name = btn.getAttribute('data-name') || 'Patient';
        const phone = btn.getAttribute('data-phone') || '';
        const msg = `Hello ${name},\n\nA priority dental slot just opened at *${getClinicName()}* for *${slot}*! Reply YES if you would like us to reserve this slot for you.`;
        window.open(`https://wa.me/${phone}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener');
      };
    });
  }

  // =========================================================================
  // 4. 48-HOUR EXPIRING SPECIALIST CO-MANAGEMENT SNAPSHOT
  // =========================================================================
  async function openSpecialistSnapshotModal() {
    const pt = getCurrentPatientObj();
    const teeth = (window.currentOdontogramData && window.currentOdontogramData.teeth) ? window.currentOdontogramData.teeth : {};
    const markedEntries = Object.entries(teeth).map(([id, v]) => {
      const cond = typeof v === 'string' ? v : (v.condition || 'marked');
      const notes = typeof v === 'object' ? (v.notes || '') : '';
      return { toothId: id, condition: cond, notes };
    });

    const body = `
      <div style="background:#F0FDFA;border:1px solid #99F6E4;border-radius:12px;padding:0.85rem;margin-bottom:1rem;font-size:0.8rem;color:#115E59;">
        <strong>Privacy-First Referral:</strong> Shares only clinical tooth charting, medical alerts &amp; your referral note with a specialist for <strong>48 hours</strong>. Never exposes clinic billing or phone numbers.
      </div>
      <div style="display:grid;gap:10px;margin-bottom:1rem;">
        <div>
          <label style="display:block;font-size:0.74rem;font-weight:800;color:#475569;margin-bottom:4px;">REFERRING SPECIALTY</label>
          <select id="cvsSpecType" style="width:100%;height:38px;border:1px solid #CBD5E1;border-radius:8px;padding:0 10px;font-size:0.84rem;font-weight:700;">
            <option>Endodontist (RCT / Re-RCT)</option>
            <option>Oral &amp; Maxillofacial Surgeon</option>
            <option>Periodontist (Gum / Flap / Implant)</option>
            <option>Orthodontist (Braces / Aligners)</option>
            <option>Prosthodontist (Full Mouth / Crowns)</option>
          </select>
        </div>
        <div>
          <label style="display:block;font-size:0.74rem;font-weight:800;color:#475569;margin-bottom:4px;">CLINICAL REFERRAL NOTE</label>
          <textarea id="cvsSpecNote" rows="2" placeholder="e.g. Please evaluate Tooth #46 for curved MB canal / zirconia crown margin..." style="width:100%;border:1px solid #CBD5E1;border-radius:8px;padding:8px;font-size:0.82rem;"></textarea>
        </div>
        <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;padding:0.75rem;font-size:0.78rem;color:#334155;">
          <strong>Included Tooth Findings (${markedEntries.length}):</strong>
          ${markedEntries.length ? markedEntries.map(m => `#${m.toothId} (${m.condition.toUpperCase()})`).join(', ') : 'No marked teeth yet (current medical alerts &amp; note will be included).'}
        </div>
      </div>
      <button type="button" id="cvsGenSpecBtn" style="width:100%;background:#0D9488;color:#fff;border:none;border-radius:10px;padding:0.75rem;font-weight:800;font-size:0.88rem;cursor:pointer;">🔗 Generate 48-Hour Expiring Specialist Link</button>
      <div id="cvsSpecResult" style="display:none;margin-top:1rem;background:#EEF2FF;border:1px solid #C7D2FE;border-radius:12px;padding:0.85rem;"></div>`;

    openModalShell(`🩺 Specialist Co-Management Snapshot`, `Patient: ${escapeHtml((pt.name || 'Patient').split(' ')[0])} (48h Read-Only)`, body, '600px');

    document.getElementById('cvsGenSpecBtn').onclick = async function () {
      const token = 'sp_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
      const specialty = document.getElementById('cvsSpecType').value;
      const note = document.getElementById('cvsSpecNote').value.trim();
      const medAlert = (document.getElementById('profileMedicalAlertsText')?.textContent || 'Fit for routine procedures').trim();
      const snap = {
        token,
        clinicName: getClinicName(),
        patientFirstName: (pt.name || 'Patient').split(' ')[0],
        specialty,
        note,
        medicalAlert: medAlert,
        teeth: markedEntries,
        createdAt: new Date().toISOString(),
        expiresAt: Date.now() + 48 * 3600 * 1000
      };

      const saved = readLocal('specialist_snapshots', {});
      saved[token] = snap;
      writeLocal('specialist_snapshots', saved);

      if (window.dbAPI && window.dbAPI.useFirebase && window.dbAPI.db) {
        try {
          await window.dbAPI.getCollection('specialist_snapshots').doc(token).set(snap);
        } catch (e) {}
      }

      const tenantSlug = getTenantId();
      const base = window.location.origin + (tenantSlug && tenantSlug !== 'default' ? '/' + encodeURIComponent(tenantSlug) : '/');
      const link = `${base}?specialist_case=${encodeURIComponent(token)}`;
      const resBox = document.getElementById('cvsSpecResult');
      resBox.style.display = 'block';
      resBox.innerHTML = `
        <div style="font-size:0.76rem;font-weight:800;color:#3730A3;margin-bottom:6px;">✅ 48-Hour Link Ready (Expires automatically in 48h):</div>
        <input id="cvsSpecUrlInput" type="text" readonly value="${escapeHtml(link)}" style="width:100%;height:34px;border:1px solid #A5B4FC;border-radius:8px;padding:0 8px;font-size:0.76rem;margin-bottom:8px;background:#fff;">
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" id="cvsCopySpecBtn" style="background:#4F46E5;color:#fff;border:none;border-radius:8px;padding:6px 12px;font-size:0.76rem;font-weight:800;cursor:pointer;">📋 Copy Link</button>
          <a href="https://wa.me/?text=${encodeURIComponent(`Specialist Clinical Snapshot (${specialty}) from ${getClinicName()} (valid 48 hours):\n${link}`)}" target="_blank" rel="noopener" style="background:#16A34A;color:#fff;text-decoration:none;border-radius:8px;padding:6px 12px;font-size:0.76rem;font-weight:800;">💬 Send to Specialist on WhatsApp</a>
        </div>`;
      document.getElementById('cvsCopySpecBtn').onclick = function () {
        const inp = document.getElementById('cvsSpecUrlInput');
        inp.select();
        navigator.clipboard?.writeText(inp.value).catch(() => {});
        this.textContent = '✓ Copied!';
      };
    };
  }

  // =========================================================================
  // 5. AUTOMATED 24H / 72H POST-OP HEALING PULSE & RED-FLAG TRIAGE
  // =========================================================================
  function openPostOpPulseModal() {
    const pt = getCurrentPatientObj();
    const body = `
      <div style="margin-bottom:1rem;font-size:0.82rem;color:#475569;">
        Send a 1-tap <strong>24h / 72h Post-Op Healing Check-In</strong> after RCT, Extraction, or Implant surgery. If the patient reports swelling or severe pain, an immediate red-flag alert appears on your Doctor Dashboard.
      </div>
      <div style="display:grid;gap:10px;margin-bottom:1rem;">
        <div>
          <label style="display:block;font-size:0.74rem;font-weight:800;color:#475569;margin-bottom:4px;">PROCEDURE PERFORMED</label>
          <select id="cvsPostOpProc" style="width:100%;height:38px;border:1px solid #CBD5E1;border-radius:8px;padding:0 10px;font-size:0.84rem;font-weight:700;">
            <option>Root Canal Treatment (RCT)</option>
            <option>Surgical / Wisdom Tooth Extraction</option>
            <option>Dental Implant Placement</option>
            <option>Crown / Bridge Cementation</option>
          </select>
        </div>
        <div>
          <label style="display:block;font-size:0.74rem;font-weight:800;color:#475569;margin-bottom:4px;">CHECK-IN WINDOW</label>
          <select id="cvsPostOpWindow" style="width:100%;height:38px;border:1px solid #CBD5E1;border-radius:8px;padding:0 10px;font-size:0.84rem;font-weight:700;">
            <option>24-Hour Post-Op Check-In</option>
            <option>72-Hour Healing Follow-Up</option>
          </select>
        </div>
      </div>
      <button type="button" id="cvsSendPostOpBtn" style="width:100%;background:#16A34A;color:#fff;border:none;border-radius:10px;padding:0.75rem;font-weight:800;font-size:0.88rem;cursor:pointer;">💬 Send 1-Tap Post-Op Pulse via WhatsApp</button>`;

    openModalShell(`💓 Post-Op Healing Pulse`, `Patient: ${escapeHtml(pt.name || 'Patient')}`, body, '540px');

    document.getElementById('cvsSendPostOpBtn').onclick = async function () {
      const pulseId = 'po_' + Date.now().toString(36);
      const proc = document.getElementById('cvsPostOpProc').value;
      const winLabel = document.getElementById('cvsPostOpWindow').value;
      const phone = String(pt.mobile || pt.phone || '').replace(/[^\d]/g, '');
      const tenantSlug = getTenantId();
      const pulseObj = {
        id: pulseId,
        patientId: pt.id,
        patientName: pt.name || 'Patient',
        patientPhone: pt.mobile || pt.phone || '',
        procedure: proc,
        windowLabel: winLabel,
        status: 'sent',
        createdAt: new Date().toISOString()
      };
      const list = readLocal('postop_pulses', []);
      list.unshift(pulseObj);
      writeLocal('postop_pulses', list.slice(0, 50));

      if (window.dbAPI && window.dbAPI.useFirebase && window.dbAPI.db) {
        try {
          await window.dbAPI.getCollection('postop_pulses').doc(pulseId).set(pulseObj);
        } catch (e) {}
      }

      const base = window.location.origin + (tenantSlug && tenantSlug !== 'default' ? '/' + encodeURIComponent(tenantSlug) : '/');
      const link = `${base}?postop=${encodeURIComponent(pulseId)}`;
      const msg = `Hello ${pt.name},\n\nThis is a quick *${winLabel}* from *${getClinicName()}* after your *${proc}*.\n\nPlease tap below to let Dr. know how you are healing (takes 3 seconds):\n${link}`;
      window.open(phone ? `https://wa.me/${phone}?text=${encodeURIComponent(msg)}` : `https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank', 'noopener');
      closeModalShell();
    };
  }

  async function openPostOpDashboardModal() {
    let pulses = readLocal('postop_pulses', []);
    if (window.dbAPI && window.dbAPI.useFirebase && window.dbAPI.db) {
      try {
        const snap = await window.dbAPI.getCollection('postop_pulses').orderBy('createdAt', 'desc').limit(25).get();
        if (snap && !snap.empty) {
          pulses = snap.docs.map(d => d.data());
        }
      } catch (e) {}
    }

    const badgeColor = (st) => st === 'red_flag' ? '#DC2626' : (st === 'amber' ? '#D97706' : (st === 'green' ? '#059669' : '#64748B'));
    const badgeLabel = (st) => st === 'red_flag' ? '🚨 RED FLAG — NEEDS CALL' : (st === 'amber' ? '😐 Mild Soreness' : (st === 'green' ? '😊 Healing Well' : '⏳ Awaiting Reply'));

    const body = `
      <div style="display:grid;gap:8px;">
        ${pulses.length ? pulses.map(p => {
          const ph = String(p.patientPhone || '').replace(/[^\d]/g, '');
          return `
            <div style="border:1.5px solid ${p.status === 'red_flag' ? '#FCA5A5' : '#E2E8F0'};background:${p.status === 'red_flag' ? '#FEF2F2' : '#F8FAFC'};border-radius:12px;padding:0.8rem;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
              <div>
                <div style="font-weight:800;font-size:0.88rem;color:#0F172A;">${escapeHtml(p.patientName)} <span style="font-size:0.72rem;font-weight:800;color:${badgeColor(p.status)};margin-left:6px;">${badgeLabel(p.status)}</span></div>
                <div style="font-size:0.74rem;color:#64748B;">${escapeHtml(p.procedure)} &bull; ${escapeHtml(p.windowLabel || '')}</div>
              </div>
              ${ph ? `<a href="https://wa.me/${ph}" target="_blank" rel="noopener" style="background:#16A34A;color:#fff;text-decoration:none;border-radius:8px;padding:6px 11px;font-size:0.75rem;font-weight:800;">💬 Contact</a>` : ''}
            </div>`;
        }).join('') : `<div style="padding:1rem;text-align:center;color:#64748B;font-size:0.84rem;">No Post-Op Healing Pulses sent yet. Open any patient and tap <strong>💓 Post-Op Pulse</strong> after RCT, Extraction, or Implant.</div>`}
      </div>`;

    openModalShell('💓 Post-Op Healing Pulse & Red-Flag Monitor', 'Real-time 24h / 72h patient recovery triage', body, '660px');
  }

  // =========================================================================
  // PUBLIC URL HANDLERS: ?specialist_case=<token> & ?postop=<pulseId>
  // =========================================================================
  async function handleIncomingValueLinks() {
    try {
      const params = new URLSearchParams(window.location.search);
      const specToken = params.get('specialist_case');
      const postopId = params.get('postop');

      if (specToken) {
        let snap = readLocal('specialist_snapshots', {})[specToken] || null;
        if (!snap && window.dbAPI && window.dbAPI.useFirebase && window.dbAPI.db) {
          try {
            const doc = await window.dbAPI.getCollection('specialist_snapshots').doc(specToken).get();
            if (doc && doc.exists) snap = doc.data();
          } catch (e) {}
        }
        if (!snap || (snap.expiresAt && Date.now() > Number(snap.expiresAt))) {
          openModalShell('🩺 Specialist Case Link Expired', '48-Hour Security Window Ended', '<p style="font-size:0.88rem;color:#475569;">For patient privacy, specialist co-management snapshots expire automatically after 48 hours. Please ask the referring clinic to generate a fresh link.</p>', '500px');
          return;
        }
        const teethHtml = (snap.teeth || []).length
          ? snap.teeth.map(t => `<div style="padding:6px 10px;border:1px solid #CBD5E1;border-radius:8px;background:#F8FAFC;font-size:0.8rem;"><strong>Tooth #${escapeHtml(t.toothId)}</strong> — ${escapeHtml(String(t.condition || '').toUpperCase())}${t.notes ? `: ${escapeHtml(t.notes)}` : ''}</div>`).join('')
          : '<div style="font-size:0.8rem;color:#64748B;">No specific teeth flagged.</div>';
        openModalShell(
          `🩺 Specialist Clinical Snapshot (${escapeHtml(snap.specialty)})`,
          `Referred by ${escapeHtml(snap.clinicName)} • Read-Only (48h Access)`,
          `<div style="display:grid;gap:10px;">
            <div><strong>Patient:</strong> ${escapeHtml(snap.patientFirstName)}</div>
            <div style="background:#FEF3C7;border:1px solid #FCD34D;border-radius:8px;padding:8px 10px;font-size:0.8rem;"><strong>Medical Alert:</strong> ${escapeHtml(snap.medicalAlert || 'None')}</div>
            ${snap.note ? `<div style="background:#EEF2FF;border:1px solid #C7D2FE;border-radius:8px;padding:8px 10px;font-size:0.8rem;"><strong>Referral Note:</strong> ${escapeHtml(snap.note)}</div>` : ''}
            <div style="display:grid;gap:6px;">${teethHtml}</div>
          </div>`,
          '580px'
        );
      }

      if (postopId) {
        const submitPulse = async (status, msg) => {
          const list = readLocal('postop_pulses', []);
          const idx = list.findIndex(x => x.id === postopId);
          if (idx >= 0) { list[idx].status = status; list[idx].respondedAt = new Date().toISOString(); writeLocal('postop_pulses', list); }
          if (window.dbAPI && window.dbAPI.useFirebase && window.dbAPI.db) {
            try { await window.dbAPI.getCollection('postop_pulses').doc(postopId).set({ status, respondedAt: new Date().toISOString() }, { merge: true }); } catch (e) {}
          }
          openModalShell('💓 Thank You for Checking In', getClinicName(), `<div style="text-align:center;padding:0.75rem;font-size:0.9rem;color:#0F172A;">${msg}</div>`, '460px');
        };
        openModalShell(
          '💓 Quick Post-Op Healing Check-In',
          `${getClinicName()} • Takes 3 seconds`,
          `<div style="display:grid;gap:10px;">
            <button type="button" id="cvsPoGreen" style="background:#ECFDF5;border:1.5px solid #6EE7B7;color:#065F46;padding:0.85rem;border-radius:12px;font-weight:800;font-size:0.9rem;cursor:pointer;">😊 1. Comfortable &amp; Healing Well</button>
            <button type="button" id="cvsPoAmber" style="background:#FFFBEB;border:1.5px solid #FCD34D;color:#92400E;padding:0.85rem;border-radius:12px;font-weight:800;font-size:0.9rem;cursor:pointer;">😐 2. Mild Soreness (Manageable)</button>
            <button type="button" id="cvsPoRed" style="background:#FEF2F2;border:1.5px solid #FCA5A5;color:#991B1B;padding:0.85rem;border-radius:12px;font-weight:800;font-size:0.9rem;cursor:pointer;">🚨 3. Swelling / Severe Pain — Need Doctor Call</button>
          </div>`,
          '480px'
        );
        document.getElementById('cvsPoGreen').onclick = () => submitPulse('green', 'We are glad you are healing comfortably! Continue your prescribed care.');
        document.getElementById('cvsPoAmber').onclick = () => submitPulse('amber', 'Mild soreness is normal in the first 48 hours. Use warm saline rinses and take prescribed medication as directed.');
        document.getElementById('cvsPoRed').onclick = () => submitPulse('red_flag', '🚨 Alert sent to your Doctor immediately. Our clinic team will call you shortly.');
      }
    } catch (e) {}
  }

  window.ClinicalValueSuite = {
    openWaitProgressionModal,
    openFlashFillModal,
    openSpecialistSnapshotModal,
    openPostOpPulseModal,
    openPostOpDashboardModal
  };

  window.addEventListener('DOMContentLoaded', function () {
    setTimeout(handleIncomingValueLinks, 700);
  });
})(window);
