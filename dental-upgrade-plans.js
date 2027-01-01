/**
 * dental-upgrade-plans.js
 * Isolated Regional Pricing, 1-Month Free Trial & Upgrade Plans Module for Dental Clinics.
 * Mirrors the regional currency architecture (IN INR, ME AED, US USD, EU EUR) with
 * automatic browser timezone detection AND manual region switching.
 */
(function (window) {
  'use strict';

  const TRIAL_DAYS = 30; // 1-Month Full Pro Free Trial by default

  const REGIONS = {
    IN: {
      code: 'IN',
      label: 'India (INR ₹)',
      currency: '₹',
      inrRate: 1,
      rateLabel: '',
      domainCostNote: 'Free Custom Subdomain Included • Dedicated Clinic Mobile App Ready',
      starter: { baseMonthly: 699, discountMonthly: 399, baseAnnualMonthly: 559, discountAnnualMonthly: 319, annualTotal: 3828 },
      pro: { baseMonthly: 1199, discountMonthly: 699, baseAnnualMonthly: 959, discountAnnualMonthly: 559, annualTotal: 6708 },
      clinicPlus: { baseMonthly: 1999, discountMonthly: 1199, baseAnnualMonthly: 1599, discountAnnualMonthly: 959, annualTotal: 11508 },
      vsCompetitors: {
        starter: 'Practo Ray & Clinicea charge ₹1,200–₹2,500/mo without FDI visual odontogram or chairside voice charting.',
        pro: '60% lower than legacy Indian dental software — includes FDI Charting, X-Ray Annotator, Digital Rx & WhatsApp Recalls.',
        clinicPlus: 'Cheaper than a single associate software license elsewhere, with up to 10 doctors, Autoclave logs & Payout splits.'
      },
      benchmarks: [
        { name: 'Our Dental Suite (Pro Suite)', price: '₹699/mo (₹559/mo annual)', missing: 'All-in-One: FDI Charting, Voice Notes, Endo/Perio/Aligner, X-Ray Annotator, Digital Rx & Patient Portal', highlight: true },
        { name: 'Practo Ray / Tab32 India', price: '₹1,500 – ₹3,500/mo', missing: 'No 6-point Perio BOP, no Aligner tracker, extra charges for SMS/WhatsApp recalls' },
        { name: 'Legacy Desktop Dental Software', price: '₹18,000 – ₹35,000/yr + AMC', missing: 'Tied to 1 clinic PC, no mobile app, no cloud X-ray annotation or patient self-service portal' }
      ]
    },
    ME: {
      code: 'ME',
      label: 'Middle East / UAE (AED)',
      currency: 'AED ',
      inrRate: 23,
      rateLabel: '1 AED ≈ ₹23 INR',
      domainCostNote: 'Regional GCC Hosting • Multi-Chair & Associate Payout Ready',
      starter: { baseMonthly: 79, discountMonthly: 49, baseAnnualMonthly: 63, discountAnnualMonthly: 39, annualTotal: 468 },
      pro: { baseMonthly: 149, discountMonthly: 89, baseAnnualMonthly: 119, discountAnnualMonthly: 71, annualTotal: 852 },
      clinicPlus: { baseMonthly: 249, discountMonthly: 149, baseAnnualMonthly: 199, discountAnnualMonthly: 119, annualTotal: 1428 },
      vsCompetitors: {
        starter: 'Save over 75% vs UAE clinic systems that start at AED 350+/mo with steep onboarding fees.',
        pro: 'Complete FDI Odontogram, X-Ray Annotator, 3-Tier Treatment Quotes & Digital E-Consent at AED 89/mo.',
        clinicPlus: 'Built for multi-specialty Dubai/Abu Dhabi dental centers — up to 10 doctors & 20 chairs.'
      },
      benchmarks: [
        { name: 'Our Dental Suite (Pro Suite)', price: 'AED 89/mo (AED 71/mo annual)', missing: 'FDI Odontogram, Endo/Perio/Aligner, X-Ray Annotator, 3-Tier Case Quotes & Branded Clinic App', highlight: true },
        { name: 'Clinicea / Pabau GCC', price: 'AED 350 – AED 750/mo', missing: 'Per-practitioner add-ons, complex setup, separate imaging add-ons' },
        { name: 'Enterprise Clinic ERPs', price: 'AED 1,200+/mo', missing: 'Heavy training overhead, no instant QR patient booking or chairside voice notes' }
      ]
    },
    US: {
      code: 'US',
      label: 'USA / North America (USD $)',
      currency: '$',
      inrRate: 85,
      rateLabel: '1 USD ≈ ₹85 INR',
      domainCostNote: 'HIPAA-Conscious Cloud Architecture • Zero Setup Fees',
      starter: { baseMonthly: 29, discountMonthly: 19, baseAnnualMonthly: 23, discountAnnualMonthly: 15, annualTotal: 180 },
      pro: { baseMonthly: 49, discountMonthly: 29, baseAnnualMonthly: 39, discountAnnualMonthly: 23, annualTotal: 276 },
      clinicPlus: { baseMonthly: 89, discountMonthly: 49, baseAnnualMonthly: 71, discountAnnualMonthly: 39, annualTotal: 468 },
      vsCompetitors: {
        starter: '90% less expensive than Open Dental, Dentrix, or Curve Hero ($250–$450/mo) with zero server maintenance.',
        pro: 'Includes chairside Voice Notes, X-Ray Annotator, 3-Tier Good/Better/Best Quotes & E-Consent for $29/mo.',
        clinicPlus: 'Multi-doctor & multi-operatory scale at $49/mo — a fraction of legacy US practice management suites.'
      },
      benchmarks: [
        { name: 'Our Dental Suite (Pro Suite)', price: '$29/mo ($23/mo annual)', missing: 'FDI Charting, Voice Clinical Notes, Endo/Perio/Aligner, X-Ray Annotator & Patient Portal', highlight: true },
        { name: 'Curve Hero / Dentrix Ascend', price: '$299 – $499/mo', missing: 'Long annual contracts, expensive imaging & patient messaging add-ons' },
        { name: 'SimplePractice / JaneApp', price: '$79 – $149/mo', missing: 'Not dental-specific — lacks tooth-by-tooth odontogram, RCT lengths & 6-point Perio BOP' }
      ]
    },
    EU: {
      code: 'EU',
      label: 'Europe / UK (EUR €)',
      currency: '€',
      inrRate: 92,
      rateLabel: '1 EUR ≈ ₹92 INR',
      domainCostNote: 'GDPR-Aligned Practice Controls • Instant Cloud Access',
      starter: { baseMonthly: 25, discountMonthly: 17, baseAnnualMonthly: 20, discountAnnualMonthly: 14, annualTotal: 168 },
      pro: { baseMonthly: 45, discountMonthly: 27, baseAnnualMonthly: 36, discountAnnualMonthly: 22, annualTotal: 264 },
      clinicPlus: { baseMonthly: 79, discountMonthly: 45, baseAnnualMonthly: 63, discountAnnualMonthly: 36, annualTotal: 432 },
      vsCompetitors: {
        starter: 'Under €1/day for solo dentists — replaces paper charts, spreadsheets & separate appointment tools.',
        pro: 'Includes FDI/ISO Odontogram, Endo/Perio charting, X-Ray markup & automated recall workflows.',
        clinicPlus: 'Scale up to 10 dentists & 20 chairs with Sterilization Compliance & Associate Payout tracking.'
      },
      benchmarks: [
        { name: 'Our Dental Suite (Pro Suite)', price: '€27/mo (€22/mo annual)', missing: 'Full FDI Charting, Voice Dictation, X-Ray Annotator, Digital Rx & Branded Mobile App', highlight: true },
        { name: 'Dentally / Software of Excellence', price: '€150 – €350/mo', missing: 'High per-chair pricing and paid add-ons for patient portal & treatment plans' },
        { name: 'Generic Booking Tools', price: '€49 – €99/mo', missing: 'No clinical dental charting, no lab/crown tracker, no sterilization logs' }
      ]
    }
  };

  const PLAN_DETAILS = {
    starter: {
      name: 'Starter Plan',
      badge: 'SOLO PRACTICE',
      maxDoctors: 1,
      maxChairs: 2,
      highlight: false,
      features: [
        '1 Dentist • Up to 2 Dental Chairs',
        'Interactive Adult & Pediatric FDI Odontogram',
        '1-Tap QR Priority Appointment Booking',
        'Digital Prescriptions & Allergy Guard',
        'Chairside Billing, UPI Receipts & Ledger',
        '24/7 Patient Self-Service Portal'
      ]
    },
    pro: {
      name: 'Pro Suite (Recommended)',
      badge: 'MOST POPULAR',
      maxDoctors: 3,
      maxChairs: 5,
      highlight: true,
      features: [
        'Up to 3 Dentists • Up to 5 Dental Chairs',
        'Everything in Starter, plus:',
        'Hands-Free Voice Clinical Notes Dictation',
        'Endo (RCT), 6-Point Perio & Aligner Trackers',
        'Live X-Ray / RVG Annotator & Before/After Compare',
        'Good / Better / Best 3-Tier Quotes & E-Consent',
        'Dental Lab Case Tracker & Automated WhatsApp Recalls'
      ]
    },
    clinicPlus: {
      name: 'Clinic Plus',
      badge: 'MULTI-CHAIR & GROUP',
      maxDoctors: 10,
      maxChairs: 20,
      highlight: false,
      features: [
        'Up to 10 Dentists • Up to 20 Chairs',
        'Everything in Pro Suite, plus:',
        'Autoclave Sterilization & Expiry Compliance Logs',
        'Inventory Stock Alerts & Associate Payout Splits',
        'VIP Patient Loyalty & Annual Membership Club',
        'Branded Clinic Android & iOS Mobile App',
        'Priority Onboarding & Dedicated Account Support'
      ]
    }
  };

  let selectedRegion = null;
  let selectedBillingCycle = 'monthly';
  let currentSelectedPlanPack = null;

  function detectRegion() {
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
      if (/Dubai|Riyadh|Qatar|Kuwait|Muscat|Bahrain|Baghdad|Amman|Beirut/i.test(tz)) return 'ME';
      if (/America\//i.test(tz)) return 'US';
      if (/Europe\//i.test(tz)) return 'EU';
      if (/Asia\/(Kolkata|Calcutta|Colombo|Dhaka|Kathmandu|Karachi)/i.test(tz)) return 'IN';
      if (new Date().getTimezoneOffset() === -330) return 'IN';
    } catch (e) {}
    return 'IN';
  }

  function getActiveRegion() {
    selectedRegion = detectRegion();
    return selectedRegion;
  }

  function formatMoney(regionCode, amount) {
    const reg = REGIONS[regionCode] || REGIONS.IN;
    if (regionCode === 'IN') {
      return `₹${Number(amount).toLocaleString('en-IN')}`;
    }
    return `${reg.currency}${Number(amount).toLocaleString('en-US')}`;
  }

  function getSubscriptionState() {
    if (window.dbAPI && typeof window.dbAPI.getTenantSubscription === 'function') {
      return window.dbAPI.getTenantSubscription();
    }
    return {
      plan: 'trial',
      status: 'trial',
      trialDays: TRIAL_DAYS,
      trialDaysLeft: TRIAL_DAYS,
      maxDoctors: 3,
      maxChairs: 5
    };
  }

  function getTrialStatus() {
    const sub = getSubscriptionState();
    return {
      active: sub.status === 'trial',
      daysLeft: sub.trialDaysLeft || 0,
      expired: sub.status === 'expired',
      trialDays: sub.trialDays || TRIAL_DAYS,
      trialEndDate: sub.trialEndDate || null
    };
  }

  function getEntitlements() {
    const sub = getSubscriptionState();
    if (sub && sub.entitlements) return sub.entitlements;
    if (window.dbAPI && typeof window.dbAPI.getPlanEntitlements === 'function') {
      return window.dbAPI.getPlanEntitlements(sub.plan, sub.status);
    }
    return {
      fdiCharting: true, qrBooking: true, digitalRx: true, billingUpi: true, patientPortal: true,
      voiceNotes: true, endoPerioAligner: true, xrayAnnotator: true, threeTierQuotes: true,
      eConsent: true, labRecallWhatsapp: true, clinicOps: false, vipLoyalty: false, brandedMobileApp: false
    };
  }

  function hasFeature(featureKey) {
    const ent = getEntitlements();
    return ent[featureKey] !== false;
  }

  function applyPlanEntitlementsToUI() {
    const ent = getEntitlements();
    const gates = [
      { sel: '#clinicOpsTabBtn', key: 'clinicOps', reqPlan: 'Clinic Plus' },
      { sel: '#headerAppDownloadBtn, #heroAppDownloadBtn, #mobile-app-nav', key: 'brandedMobileApp', reqPlan: 'Clinic Plus' },
      { sel: '[data-tab="membership"]', key: 'vipLoyalty', reqPlan: 'Clinic Plus' },
      { sel: '[data-tab="endo-rct"], [data-tab="perio-chart"], [data-tab="ortho-aligner"]', key: 'endoPerioAligner', reqPlan: 'Pro Suite' },
      { sel: '[data-tab="xray-annotator"], [data-tab="before-after"]', key: 'xrayAnnotator', reqPlan: 'Pro Suite' },
      { sel: '[data-tab="consents"]', key: 'eConsent', reqPlan: 'Pro Suite' },
      { sel: '[data-tab="treatment-plans"]', key: 'threeTierQuotes', reqPlan: 'Pro Suite' },
      { sel: '[data-tab="dental-lab"], [data-tab="recalls"]', key: 'labRecallWhatsapp', reqPlan: 'Pro Suite' },
      { sel: '#voiceDictateBtn', key: 'voiceNotes', reqPlan: 'Pro Suite' },
      { sel: '#growthHubDashBtn, #flashFillDashBtn, #postOpDashBtn, #leakageRadarDashBtn', key: 'labRecallWhatsapp', reqPlan: 'Pro Suite' }
    ];
    gates.forEach(g => {
      const unlocked = ent[g.key] !== false;
      document.querySelectorAll(g.sel).forEach(el => {
        if (!unlocked) {
          el.setAttribute('data-plan-locked', g.reqPlan);
          el.style.opacity = '0.72';
          if (!el.dataset.cvsLockBadge && !el.innerHTML.includes('🔒')) {
            el.dataset.cvsLockBadge = '1';
            el.insertAdjacentHTML('beforeend', ' <span class="plan-lock-ico" style="font-size:0.7em;">🔒</span>');
          }
          if (!el.dataset.cvsGateBound) {
            el.dataset.cvsGateBound = '1';
            el.addEventListener('click', function (ev) {
              const req = el.getAttribute('data-plan-locked');
              if (req) {
                ev.preventDefault();
                ev.stopImmediatePropagation();
                alert(`This feature is included in ${req}. Upgrade your clinic plan to unlock it immediately.`);
                openUpgradeModal();
              }
            }, true);
          }
        } else {
          el.removeAttribute('data-plan-locked');
          el.style.opacity = '';
          const ico = el.querySelector('.plan-lock-ico');
          if (ico) ico.remove();
          delete el.dataset.cvsLockBadge;
        }
      });
    });
  }

  function syncHeaderPlanBadge() {
    const sub = getSubscriptionState();
    applyPlanEntitlementsToUI();
    const btns = [
      document.getElementById('headerUpgradeBtn'),
      document.getElementById('dashUpgradeBtn')
    ].filter(Boolean);

    btns.forEach(btn => {
      const labelEl = btn.querySelector('.upgrade-btn-label');
      const tagEl = btn.querySelector('.upgrade-btn-tag');
      if (sub.status === 'active') {
        const planTitle = (PLAN_DETAILS[sub.plan] && PLAN_DETAILS[sub.plan].name.replace(' (Recommended)', '')) || 'Pro Suite';
        if (labelEl) labelEl.textContent = planTitle;
        if (tagEl) {
          tagEl.textContent = 'ACTIVE';
          tagEl.style.background = '#10B981';
          tagEl.style.color = '#FFFFFF';
        }
      } else if (sub.status === 'trial') {
        if (labelEl) labelEl.textContent = 'Upgrade';
        if (tagEl) {
          tagEl.textContent = `${sub.trialDaysLeft || TRIAL_DAYS}D TRIAL`;
          tagEl.style.background = '#F59E0B';
          tagEl.style.color = '#FFFFFF';
        }
      } else {
        if (labelEl) labelEl.textContent = 'Renew';
        if (tagEl) {
          tagEl.textContent = 'EXPIRED';
          tagEl.style.background = '#EF4444';
          tagEl.style.color = '#FFFFFF';
        }
      }
    });
  }

  function setRegion(regionCode) {
    if (!REGIONS[regionCode]) return;
    selectedRegion = regionCode;
    try {
      localStorage.setItem('dental_selected_region', regionCode);
    } catch (e) {}
    renderUpgradeView();
  }

  function setBillingCycle(cycle) {
    selectedBillingCycle = cycle === 'annual' ? 'annual' : 'monthly';
    renderUpgradeView();
  }

  function renderPlanCard(planKey, reg, sub, isAnnual) {
    const meta = PLAN_DETAILS[planKey];
    const price = reg[planKey];
    const displayMo = isAnnual ? price.discountAnnualMonthly : price.discountMonthly;
    const baseMo = isAnnual ? price.baseAnnualMonthly : price.baseMonthly;
    const annualTxt = isAnnual
      ? `Billed ${formatMoney(reg.code, price.annualTotal)}/yr (Save 20%)`
      : `Or ${formatMoney(reg.code, price.discountAnnualMonthly)}/mo billed annually`;

    const isCurrentPlan = sub.status === 'active' && sub.plan === planKey;
    const btnLabel = isCurrentPlan
      ? '✓ Current Active Plan'
      : `Upgrade to ${meta.name.replace(' (Recommended)', '')}`;

    return `
      <div style="background:#FFFFFF; border:${meta.highlight ? '2.5px solid #0D9488' : '1.5px solid #E2E8F0'}; border-radius:16px; padding:1.4rem; display:flex; flex-direction:column; position:relative; box-shadow:${meta.highlight ? '0 12px 28px rgba(13,148,136,0.14)' : '0 4px 12px rgba(0,0,0,0.03)'};">
        ${meta.highlight ? `<div style="position:absolute; top:-12px; left:50%; transform:translateX(-50%); background:linear-gradient(135deg,#0D9488 0%,#0F766E 100%); color:#FFFFFF; font-size:0.68rem; font-weight:900; padding:3px 12px; border-radius:999px; white-space:nowrap;">MOST POPULAR FOR DENTAL CLINICS</div>` : ''}
        <div style="font-size:0.7rem; font-weight:800; color:${meta.highlight ? '#0D9488' : '#64748B'}; text-transform:uppercase; margin-top:${meta.highlight ? '6px' : '0'};">${meta.badge}</div>
        <h3 style="font-size:1.2rem; font-weight:900; color:#0F172A; margin:4px 0 0.45rem 0;">${meta.name}</h3>

        <div style="display:flex; align-items:baseline; gap:8px; margin-bottom:0.2rem;">
          <span style="font-size:1.95rem; font-weight:900; color:${meta.highlight ? '#0F766E' : '#0F172A'};">${formatMoney(reg.code, displayMo)}</span>
          <span style="font-size:0.82rem; color:#64748B; font-weight:700;">/ month</span>
          <span style="font-size:0.82rem; color:#94A3B8; text-decoration:line-through; font-weight:700;">${formatMoney(reg.code, baseMo)}</span>
        </div>
        <div style="font-size:0.74rem; color:#059669; font-weight:800; margin-bottom:0.85rem;">${annualTxt}</div>

        <div style="background:#F0FDFA; border:1px solid #99F6E4; border-radius:10px; padding:0.6rem 0.75rem; margin-bottom:0.9rem; font-size:0.75rem; color:#115E59; line-height:1.45;">
          <strong style="display:block; color:#0F766E; margin-bottom:2px;"><i class="fas fa-trophy" style="color:#D97706;"></i> Why Dentists Switch to Us:</strong>
          ${reg.vsCompetitors[planKey]}
        </div>

        <ul style="list-style:none; padding:0; margin:0; flex:1; display:flex; flex-direction:column; gap:0.45rem; font-size:0.8rem; color:#334155;">
          ${meta.features.map(f => `<li style="display:flex; align-items:flex-start; gap:7px;"><i class="fas fa-check-circle" style="color:#0D9488; margin-top:3px; flex-shrink:0;"></i><span>${f}</span></li>`).join('')}
        </ul>

        <button type="button" ${isCurrentPlan ? 'disabled' : ''} onclick="DentalUpgradePlans.openPaymentModal('${planKey}')" style="width:100%; margin-top:1.15rem; font-weight:800; padding:0.78rem 1rem; border-radius:10px; cursor:${isCurrentPlan ? 'default' : 'pointer'}; font-size:0.88rem; border:${meta.highlight ? 'none' : '1.5px solid #0D9488'}; background:${meta.highlight ? 'linear-gradient(135deg,#0D9488 0%,#0F766E 100%)' : '#FFFFFF'}; color:${meta.highlight ? '#FFFFFF' : '#0D9488'}; opacity:${isCurrentPlan ? '0.75' : '1'};">
          ${btnLabel}
        </button>
      </div>
    `;
  }

  function renderUpgradeView() {
    const container = document.getElementById('dentalUpgradeBody');
    if (!container) return;

    const regionCode = getActiveRegion();
    const reg = REGIONS[regionCode] || REGIONS.IN;
    const isAnnual = selectedBillingCycle === 'annual';
    const sub = getSubscriptionState();

    const totalTrialDays = Number(sub.trialDays) || TRIAL_DAYS;
    const activePlanLabel = sub.status === 'active'
      ? `${(PLAN_DETAILS[sub.plan] && PLAN_DETAILS[sub.plan].name) || 'Pro Suite'} (${sub.billingCycle === 'annual' ? 'Annual' : 'Monthly'})`
      : (sub.status === 'trial'
        ? `1-Month Full Pro Free Trial (${sub.trialDaysLeft} of ${totalTrialDays} days remaining)`
        : 'Free Trial Ended — Choose Your Plan to Continue');

    container.innerHTML = `
      <div style="max-width:1140px; margin:0 auto;">
        <!-- ACTIVE PLAN / TRIAL STATUS BANNER -->
        <div style="background:linear-gradient(135deg,#0F766E 0%,#0D9488 100%); color:#FFFFFF; border-radius:16px; padding:1.1rem 1.35rem; margin-bottom:1.35rem; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:1rem;">
          <div>
            <div style="font-size:0.72rem; font-weight:800; text-transform:uppercase; opacity:0.9;">Current Clinic Plan</div>
            <div style="font-size:1.18rem; font-weight:900; margin-top:2px;">${activePlanLabel}</div>
            <div style="font-size:0.78rem; opacity:0.92; margin-top:2px;">
              Dentists Allowed: <strong>${sub.maxDoctors || 3}</strong> • Chairs: <strong>${sub.maxChairs || 5}</strong>
              ${sub.trialEndDate && sub.status === 'trial' ? ` • Trial Ends: ${new Date(sub.trialEndDate).toLocaleDateString()}` : ''}
              ${sub.planExpiresAt && sub.status === 'active' ? ` • Renews: ${new Date(sub.planExpiresAt).toLocaleDateString()}` : ''}
            </div>
          </div>
          <div style="font-size:0.76rem; background:rgba(255,255,255,0.18); padding:0.55rem 0.9rem; border-radius:10px; font-weight:700;">
            <i class="fas fa-globe"></i> ${reg.domainCostNote}
          </div>
        </div>

        <!-- HEADER + DETECTED REGION BADGE + BILLING TOGGLE (OTHER REGION TABS HIDDEN) -->
        <div style="text-align:center; margin-bottom:1.5rem;">
          <h2 style="font-size:1.55rem; font-weight:900; color:#0F172A; margin:0 0 0.4rem 0;">
            Transparent Dental Clinic Pricing — Built for Every Practice Size
          </h2>
          <p style="color:#64748B; font-size:0.88rem; max-width:720px; margin:0 auto 1rem auto;">
            Every new clinic includes a <strong>30-Day (1-Month) Full Pro Free Trial</strong>.
          </p>

          <div style="display:flex; justify-content:center; align-items:center; flex-wrap:wrap; gap:0.75rem;">
            <span style="display:inline-flex; align-items:center; gap:6px; background:#F0FDFA; border:1px solid #99F6E4; color:#0F766E; padding:7px 14px; border-radius:10px; font-weight:800; font-size:0.8rem;">
              <i class="fas fa-map-marker-alt"></i> ${reg.label}
            </span>

            <div style="display:inline-flex; background:#F1F5F9; padding:4px; border-radius:12px; gap:4px;">
            <button type="button" onclick="DentalUpgradePlans.setBillingCycle('monthly')" style="border:none; padding:6px 14px; border-radius:8px; font-weight:800; font-size:0.8rem; cursor:pointer; background:${!isAnnual ? '#FFFFFF' : 'transparent'}; color:${!isAnnual ? '#0F172A' : '#64748B'}; box-shadow:${!isAnnual ? '0 2px 6px rgba(0,0,0,0.08)' : 'none'};">
              Monthly
            </button>
            <button type="button" onclick="DentalUpgradePlans.setBillingCycle('annual')" style="border:none; padding:6px 14px; border-radius:8px; font-weight:800; font-size:0.8rem; cursor:pointer; background:${isAnnual ? '#0D9488' : 'transparent'}; color:${isAnnual ? '#FFFFFF' : '#64748B'};">
              Annual (Save 20%)
            </button>
          </div>
        </div>

        <!-- 3 PLAN CARDS -->
        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(280px, 1fr)); gap:1.25rem; margin-bottom:1.75rem;">
          ${renderPlanCard('starter', reg, sub, isAnnual)}
          ${renderPlanCard('pro', reg, sub, isAnnual)}
          ${renderPlanCard('clinicPlus', reg, sub, isAnnual)}
        </div>

        <!-- REGIONAL COMPETITOR BENCHMARK TABLE -->
        <div style="background:#FFFFFF; border:1px solid #E2E8F0; border-radius:16px; padding:1.25rem; box-shadow:0 2px 8px rgba(0,0,0,0.03);">
          <h3 style="font-size:1rem; font-weight:900; color:#0F172A; margin:0 0 0.75rem 0;">
            <i class="fas fa-balance-scale" style="color:#0D9488;"></i> Value Comparison in ${reg.label}
          </h3>
          <div style="overflow-x:auto;">
            <table style="width:100%; border-collapse:collapse; font-size:0.82rem;">
              <thead>
                <tr style="background:#F8FAFC; text-align:left; border-bottom:2px solid #E2E8F0;">
                  <th style="padding:10px;">Platform</th>
                  <th style="padding:10px;">Typical Price</th>
                  <th style="padding:10px;">Clinical &amp; Practice Capability</th>
                </tr>
              </thead>
              <tbody>
                ${reg.benchmarks.map(b => `
                  <tr style="border-bottom:1px solid #E2E8F0; background:${b.highlight ? '#F0FDFA' : '#FFFFFF'}; font-weight:${b.highlight ? '800' : '500'};">
                    <td style="padding:10px; color:${b.highlight ? '#0F766E' : '#0F172A'};">${b.name}</td>
                    <td style="padding:10px; color:${b.highlight ? '#059669' : '#334155'};">${b.price}</td>
                    <td style="padding:10px; color:#475569;">${b.missing}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  function openUpgradeModal() {
    const modal = document.getElementById('dentalUpgradeModal');
    if (!modal) return;
    renderUpgradeView();
    modal.style.display = 'flex';
  }

  function closeUpgradeModal(event) {
    if (event && event.target && event.target.id !== 'dentalUpgradeModal') return;
    const modal = document.getElementById('dentalUpgradeModal');
    if (modal) modal.style.display = 'none';
  }

  function openPaymentModal(planId) {
    const regionCode = getActiveRegion();
    const reg = REGIONS[regionCode] || REGIONS.IN;
    const isAnnual = selectedBillingCycle === 'annual';
    const key = ['starter', 'pro', 'clinicPlus'].includes(planId) ? planId : 'pro';
    const price = reg[key];
    const amount = isAnnual ? price.annualTotal : price.discountMonthly;
    const convertedInr = reg.code === 'IN' ? amount : Math.round(amount * (reg.inrRate || 1));
    const meta = PLAN_DETAILS[key];
    const billingLabel = isAnnual ? 'Annual Plan' : 'Monthly Plan';
    const title = `${meta.name.replace(' (Recommended)', '')} (${billingLabel})`;

    currentSelectedPlanPack = {
      id: `sub_${key}_${selectedBillingCycle}`,
      name: title,
      planKey: key,
      billingCycle: selectedBillingCycle,
      maxDoctors: meta.maxDoctors,
      maxChairs: meta.maxChairs,
      priceInr: convertedInr,
      displayPrice: formatMoney(reg.code, amount),
      region: reg.code,
      regionLabel: reg.label,
      conversionRateText: reg.rateLabel || ''
    };

    const payModal = document.getElementById('dentalPlanPaymentModal');
    const summaryEl = document.getElementById('dentalPlanPaymentSummary');
    const statusEl = document.getElementById('dentalPlanPaymentStatus');
    if (statusEl) statusEl.style.display = 'none';
    if (summaryEl) {
      summaryEl.innerHTML = `
        <div style="border:2px solid #059669; background:#F0FDF4; border-radius:12px; padding:1rem; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
          <div>
            <div style="font-size:0.72rem; font-weight:800; color:#065F46; text-transform:uppercase;">Confirmed Plan Selection</div>
            <div style="font-size:1.08rem; font-weight:900; color:#064E3B;">${currentSelectedPlanPack.name}</div>
            <div style="font-size:0.76rem; color:#047857; font-weight:700;">Up to ${meta.maxDoctors} Dentist(s) • ${meta.maxChairs} Chair(s) • ${reg.label}</div>
          </div>
          <div style="text-align:right;">
            <div style="font-size:1.45rem; font-weight:900; color:#065F46;">${currentSelectedPlanPack.displayPrice}</div>
            ${reg.code !== 'IN' ? `<div style="font-size:0.74rem; font-weight:800; color:#0F766E;">Pay via UPI: ₹${convertedInr.toLocaleString('en-IN')} INR (${reg.rateLabel})</div>` : '<div style="font-size:0.7rem; color:#059669; font-weight:800;">Zero Gateway Convenience Fee</div>'}
          </div>
        </div>
      `;
    }
    if (payModal) payModal.style.display = 'flex';
  }

  function closePlanPaymentModal(event) {
    if (event && event.target && event.target.id !== 'dentalPlanPaymentModal') return;
    const payModal = document.getElementById('dentalPlanPaymentModal');
    if (payModal) payModal.style.display = 'none';
  }

  async function submitPlanPayment() {
    if (!currentSelectedPlanPack) return;
    const utrEl = document.getElementById('dentalPlanUtrInput');
    const emailEl = document.getElementById('dentalPlanEmailInput');
    const phoneEl = document.getElementById('dentalPlanPhoneInput');
    const statusEl = document.getElementById('dentalPlanPaymentStatus');
    const btn = document.getElementById('dentalPlanSubmitBtn');

    const utr = utrEl ? utrEl.value.trim() : '';
    const email = emailEl ? emailEl.value.trim() : '';
    const phone = phoneEl ? phoneEl.value.trim() : '';

    if (!utr || utr.length < 4) {
      alert('Please enter your UPI / Bank Transaction Reference (UTR) number.');
      return;
    }

    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Submitting...';
    }

    try {
      if (window.dbAPI && typeof window.dbAPI.submitSubscriptionUpgradeRequest === 'function') {
        await window.dbAPI.submitSubscriptionUpgradeRequest({
          ...currentSelectedPlanPack,
          planName: currentSelectedPlanPack.name,
          utrNumber: utr,
          contactEmail: email,
          contactPhone: phone
        });
      }
      if (statusEl) {
        statusEl.style.display = 'block';
        statusEl.innerHTML = `<i class="fas fa-check-circle"></i> Upgrade request submitted (UTR: <strong>${utr}</strong>). Our team will verify and activate your <strong>${currentSelectedPlanPack.name}</strong> shortly.`;
      }
      if (utrEl) utrEl.value = '';
    } catch (e) {
      alert('Could not submit request right now. Please contact support.');
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = 'Submit Payment & Request Activation';
      }
    }
  }

  window.DentalUpgradePlans = {
    TRIAL_DAYS,
    REGIONS,
    PLAN_DETAILS,
    detectRegion,
    getActiveRegion,
    setRegion,
    setBillingCycle,
    formatMoney,
    getSubscriptionState,
    getEntitlements,
    hasFeature,
    applyPlanEntitlementsToUI,
    getTrialStatus,
    syncHeaderPlanBadge,
    renderUpgradeView,
    openUpgradeModal,
    closeUpgradeModal,
    openPaymentModal,
    closePlanPaymentModal,
    submitPlanPayment
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => setTimeout(syncHeaderPlanBadge, 150));
  } else {
    setTimeout(syncHeaderPlanBadge, 150);
  }
})(window);
