/**
 * clinical-suite-v2.js - Clinical Safety, Perio, Ortho/Aligner, Post-Op & Tax Receipt Suite
 *
 * Strictly non-invasive: zero alterations to existing appointments, Rx saving, or ledger logic.
 */

(function(window) {
    'use strict';

    function getActivePatient() {
        return window.currentPatient || (typeof currentPatient !== 'undefined' ? currentPatient : null) || {};
    }

    function getClinicInfo() {
        const s = window.currentClinicSettings || {};
        return {
            name: s.clinic_name || s.name || 'Dental Clinic',
            doctor: s.doctor_name || 'Dental Specialist',
            phone: s.doctor_phone || s.phone || s.whatsapp || '',
            address: s.address || ''
        };
    }

    function esc(str) {
        return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    // =========================================================================
    // 1. SMART DRUG-ALLERGY & CONTRAINDICATION GUARD (DIGITAL Rx)
    // =========================================================================
    const SAFETY_RULES = [
        {
            alertKeywords: ['penicillin', 'amoxicillin', 'beta-lactam', 'augmentin'],
            drugKeywords: ['amoxicillin', 'augmentin', 'ampicillin', 'penicillin', 'cloxacillin', 'amox'],
            severity: 'danger',
            title: 'Penicillin / Beta-Lactam Allergy Alert',
            message: 'Patient has a documented Penicillin/Amoxicillin allergy. Consider Azithromycin or Clindamycin instead.'
        },
        {
            alertKeywords: ['sulfa', 'sulfonamide'],
            drugKeywords: ['sulfamethoxazole', 'cotrimoxazole', 'bactrim', 'septran'],
            severity: 'danger',
            title: 'Sulfa Drug Allergy Alert',
            message: 'Patient has a Sulfa allergy. Avoid sulfonamide antibiotics.'
        },
        {
            alertKeywords: ['blood thinner', 'anticoagulant', 'warfarin', 'aspirin', 'clopidogrel', 'bleeding'],
            drugKeywords: ['ibuprofen', 'ketorolac', 'diclofenac', 'aceclofenac', 'aspirin', 'naproxen', 'piroxicam', 'combiflam', 'zerodol', 'ketorol'],
            severity: 'warning',
            title: 'Bleeding Risk / Anticoagulant Caution',
            message: 'NSAIDs may increase bleeding risk with anticoagulants/blood thinners. Consider Paracetamol (Acetaminophen).'
        },
        {
            alertKeywords: ['pregnant', 'pregnancy', 'lactating'],
            drugKeywords: ['ibuprofen', 'ketorolac', 'diclofenac', 'aceclofenac', 'metronidazole', 'doxycycline', 'tetracycline', 'ciprofloxacin', 'ketorol', 'zerodol'],
            severity: 'danger',
            title: 'Pregnancy / Lactation Contraindication',
            message: 'Avoid NSAIDs (especially 3rd trimester), Metronidazole (1st trimester), and Tetracyclines/Fluoroquinolones during pregnancy.'
        },
        {
            alertKeywords: ['ulcer', 'gastritis', 'gerd', 'acidity', 'kidney', 'renal', 'ckd'],
            drugKeywords: ['ibuprofen', 'ketorolac', 'diclofenac', 'aceclofenac', 'piroxicam', 'naproxen', 'ketorol', 'zerodol', 'combiflam'],
            severity: 'warning',
            title: 'GI Ulcer / Renal Caution (NSAIDs)',
            message: 'NSAIDs can aggravate gastric ulcers or impair renal function. Ensure PPI co-prescription or use Paracetamol.'
        },
        {
            alertKeywords: ['diabet', 'sugar', 'hypertens', 'bp'],
            drugKeywords: ['dexamethasone', 'prednisolone', 'betamethasone', 'methylprednisolone', 'steroid'],
            severity: 'warning',
            title: 'Steroid Caution in Diabetes / Hypertension',
            message: 'Corticosteroids may elevate blood glucose and blood pressure. Monitor closely.'
        }
    ];

    async function checkRxSafety(medicinesList) {
        const banner = document.getElementById('rxSafetyGuardBanner');
        if (!banner) return;

        const meds = Array.isArray(medicinesList) ? medicinesList : (typeof currentRxMedicines !== 'undefined' ? currentRxMedicines : []);
        if (!meds || meds.length === 0) {
            banner.style.display = 'none';
            banner.innerHTML = '';
            return;
        }

        const pat = getActivePatient();
        let alertTokens = [];

        // Gather medical alerts from DB + DOM badges
        try {
            if (pat.mobile && window.dbAPI && typeof window.dbAPI.getPatientMedicalAlerts === 'function') {
                const data = await window.dbAPI.getPatientMedicalAlerts(pat.mobile);
                if (data && Array.isArray(data.alerts)) alertTokens.push(...data.alerts);
                if (data && data.notes) alertTokens.push(data.notes);
            }
        } catch(e) {}

        const badgesEl = document.getElementById('profileAlertsBadges');
        if (badgesEl && badgesEl.innerText) {
            alertTokens.push(badgesEl.innerText);
        }
        if (pat.history && Array.isArray(pat.history)) {
            pat.history.forEach(h => {
                if (Array.isArray(h.medicalAlerts)) alertTokens.push(...h.medicalAlerts);
            });
        }

        const combinedAlerts = alertTokens.join(' ').toLowerCase();
        if (!combinedAlerts.trim() || combinedAlerts.includes('no medical alerts')) {
            banner.style.display = 'none';
            banner.innerHTML = '';
            return;
        }

        const triggered = [];
        const medNamesLower = meds.map(m => (m.name || '').toLowerCase());

        SAFETY_RULES.forEach(rule => {
            const hasAlert = rule.alertKeywords.some(k => combinedAlerts.includes(k));
            if (!hasAlert) return;
            const matchedDrugs = meds.filter(m => rule.drugKeywords.some(dk => (m.name || '').toLowerCase().includes(dk))).map(m => m.name);
            if (matchedDrugs.length > 0) {
                triggered.push({ ...rule, matchedDrugs });
            }
        });

        if (triggered.length === 0) {
            banner.style.display = 'none';
            banner.innerHTML = '';
            return;
        }

        banner.style.display = 'block';
        banner.innerHTML = triggered.map(t => {
            const isDanger = t.severity === 'danger';
            return `<div style="background:${isDanger ? '#FEF2F2' : '#FFFBEB'}; border:1.5px solid ${isDanger ? '#FCA5A5' : '#FCD34D'}; border-left:5px solid ${isDanger ? '#DC2626' : '#D97706'}; border-radius:8px; padding:0.65rem 0.85rem; margin-bottom:0.5rem;">
                <div style="font-weight:900; font-size:0.82rem; color:${isDanger ? '#991B1B' : '#92400E'};">
                    <i class="fas fa-exclamation-triangle"></i> ${esc(t.title)} (${esc(t.matchedDrugs.join(', '))})
                </div>
                <div style="font-size:0.76rem; color:${isDanger ? '#B91C1C' : '#B45309'}; margin-top:2px;">${esc(t.message)}</div>
            </div>`;
        }).join('');
    }

    // =========================================================================
    // 2. 1-TAP POST-OP CARE INSTRUCTIONS SENDER
    // =========================================================================
    const POST_OP_GUIDES = {
        extraction: {
            title: 'Post-Extraction Care Instructions',
            points: [
                'Bite firmly on the cotton/gauze pack for 45 minutes; do not spit frequently.',
                'Avoid hot, spicy, or hard foods for the next 24 hours. Prefer cold/soft foods & ice cream.',
                'Do NOT use a straw, smoke, or rinse vigorously for 24 hours (protects the healing blood clot).',
                'Apply an external ice pack (15 min on / 15 min off) today to minimize swelling.',
                'From tomorrow, gently rinse with warm salt water 3 times daily after meals.'
            ]
        },
        rct: {
            title: 'Post-Root Canal (RCT) Care Instructions',
            points: [
                'Avoid chewing hard or sticky foods on the treated side until your permanent crown is placed.',
                'Mild tenderness on biting for 2-3 days is normal; take prescribed analgesics if needed.',
                'If a temporary filling feels loose or high, inform the clinic promptly.',
                'Do not skip your scheduled post-RCT crown sitting to prevent tooth fracture.'
            ]
        },
        implant: {
            title: 'Post-Dental Implant Care Instructions',
            points: [
                'Apply external cold compress intermittently for the first 6-8 hours.',
                'Consume soft, cool foods for 48 hours and avoid chewing directly on the implant site.',
                'Do NOT smoke or consume alcohol for at least 7 days (critical for bone healing).',
                'Use the prescribed Chlorhexidine mouthwash gently from tomorrow without vigorous spitting.'
            ]
        },
        scaling: {
            title: 'Post-Scaling & Gum Care Instructions',
            points: [
                'Mild tooth sensitivity to cold or slight gum tenderness for 2-3 days is normal.',
                'Avoid staining beverages (tea, coffee, turmeric, red wine) for the next 24 hours.',
                'Brush gently twice daily with a soft-bristle toothbrush and floss nightly.'
            ]
        },
        whitening: {
            title: 'Post-Teeth Whitening Care (48-Hour White Diet)',
            points: [
                'Follow a "White Diet" for 48 hours: avoid coffee, tea, cola, turmeric, berries, and smoking.',
                'Temporary cold sensitivity may occur for 24 hours; use desensitizing toothpaste if advised.'
            ]
        }
    };

    function sendPostOpGuide(procedureKey, channel) {
        const guide = POST_OP_GUIDES[procedureKey];
        if (!guide) return;
        const pat = getActivePatient();
        const clinic = getClinicInfo();

        if (channel === 'whatsapp') {
            const msg = `*${clinic.name} — ${guide.title}*\n` +
                `Hello ${pat.name || 'Patient'}, please follow these recovery steps:\n\n` +
                guide.points.map((p, i) => `${i + 1}. ${p}`).join('\n') +
                `\n\nFor urgent help, call: ${clinic.phone || 'our clinic desk'}`;
            const digits = (pat.mobile || '').replace(/[^0-9]/g, '');
            const waNum = digits.length === 10 ? '91' + digits : digits;
            window.open(waNum ? `https://wa.me/${waNum}?text=${encodeURIComponent(msg)}` : `https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank');
        } else {
            const win = window.open('', '_blank', 'width=720,height=650');
            if (!win) return;
            win.document.write(`<!DOCTYPE html><html><head><title>${esc(guide.title)}</title>
                <style>body{font-family:Arial,sans-serif;padding:30px;color:#0F172A;max-width:650px;margin:auto;}
                h1{color:#0D9488;font-size:20px;margin-bottom:4px;} .meta{color:#475569;font-size:13px;margin-bottom:20px;border-bottom:2px solid #E2E8F0;padding-bottom:10px;}
                li{margin-bottom:10px;line-height:1.5;font-size:14px;} .footer{margin-top:25px;font-size:12px;color:#64748B;border-top:1px solid #E2E8F0;padding-top:10px;}</style></head>
                <body><h1>${esc(clinic.name)}</h1>
                <div class="meta"><strong>${esc(guide.title)}</strong> &bull; Patient: ${esc(pat.name || 'Patient')} &bull; Doctor: ${esc(clinic.doctor)}</div>
                <ol>${guide.points.map(p => `<li>${esc(p)}</li>`).join('')}</ol>
                <div class="footer">Contact: ${esc(clinic.phone)} &bull; ${esc(clinic.address)}</div>
                <script>window.print();<\/script></body></html>`);
            win.document.close();
        }
    }

    // =========================================================================
    // 3. PERIODONTAL (PERIO) 6-POINT POCKET DEPTH & BLEEDING CHART
    // =========================================================================
    async function savePerioRecord() {
        const pat = getActivePatient();
        if (!pat || !pat.mobile) { alert('Please open a patient profile first.'); return; }
        const tooth = document.getElementById('perioToothInput')?.value?.trim();
        if (!tooth) { alert('Please enter Tooth # (e.g. 16, 36).'); return; }

        const depths = {
            mb: parseInt(document.getElementById('perioMB')?.value) || 0,
            b: parseInt(document.getElementById('perioB')?.value) || 0,
            db: parseInt(document.getElementById('perioDB')?.value) || 0,
            ml: parseInt(document.getElementById('perioML')?.value) || 0,
            l: parseInt(document.getElementById('perioL')?.value) || 0,
            dl: parseInt(document.getElementById('perioDL')?.value) || 0
        };
        const bop = document.getElementById('perioBOP')?.checked || false;
        const mobility = document.getElementById('perioMobilitySelect')?.value || 'Grade 0';
        const recession = parseInt(document.getElementById('perioRecessionInput')?.value) || 0;
        const notes = document.getElementById('perioNotesInput')?.value?.trim() || '';

        if (window.dbAPI && typeof window.dbAPI.savePerioRecord === 'function') {
            await window.dbAPI.savePerioRecord({
                patientMobile: pat.mobile,
                patientName: pat.name || 'Patient',
                tooth, depths, bop, mobility, recession, notes,
                date: new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
            });
        }
        if (document.getElementById('perioNotesInput')) document.getElementById('perioNotesInput').value = '';
        await loadPerioRecords(pat.mobile);
    }

    async function loadPerioRecords(mobile) {
        const tbody = document.getElementById('perioRecordsTableBody');
        if (!tbody || !mobile || !window.dbAPI || typeof window.dbAPI.getPerioRecords !== 'function') return;

        const list = await window.dbAPI.getPerioRecords(mobile);
        if (!list || list.length === 0) {
            tbody.innerHTML = '<tr><td colspan="9" style="padding:1.5rem; text-align:center; color:#94A3B8;">No periodontal pocket measurements logged yet.</td></tr>';
            return;
        }

        const badge = (val) => {
            const n = parseInt(val) || 0;
            const bg = n >= 6 ? '#FEE2E2' : (n >= 4 ? '#FEF3C7' : '#F1F5F9');
            const col = n >= 6 ? '#DC2626' : (n >= 4 ? '#B45309' : '#0F172A');
            return `<span style="background:${bg}; color:${col}; padding:2px 6px; border-radius:4px; font-weight:800;">${n}mm</span>`;
        };

        tbody.innerHTML = list.map(r => {
            const d = r.depths || {};
            return `<tr style="border-bottom:1px solid #F1F5F9;">
                <td style="padding:7px 8px; font-weight:800;">#${esc(r.tooth)}<div style="font-size:0.68rem; color:#64748B;">${esc(r.date || '')}</div></td>
                <td style="padding:7px 8px;">${badge(d.mb)}</td>
                <td style="padding:7px 8px;">${badge(d.b)}</td>
                <td style="padding:7px 8px;">${badge(d.db)}</td>
                <td style="padding:7px 8px;">${badge(d.ml)}</td>
                <td style="padding:7px 8px;">${badge(d.l)}</td>
                <td style="padding:7px 8px;">${badge(d.dl)}</td>
                <td style="padding:7px 8px;">${r.bop ? '<span style="color:#DC2626; font-weight:800;">🩸 BOP+</span>' : '<span style="color:#16A34A;">No</span>'}</td>
                <td style="padding:7px 8px; font-size:0.75rem;">${esc(r.mobility)}${r.recession ? ` • Rec ${r.recession}mm` : ''}</td>
            </tr>`;
        }).join('');
    }

    // =========================================================================
    // 4. ORTHODONTIC / CLEAR ALIGNER TRAY & PROGRESS TRACKER
    // =========================================================================
    async function saveOrthoAlignerRecord() {
        const pat = getActivePatient();
        if (!pat || !pat.mobile) { alert('Please open a patient profile first.'); return; }

        const caseType = document.getElementById('orthoCaseTypeSelect')?.value || 'Clear Aligners';
        const arch = document.getElementById('orthoArchSelect')?.value || 'Both Arches (U/L)';
        const currentTray = parseInt(document.getElementById('orthoCurrentTrayInput')?.value) || 1;
        const totalTrays = Math.max(1, parseInt(document.getElementById('orthoTotalTraysInput')?.value) || 20);
        const wearDays = parseInt(document.getElementById('orthoWearDaysInput')?.value) || 10;
        const switchDate = document.getElementById('orthoSwitchDateInput')?.value || '';
        const notes = document.getElementById('orthoNotesInput')?.value?.trim() || '';

        if (window.dbAPI && typeof window.dbAPI.saveOrthoAlignerRecord === 'function') {
            await window.dbAPI.saveOrthoAlignerRecord({
                patientMobile: pat.mobile,
                patientName: pat.name || 'Patient',
                caseType, arch, currentTray, totalTrays, wearDays, switchDate, notes,
                date: new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
            });
        }
        if (document.getElementById('orthoNotesInput')) document.getElementById('orthoNotesInput').value = '';
        await loadOrthoAlignerRecords(pat.mobile);
    }

    async function loadOrthoAlignerRecords(mobile) {
        const box = document.getElementById('orthoAlignerList');
        if (!box || !mobile || !window.dbAPI || typeof window.dbAPI.getOrthoAlignerRecords !== 'function') return;

        const list = await window.dbAPI.getOrthoAlignerRecords(mobile);
        if (!list || list.length === 0) {
            box.innerHTML = '<div style="text-align:center; padding:1.5rem; color:#94A3B8; font-size:0.84rem;">No orthodontic or clear aligner tracking logged yet.</div>';
            return;
        }

        box.innerHTML = list.map(o => {
            const pct = Math.min(100, Math.round(((o.currentTray || 1) / (o.totalTrays || 1)) * 100));
            return `<div style="background:#F8FAFC; border:1px solid #E2E8F0; border-radius:10px; padding:0.9rem; margin-bottom:0.75rem;">
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.5rem;">
                    <div>
                        <strong style="color:#0F172A; font-size:0.9rem;">${esc(o.caseType)}</strong>
                        <span style="background:#EEF2FF; color:#4338CA; padding:2px 7px; border-radius:5px; font-size:0.72rem; font-weight:800; margin-left:6px;">${esc(o.arch)}</span>
                    </div>
                    <span style="font-size:0.76rem; font-weight:800; color:var(--primary, #0D9488);">Stage/Tray ${o.currentTray} of ${o.totalTrays} (${pct}%)</span>
                </div>
                <div style="width:100%; height:8px; background:#E2E8F0; border-radius:99px; overflow:hidden; margin:0.55rem 0;">
                    <div style="width:${pct}%; height:100%; background:linear-gradient(90deg, var(--primary, #0D9488), #3B82F6);"></div>
                </div>
                <div style="font-size:0.76rem; color:#475569; display:flex; gap:1rem; flex-wrap:wrap;">
                    <span><strong>Wear Cycle:</strong> ${o.wearDays} days/tray</span>
                    ${o.switchDate ? `<span><strong>Next Switch:</strong> ${esc(o.switchDate)}</span>` : ''}
                    <span><strong>Updated:</strong> ${esc(o.date || '')}</span>
                </div>
                ${o.notes ? `<div style="margin-top:0.4rem; font-size:0.76rem; color:#334155;"><em>IPR / Attachments: ${esc(o.notes)}</em></div>` : ''}
            </div>`;
        }).join('');
    }

    // =========================================================================
    // 5. CONSOLIDATED INSURANCE / TAX CLAIM RECEIPT GENERATOR (READ-ONLY)
    // =========================================================================
    function generateConsolidatedTaxReceipt() {
        const pat = getActivePatient();
        const clinic = getClinicInfo();
        const totalBilled = document.getElementById('totalBilledProfile')?.innerText || ('₹' + (pat.billed || 0));
        const totalPaid = document.getElementById('totalPaidProfile')?.innerText || ('₹' + (pat.paid || 0));

        const historyRows = Array.isArray(pat.history) ? pat.history : [];
        const txRowsHtml = historyRows.length > 0
            ? historyRows.map((h, i) => `<tr>
                <td style="padding:8px; border-bottom:1px solid #E2E8F0;">${i + 1}</td>
                <td style="padding:8px; border-bottom:1px solid #E2E8F0;">${esc(h.date || h.preferredDate || '-')}</td>
                <td style="padding:8px; border-bottom:1px solid #E2E8F0;">${esc(h.service || h.reason || 'Dental Treatment')}</td>
                <td style="padding:8px; border-bottom:1px solid #E2E8F0;">${esc(h.status || 'Completed')}</td>
                <td style="padding:8px; border-bottom:1px solid #E2E8F0; text-align:right; font-weight:700;">₹${Number(h.fee || h.amount || 0).toLocaleString('en-IN')}</td>
            </tr>`).join('')
            : `<tr><td colspan="5" style="padding:14px; text-align:center; color:#64748B;">Consolidated summary statement for active patient account.</td></tr>`;

        const win = window.open('', '_blank', 'width=800,height=700');
        if (!win) { alert('Please allow popups to view and print the Tax/Insurance Receipt.'); return; }

        win.document.write(`<!DOCTYPE html><html><head><title>Consolidated Dental Treatment Receipt</title>
            <style>
                body { font-family: Arial, sans-serif; padding: 32px; color: #0F172A; max-width: 760px; margin: auto; }
                .header { display: flex; justify-content: space-between; border-bottom: 3px solid #0D9488; padding-bottom: 14px; margin-bottom: 20px; }
                .badge { background: #CCFBF1; color: #0F766E; padding: 4px 10px; border-radius: 6px; font-size: 12px; font-weight: 800; display: inline-block; }
                table { width: 100%; border-collapse: collapse; margin: 18px 0; font-size: 13px; }
                th { background: #F1F5F9; padding: 9px 8px; text-align: left; color: #475569; border-bottom: 2px solid #CBD5E1; }
                .totals { background: #F8FAFC; border: 1px solid #CBD5E1; border-radius: 8px; padding: 14px; display: flex; justify-content: space-between; margin-top: 16px; }
                @media print { button { display: none; } }
            </style></head>
            <body>
                <div class="header">
                    <div>
                        <h1 style="margin:0; color:#0D9488; font-size:22px;">${esc(clinic.name)}</h1>
                        <div style="font-size:13px; color:#475569; margin-top:4px;">Treating Doctor: ${esc(clinic.doctor)}</div>
                        <div style="font-size:12px; color:#64748B;">${esc(clinic.phone)} ${clinic.address ? '• ' + esc(clinic.address) : ''}</div>
                    </div>
                    <div style="text-align:right;">
                        <div class="badge">MEDICAL REIMBURSEMENT / TAX RECEIPT</div>
                        <div style="font-size:12px; color:#475569; margin-top:8px;">Date Issued: ${new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</div>
                        <div style="font-size:12px; color:#475569;">Ref #: REC-${String(Date.now()).slice(-6)}</div>
                    </div>
                </div>
                <div style="font-size:13px; margin-bottom:14px;">
                    <strong>Patient Name:</strong> ${esc(pat.name || 'Patient')} &nbsp;&bull;&nbsp;
                    <strong>Contact:</strong> ${esc(pat.mobile || '-')}
                </div>
                <table>
                    <thead><tr><th>#</th><th>Date</th><th>Procedure / Treatment Description</th><th>Status</th><th style="text-align:right;">Amount</th></tr></thead>
                    <tbody>${txRowsHtml}</tbody>
                </table>
                <div class="totals">
                    <div><span style="font-size:12px; color:#64748B;">TOTAL BILLED</span><div style="font-size:18px; font-weight:800;">${esc(totalBilled)}</div></div>
                    <div style="text-align:right;"><span style="font-size:12px; color:#64748B;">TOTAL RECEIVED / PAID</span><div style="font-size:18px; font-weight:900; color:#15803D;">${esc(totalPaid)}</div></div>
                </div>
                <p style="font-size:11px; color:#64748B; margin-top:24px;">This is an official consolidated dental treatment &amp; payment statement issued for medical insurance reimbursement and tax documentation.</p>
                <button onclick="window.print()" style="margin-top:12px; padding:10px 20px; background:#0D9488; color:white; border:none; border-radius:6px; font-weight:bold; cursor:pointer;">Print / Save PDF</button>
            </body></html>`);
        win.document.close();
    }

    window.ClinicalSuiteV2 = {
        checkRxSafety,
        sendPostOpGuide,
        savePerioRecord,
        loadPerioRecords,
        saveOrthoAlignerRecord,
        loadOrthoAlignerRecords,
        generateConsolidatedTaxReceipt
    };
})(window);
