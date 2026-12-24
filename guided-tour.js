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
                selector: '#langSelect',
                title: 'Step 5: Choose Your Language',
                body: 'Switch the entire clinic interface between English (EN), Hindi (HI), and Gujarati (GU) anytime with one tap.',
                beforeShow: () => { if (typeof showSection === 'function') showSection('home'); }
            },
            {
                selector: '#portal-nav-item',
                title: 'Step 6: Clinical Portal (Doctors & Staff)',
                body: 'Doctors and clinic staff open the Clinical Portal here for Interactive Visual Charting, Voice Notes, Digital Rx, Specialty Trackers & Clinic Ops.',
                beforeShow: () => { if (typeof showSection === 'function') showSection('home'); }
            },
            {
                selector: '#headerTourBtn',
                title: 'Replay Guide Anytime',
                body: 'You are all set! Whenever you want to revisit this step-by-step walkthrough, just tap the Tour button right here.',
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
                selector: '#clinicOpsTabBtn',
                title: '3. Clinic Operations & Compliance',
                body: 'Log daily Autoclave sterilization cycles, track dental consumables & expiry alerts, and calculate associate doctor payouts.',
                beforeShow: () => { if (typeof showDashboardTab === 'function') showDashboardTab('patients'); }
            },
            {
                selector: 'button[onclick*="showDashboardTab(\'qr\')"]',
                title: '4. Instant Reception Booking QR',
                body: 'Display or print your clinic\'s custom QR code at reception so walk-in patients can scan and book in seconds.',
                beforeShow: () => { if (typeof showDashboardTab === 'function') showDashboardTab('patients'); }
            },
            {
                selector: '#dashTourBtn',
                title: '5. Replay Clinical Guide Anytime',
                body: 'Onboarding new staff or need a quick refresher? Tap Guide anytime to replay this interactive walkthrough.',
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

    window.GuidedTour = {
        start: startTour,
        next: nextStep,
        prev: prevStep,
        end: endTour,
        autoStartForUser: autoStartForUser
    };
})(window);
