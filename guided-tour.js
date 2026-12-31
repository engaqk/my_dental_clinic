/**
 * guided-tour.js - Interactive Spotlight, Directional Arrow & Auto-Redirect User Guide
 *
 * Features:
 * 1. Spotlight cutout + animated directional arrow pointing directly at each UI element.
 * 2. Auto-switches sections/tabs and smooth-scrolls to the exact target before highlighting.
 * 3. First-time-only auto-launch per clinic (waits cleanly for any startup modal to close).
 * 4. Dedicated "Tour" / "Guide" button support so users or doctors can replay anytime.
 * 5. Context-aware tracks: Public/Patient Tour & Clinical Dashboard (Doctor) Tour.
 */

(function(window) {
    'use strict';

    let activeSteps = [];
    let currentIndex = 0;
    let isTourActive = false;
    let overlayEl = null;
    let spotlightEl = null;
    let popoverEl = null;
    let resizeHandler = null;
    let keyHandler = null;

    function getTenantId() {
        return (window.dbAPI && window.dbAPI.tenantId)
            ? window.dbAPI.tenantId
            : (sessionStorage.getItem('activeTenantSlug') || localStorage.getItem('activeTenantId') || 'default');
    }

    function getClinicName() {
        const s = window.currentClinicSettings || {};
        return s.clinic_name || s.name || 'Dental Clinic';
    }

    function getCurrentUserEmail(explicitEmail) {
        if (explicitEmail && String(explicitEmail).trim()) {
            return String(explicitEmail).trim().toLowerCase();
        }
        try {
            const staff = JSON.parse(sessionStorage.getItem('staffUser') || 'null');
            if (staff && staff.email) return String(staff.email).trim().toLowerCase();
        } catch(e) {}
        try {
            const pat = JSON.parse(localStorage.getItem('tenant_patient_user_' + getTenantId()) || 'null');
            if (pat && pat.email) return String(pat.email).trim().toLowerCase();
        } catch(e) {}
        return '';
    }

    function getTourSeenKey(explicitEmail) {
        const email = getCurrentUserEmail(explicitEmail);
        if (!email) return '';
        return 'clinic_guided_tour_seen_' + getTenantId() + '_' + email;
    }

    function markTourSeen(explicitEmail) {
        try {
            const key = getTourSeenKey(explicitEmail);
            if (key) localStorage.setItem(key, 'true');
        } catch(e) {}
    }

    function isElementVisible(el) {
        if (!el) return false;
        const style = window.getComputedStyle(el);
        if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') return false;
        const rect = el.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0;
    }

    function buildPublicSteps() {
        const clinic = getClinicName();
        return [
            {
                selector: '#tenantShowcaseHero',
                title: `Welcome to ${clinic}`,
                body: 'This is your all-in-one dental care hub. Explore our clinical capabilities or use the quick buttons below to get started in seconds.',
                beforeShow: () => { if (typeof showSection === 'function') showSection('home'); }
            },
            {
                selector: '.appointment-form',
                title: 'Step 1: Book a Priority Visit',
                body: 'Fill in your full name, mobile number, preferred date, and dental concern, then tap Confirm Booking for an instant slot.',
                beforeShow: () => { if (typeof showSection === 'function') showSection('home'); }
            },
            {
                selector: 'a[onclick*="openPatientLookupModal"]',
                title: 'Step 2: View or Cancel Appointment',
                body: 'Already booked? Tap this link anytime with your mobile number to check your appointment status, timing, or reschedule.',
                beforeShow: () => { if (typeof showSection === 'function') showSection('home'); }
            },
            {
                selector: '#navDeskSwitcherBtn',
                title: 'Step 3: Switch Patient / Doctor Desk',
                body: 'Tap here to switch between the Patient Self-Service Portal (view your prescriptions, X-rays & bills) and the Clinical Staff Portal.',
                beforeShow: () => { if (typeof showSection === 'function') showSection('home'); }
            },
            {
                selector: '#headerAppDownloadBtn',
                title: 'Step 4: Install Clinic Mobile App',
                body: `Download the dedicated ${clinic} mobile app for Android or iOS for 1-tap booking, digital Rx access, and visit reminders.`,
                beforeShow: () => { if (typeof showSection === 'function') showSection('home'); }
            },
            {
                selector: '#langCodePill',
                title: 'Step 5: Choose Your Language (12 Languages)',
                body: 'Switch the entire clinic interface across English, Arabic (RTL), German, French, Spanish, Portuguese, Italian, Dutch, Chinese, Japanese, Hindi & Gujarati in one tap.',
                beforeShow: () => { if (typeof showSection === 'function') showSection('home'); }
            },
            {
                selector: '#headerUpgradeBtn',
                title: 'Step 6: Regional Plans & 1-Month Free Trial',
                body: 'View transparent plans tailored to your region and manage your 30-day full-feature free trial.',
                beforeShow: () => { if (typeof showSection === 'function') showSection('home'); }
            },
            {
                selector: '#portal-nav-item',
                title: 'Step 7: Clinical Portal (Doctors & Staff)',
                body: 'Doctors and staff open the Clinical Portal for FDI Charting, Voice Notes, Digital Rx + Pharmacology Guard, Morning Huddle & Growth Hub.',
                beforeShow: () => { if (typeof showSection === 'function') showSection('home'); }
            },
            {
                selector: '#headerTourBtn',
                title: 'Replay Guide Anytime',
                body: 'You are all set! Tap Tour or How to Use anytime to revisit this walkthrough or view the 1-screen Quick Guide.',
                beforeShow: () => { if (typeof showSection === 'function') showSection('home'); }
            }
        ];
    }

    function buildDoctorSteps() {
        return [
            {
                selector: 'button[onclick*="showDashboardTab(\'patients\')"]',
                title: '1. Patient Database & EMR',
                body: 'View all registered patients, search by name or mobile, and tap any patient to open their Full-Workspace 5-Domain Clinical Chart.',
                beforeShow: () => { if (typeof showDashboardTab === 'function') showDashboardTab('patients'); }
            },
            {
                selector: 'button[onclick*="showDashboardTab(\'schedule\')"]',
                title: '2. Appointment Schedule',
                body: 'Manage today\'s confirmed visits, update treatment statuses, and review upcoming chairside bookings at a glance.',
                beforeShow: () => { if (typeof showDashboardTab === 'function') showDashboardTab('schedule'); }
            },
            {
                selector: '#morningHuddleDashBtn',
                title: '3. Morning Huddle (60-Sec Daily Briefing)',
                body: 'See today\'s high-value cases, medical alerts, Comfort Banners, pending lab crowns, and 1-tap slot confirmations in one view.',
                beforeShow: () => { if (typeof showDashboardTab === 'function') showDashboardTab('patients'); }
            },
            {
                selector: '#clinicOpsTabBtn',
                title: '4. Clinic Operations & Compliance',
                body: 'Log daily Autoclave sterilization cycles, track dental consumables & expiry alerts, and calculate associate doctor payouts.',
                beforeShow: () => { if (typeof showDashboardTab === 'function') showDashboardTab('patients'); }
            },
            {
                selector: '#growthHubDashBtn',
                title: '5. Practice Growth & Safety Hub',
                body: 'Launch Smile Goal Simulator, Visual Procedure Explainer, Comfort Concierge, Chair-Gap Filler, Treatment Journeys, Pharmacology & Dose Guard, Post-Surgery Red Alerts & 5-Star Review Shield.',
                beforeShow: () => { if (typeof showDashboardTab === 'function') showDashboardTab('patients'); }
            },
            {
                selector: 'button[onclick*="showDashboardTab(\'qr\')"]',
                title: '6. Instant Reception Booking QR',
                body: 'Display or print your clinic\'s custom QR code at reception so walk-in patients can scan and book in seconds.',
                beforeShow: () => { if (typeof showDashboardTab === 'function') showDashboardTab('patients'); }
            },
            {
                selector: '#dashTourBtn',
                title: '7. Replay Clinical Guide Anytime',
                body: 'Onboarding new staff? Tap Guide for the interactive walkthrough or How to Use for the 1-screen quick manual.',
                beforeShow: () => { if (typeof showDashboardTab === 'function') showDashboardTab('patients'); }
            }
        ];
    }

    function ensureTourDOM() {
        if (overlayEl) return;

        overlayEl = document.createElement('div');
        overlayEl.id = 'guidedTourOverlay';
        overlayEl.className = 'guided-tour-overlay';
        overlayEl.style.display = 'none';

        spotlightEl = document.createElement('div');
        spotlightEl.id = 'guidedTourSpotlight';
        spotlightEl.className = 'guided-tour-spotlight';

        popoverEl = document.createElement('div');
        popoverEl.id = 'guidedTourPopover';
        popoverEl.className = 'guided-tour-popover';

        overlayEl.appendChild(spotlightEl);
        overlayEl.appendChild(popoverEl);
        document.body.appendChild(overlayEl);

        // Clicking outside popover closes tour safely
        overlayEl.addEventListener('click', (e) => {
            if (e.target === overlayEl) {
                endTour();
            }
        });
    }

    function positionSpotlightAndPopover(targetEl, step, stepIdx, totalSteps) {
        if (!targetEl || !spotlightEl || !popoverEl) return;

        const rect = targetEl.getBoundingClientRect();
        const pad = 8;
        const spotTop = Math.max(4, rect.top - pad);
        const spotLeft = Math.max(4, rect.left - pad);
        const spotWidth = Math.min(window.innerWidth - 8, rect.width + pad * 2);
        const spotHeight = rect.height + pad * 2;

        spotlightEl.style.top = spotTop + 'px';
        spotlightEl.style.left = spotLeft + 'px';
        spotlightEl.style.width = spotWidth + 'px';
        spotlightEl.style.height = spotHeight + 'px';

        // Build popover content
        const isFirst = stepIdx === 0;
        const isLast = stepIdx === totalSteps - 1;
        const dotsHtml = Array.from({ length: totalSteps }).map((_, i) =>
            `<span class="tour-dot ${i === stepIdx ? 'active' : ''}"></span>`
        ).join('');

        popoverEl.innerHTML = `
            <div class="tour-arrow" id="guidedTourArrow"></div>
            <div class="tour-header-row">
                <span class="tour-step-badge">Step ${stepIdx + 1} of ${totalSteps}</span>
                <button type="button" class="tour-close-x" onclick="GuidedTour.end()" aria-label="Close Tour">&times;</button>
            </div>
            <h4 class="tour-title">${step.title}</h4>
            <p class="tour-body">${step.body}</p>
            <div class="tour-dots-row">${dotsHtml}</div>
            <div class="tour-actions-row">
                <button type="button" class="tour-btn-skip" onclick="GuidedTour.end()">Skip</button>
                <button type="button" class="tour-btn-skip" onclick="GuidedTour.end(); GuidedTour.openHowToUsePopup()" style="color:#0D9488; font-weight:800;">All Features Guide</button>
                <div style="display:flex; gap:0.45rem;">
                    ${!isFirst ? `<button type="button" class="tour-btn-back" onclick="GuidedTour.prev()"><i class="fas fa-arrow-left"></i> Back</button>` : ''}
                    <button type="button" class="tour-btn-next" onclick="${isLast ? 'GuidedTour.end()' : 'GuidedTour.next()'}">
                        ${isLast ? 'Finish <i class="fas fa-check"></i>' : 'Next <i class="fas fa-arrow-right"></i>'}
                    </button>
                </div>
            </div>
        `;

        // Measure popover & choose smart placement (below, above, or centered fallback)
        popoverEl.style.visibility = 'hidden';
        popoverEl.style.display = 'block';
        const popRect = popoverEl.getBoundingClientRect();
        const arrowEl = document.getElementById('guidedTourArrow');

        const spaceBelow = window.innerHeight - (spotTop + spotHeight);
        const spaceAbove = spotTop;
        const gap = 14;

        let popTop = 0;
        let arrowClass = 'arrow-top';

        if (spaceBelow >= popRect.height + gap + 10) {
            popTop = spotTop + spotHeight + gap;
            arrowClass = 'arrow-top';
        } else if (spaceAbove >= popRect.height + gap + 10) {
            popTop = spotTop - popRect.height - gap;
            arrowClass = 'arrow-bottom';
        } else {
            // Very tall target: anchor cleanly near bottom or top of viewport inside view
            popTop = Math.max(16, Math.min(window.innerHeight - popRect.height - 16, spotTop + 24));
            arrowClass = 'arrow-none';
        }

        const targetCenterX = spotLeft + spotWidth / 2;
        let popLeft = targetCenterX - popRect.width / 2;
        popLeft = Math.max(12, Math.min(window.innerWidth - popRect.width - 12, popLeft));

        popoverEl.style.top = popTop + 'px';
        popoverEl.style.left = popLeft + 'px';
        popoverEl.style.visibility = 'visible';

        if (arrowEl) {
            arrowEl.className = 'tour-arrow ' + arrowClass;
            if (arrowClass === 'arrow-top' || arrowClass === 'arrow-bottom') {
                const arrowLeft = Math.max(18, Math.min(popRect.width - 26, targetCenterX - popLeft - 8));
                arrowEl.style.left = arrowLeft + 'px';
            }
        }
    }

    function showStep(index) {
        if (!isTourActive) return;
        if (index < 0) index = 0;
        if (index >= activeSteps.length) {
            endTour();
            return;
        }

        currentIndex = index;
        const step = activeSteps[index];

        try {
            if (typeof step.beforeShow === 'function') {
                step.beforeShow();
            }
        } catch(e) {}

        // Wait briefly for section switch, then find visible target
        setTimeout(() => {
            if (!isTourActive) return;
            const targetEl = document.querySelector(step.selector);
            if (!isElementVisible(targetEl)) {
                // Skip hidden/unavailable target cleanly
                if (currentIndex + 1 < activeSteps.length) {
                    showStep(currentIndex + 1);
                } else {
                    endTour();
                }
                return;
            }

            try {
                targetEl.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
            } catch(e) {
                targetEl.scrollIntoView();
            }

            // Re-measure after smooth scroll settles
            setTimeout(() => {
                if (!isTourActive) return;
                positionSpotlightAndPopover(targetEl, step, currentIndex, activeSteps.length);
            }, 340);
        }, 120);
    }

    function startTour(forceMode) {
        ensureTourDOM();
        markTourSeen();

        const dashEl = document.getElementById('dashboard');
        const isDashboardVisible = dashEl && window.getComputedStyle(dashEl).display !== 'none';

        if (forceMode === 'doctor' || (forceMode !== 'public' && isDashboardVisible)) {
            activeSteps = buildDoctorSteps();
        } else {
            activeSteps = buildPublicSteps();
        }

        isTourActive = true;
        currentIndex = 0;
        overlayEl.style.display = 'block';

        if (!resizeHandler) {
            resizeHandler = () => {
                if (!isTourActive || !activeSteps[currentIndex]) return;
                const el = document.querySelector(activeSteps[currentIndex].selector);
                if (isElementVisible(el)) {
                    positionSpotlightAndPopover(el, activeSteps[currentIndex], currentIndex, activeSteps.length);
                }
            };
            window.addEventListener('resize', resizeHandler);
        }

        if (!keyHandler) {
            keyHandler = (e) => {
                if (!isTourActive) return;
                if (e.key === 'Escape') endTour();
                else if (e.key === 'ArrowRight' || e.key === 'Enter') nextStep();
                else if (e.key === 'ArrowLeft') prevStep();
            };
            window.addEventListener('keydown', keyHandler);
        }

        showStep(0);
    }

    function nextStep() {
        showStep(currentIndex + 1);
    }

    function prevStep() {
        showStep(currentIndex - 1);
    }

    function endTour() {
        isTourActive = false;
        markTourSeen();
        if (overlayEl) overlayEl.style.display = 'none';
    }

    // Auto-start ONLY after a user logs in, and ONLY once per user per clinic.
    // Subsequent replays require clicking the Tour / Guide button.
    function autoStartForUser(userEmail, mode) {
        const email = getCurrentUserEmail(userEmail);
        if (!email) return;

        const key = getTourSeenKey(email);
        if (!key) return;
        try {
            if (localStorage.getItem(key) === 'true') return;
        } catch(e) { return; }

        let attempts = 0;
        const timer = setInterval(() => {
            attempts++;
            if (attempts > 25) { clearInterval(timer); return; }

            try {
                if (localStorage.getItem(key) === 'true') {
                    clearInterval(timer);
                    return;
                }
            } catch(e) { clearInterval(timer); return; }

            const gate = document.getElementById('firstTimeAccessGateModal');
            const vip = document.getElementById('vipStartupBenefitsModal');
            const profileModal = document.getElementById('patientProfileModal');
            const appModal = document.getElementById('mobileAppDownloadModal');

            const isModalBlocking = [gate, vip, profileModal, appModal].some(m => {
                if (!m) return false;
                return window.getComputedStyle(m).display !== 'none';
            });

            if (!isModalBlocking && document.readyState === 'complete') {
                clearInterval(timer);
                markTourSeen(email);
                setTimeout(() => startTour(mode || 'public'), 450);
            }
        }, 500);
    }

    // Compact 1-Screen "How to Use" Popup (minimal/zero scroll, covers all existing & new features)
    function openHowToUsePopup(tab = 'doctor') {
        let modal = document.getElementById('howToUseQuickModal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'howToUseQuickModal';
            modal.style.cssText = 'display:none; position:fixed; inset:0; background:rgba(15,23,42,0.72); z-index:9999; align-items:center; justify-content:center; padding:0.75rem;';
            modal.addEventListener('click', (e) => { if (e.target === modal) modal.style.display = 'none'; });
            document.body.appendChild(modal);
        }

        const doctorItems = [
            ['Patient Chart & FDI', 'Patients → tap any patient for 5-domain EMR, Voice Notes & X-Ray Annotator.'],
            ['Morning Huddle', 'Dashboard → Morning Huddle for 60-sec daily VIP cases, alerts & lab crowns due.'],
            ['Digital Rx & Dose Guard', 'Patient → Digital Rx → Pharmacology & Dose Guard for pregnancy/organ/pediatric checks.'],
            ['Smile Goal Simulator', 'Growth Hub → Smile Simulator for chairside Before/After shade & aligner previews.'],
            ['Visual Explainer', 'Growth Hub → Visual Procedure Explainer to show SVG storycards & share on WhatsApp.'],
            ['Comfort Concierge', 'Growth Hub → Comfort Concierge to view patient Teal Anxiety/Comfort Banners.'],
            ['Chair-Gap Filler', 'Growth Hub → Chair-Gap Filler to rescue cancelled slots via 1-tap WhatsApp invites.'],
            ['Post-Op & Journeys', 'Growth Hub → Treatment Journeys & Post-Surgery Red Alerts for Day-3+ dry socket flags.'],
            ['5-Star Review Shield', 'Growth Hub → Review Shield to set Google Review link & view private recovery alerts.'],
            ['Clinic Ops & Billing', 'Clinic Ops for Autoclave/Stock/Payouts; Billing for 3-tier quotes, E-Consent & Claim PDF.'],
            ['Upgrade & Free Trial', 'Header/Dashboard → Upgrade to view regional pricing & manage your 30-day free trial.'],
            ['12-Language Switcher', 'Top header EN pill switches UI across 12 languages including Arabic (RTL).'],
            ['Split-Pay / EMI & Recovery', 'Growth Hub / Case Builder → Split-Pay EMI, Quote Revenue Recovery & Family Recall Linker.'],
            ['Delay Risk, Claims & Loyalty', 'Growth Hub → Delay Cost Comparator, Claim Readiness Score & Birthday/Loyalty Gift Pass.'],
            ['Referrals, Portfolio & Pulse', 'Growth Hub → Specialist Referral Brief, Before/After Portfolio, Warranty Tracker & Chair Pulse.']
        ];

        const patientItems = [
            ['1-Tap Priority Booking', 'Fill the booking form on Home, pick a slot, and get instant confirmation.'],
            ['Pain & Urgency Triage', 'Booking Form → Quick Pain & Priority Check to score urgency & attach symptoms.'],
            ['Comfort Preferences', 'Booking Form / Portal → Comfort Preferences to alert your dentist of anxiety needs.'],
            ['My Smile Portal', 'Top menu → My Portal to view visit history, diagnoses, X-rays & invoices 24/7.'],
            ['Treatment Journey', 'Patient Portal → Treatment Journey to track multi-visit Implant, RCT & Aligner stages.'],
            ['Post-Surgery Check', 'Patient Portal → Post-Surgery Check for instant bleeding/swelling & dry-socket guidance.'],
            ['Directions & Visit Prep', 'Patient Portal → Directions & Prep for Google Maps, parking & what-to-bring checklist.'],
            ['Rate Visit & VIP Pass', 'Patient Portal → Rate Visit to unlock a VIP Family Pass & leave a Google Review.'],
            ['Clinic Mobile App', 'Top header → Get App to install the dedicated clinic Android / iOS app.']
        ];

        const items = tab === 'patient' ? patientItems : doctorItems;
        modal.innerHTML = `
          <div style="background:#FFFFFF; border-radius:18px; width:100%; max-width:980px; max-height:94vh; overflow-y:auto; box-shadow:0 24px 60px rgba(15,23,42,0.35); border:1px solid #E2E8F0;">
            <div style="background:linear-gradient(135deg,#0F766E 0%,#0D9488 100%); color:#FFFFFF; padding:0.75rem 1.15rem; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
              <div style="font-weight:900; font-size:0.98rem;"><i class="fas fa-book-open"></i> How to Use — Complete Quick Guide</div>
              <div style="display:flex; align-items:center; gap:6px;">
                <button type="button" onclick="GuidedTour.openHowToUsePopup('doctor')" style="border:none; padding:4px 10px; border-radius:99px; font-size:0.74rem; font-weight:800; cursor:pointer; background:${tab === 'doctor' ? '#FFFFFF' : 'rgba(255,255,255,0.2)'}; color:${tab === 'doctor' ? '#0F766E' : '#FFFFFF'};">Doctor &amp; Staff (12)</button>
                <button type="button" onclick="GuidedTour.openHowToUsePopup('patient')" style="border:none; padding:4px 10px; border-radius:99px; font-size:0.74rem; font-weight:800; cursor:pointer; background:${tab === 'patient' ? '#FFFFFF' : 'rgba(255,255,255,0.2)'}; color:${tab === 'patient' ? '#0F766E' : '#FFFFFF'};">Patient Guide (8)</button>
                <button type="button" onclick="document.getElementById('howToUseQuickModal').style.display='none'" style="background:rgba(255,255,255,0.2); border:none; color:#FFFFFF; width:28px; height:28px; border-radius:50%; cursor:pointer; font-size:1rem;">&times;</button>
              </div>
            </div>
            <div style="padding:0.9rem 1.1rem; display:grid; grid-template-columns:repeat(auto-fit, minmax(260px, 1fr)); gap:0.6rem;">
              ${items.map(([t, d], i) => `
                <div style="background:#F8FAFC; border:1px solid #E2E8F0; border-radius:10px; padding:0.55rem 0.75rem;">
                  <div style="font-weight:900; font-size:0.8rem; color:#0F766E; margin-bottom:2px;">${i + 1}. ${t}</div>
                  <div style="font-size:0.73rem; color:#475569; line-height:1.35;">${d}</div>
                </div>
              `).join('')}
            </div>
          </div>
        `;
        modal.style.display = 'flex';
    }

    window.GuidedTour = {
        start: startTour,
        next: nextStep,
        prev: prevStep,
        end: endTour,
        autoStartForUser: autoStartForUser,
        openHowToUsePopup: openHowToUsePopup
    };
})(window);
