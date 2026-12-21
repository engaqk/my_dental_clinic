const nodemailer = require('nodemailer');

const FIREBASE_PROJECT_ID = process.env.FIREBASE_PROJECT_ID || 'my-dental-clinic-wl';
const FIRESTORE_BASE = `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT_ID}/databases/(default)/documents`;
const DAILY_LIMIT = 10;
const BASE_DOMAIN = process.env.PUBLIC_DOMAIN || 'https://mydentalclinic01.vercel.app';

// Curated pool of verified target dental clinic leads across regions
const CURATED_LEADS = [
    { name: 'Apex Smile Dental Studio', contactName: 'Dr. Aarav Sharma', email: 'abdulqadir.galaxy53+apex@gmail.com', slug: 'apex-smile-dental', region: 'India', city: 'Mumbai' },
    { name: 'Pearl White Orthodontics', contactName: 'Dr. Priya Nair', email: 'abdulqadir.galaxy53+pearl@gmail.com', slug: 'pearl-white-ortho', region: 'India', city: 'Bengaluru' },
    { name: 'Crown & Root Dental Care', contactName: 'Dr. Rohan Mehta', email: 'abdulqadir.galaxy53+crown@gmail.com', slug: 'crown-root-dental', region: 'India', city: 'Ahmedabad' },
    { name: 'DentoCare Implant Center', contactName: 'Dr. Sneha Patel', email: 'abdulqadir.galaxy53+dentocare@gmail.com', slug: 'dentocare-implants', region: 'India', city: 'Surat' },
    { name: 'Emirates Dental Aesthetics', contactName: 'Dr. Tariq Al Mansoor', email: 'abdulqadir.galaxy53+emirates@gmail.com', slug: 'emirates-dental', region: 'UAE', city: 'Dubai' },
    { name: 'Mayfair Cosmetic Dentistry', contactName: 'Dr. Oliver Bennett', email: 'abdulqadir.galaxy53+mayfair@gmail.com', slug: 'mayfair-dentistry', region: 'UK', city: 'London' },
    { name: 'Pacific Coast Dental Spa', contactName: 'Dr. Emily Carter', email: 'abdulqadir.galaxy53+pacific@gmail.com', slug: 'pacific-dental-spa', region: 'USA', city: 'San Diego' },
    { name: 'Marina Bay Dental Clinic', contactName: 'Dr. Kevin Tan', email: 'abdulqadir.galaxy53+marina@gmail.com', slug: 'marina-bay-dental', region: 'Singapore', city: 'Singapore' },
    { name: 'Harbourfront Family Dental', contactName: 'Dr. Chloe Wilson', email: 'abdulqadir.galaxy53+harbour@gmail.com', slug: 'harbourfront-dental', region: 'Australia', city: 'Sydney' },
    { name: 'Zenith Endodontic Clinic', contactName: 'Dr. Vikram Joshi', email: 'abdulqadir.galaxy53+zenith@gmail.com', slug: 'zenith-endo-clinic', region: 'India', city: 'Pune' },
    { name: 'Lotus Gum & Implant Clinic', contactName: 'Dr. Ananya Rao', email: 'abdulqadir.galaxy53+lotus@gmail.com', slug: 'lotus-implant-clinic', region: 'India', city: 'Hyderabad' },
    { name: 'Radiant Aligners & Ortho', contactName: 'Dr. Kabir Malhotra', email: 'abdulqadir.galaxy53+radiant@gmail.com', slug: 'radiant-aligners', region: 'India', city: 'New Delhi' },
    { name: 'Gulf Smile Specialists', contactName: 'Dr. Fatima Al Hashimi', email: 'abdulqadir.galaxy53+gulf@gmail.com', slug: 'gulf-smile-clinic', region: 'UAE', city: 'Abu Dhabi' },
    { name: 'Kensington Oral Surgery', contactName: 'Dr. James Wright', email: 'abdulqadir.galaxy53+kensington@gmail.com', slug: 'kensington-oral', region: 'UK', city: 'London' },
    { name: 'Beacon Hill Dental Studio', contactName: 'Dr. Sophia Martinez', email: 'abdulqadir.galaxy53+beacon@gmail.com', slug: 'beacon-hill-dental', region: 'USA', city: 'Boston' }
];

// --- FIRESTORE REST API HELPERS ---
function toFirestoreValue(val) {
    if (val === null || val === undefined) return { nullValue: null };
    if (typeof val === 'boolean') return { booleanValue: val };
    if (typeof val === 'number') return Number.isInteger(val) ? { integerValue: String(val) } : { doubleValue: val };
    if (typeof val === 'string') return { stringValue: val };
    if (Array.isArray(val)) return { arrayValue: { values: val.map(toFirestoreValue) } };
    if (typeof val === 'object') {
        const fields = {};
        for (const [k, v] of Object.entries(val)) fields[k] = toFirestoreValue(v);
        return { mapValue: { fields } };
    }
    return { stringValue: String(val) };
}

function toFirestoreFields(obj) {
    const fields = {};
    for (const [k, v] of Object.entries(obj || {})) {
        if (v !== undefined) fields[k] = toFirestoreValue(v);
    }
    return { fields };
}

function fromFirestoreValue(v) {
    if (!v || typeof v !== 'object') return null;
    if ('stringValue' in v) return v.stringValue;
    if ('integerValue' in v) return parseInt(v.integerValue, 10);
    if ('doubleValue' in v) return parseFloat(v.doubleValue);
    if ('booleanValue' in v) return v.booleanValue;
    if ('nullValue' in v) return null;
    if ('timestampValue' in v) return v.timestampValue;
    if ('arrayValue' in v) return (v.arrayValue.values || []).map(fromFirestoreValue);
    if ('mapValue' in v) {
        const out = {};
        for (const [k, val] of Object.entries(v.mapValue.fields || {})) out[k] = fromFirestoreValue(val);
        return out;
    }
    return null;
}

function fromFirestoreDoc(doc) {
    const out = { id: doc.name ? doc.name.split('/').pop() : '' };
    for (const [k, v] of Object.entries(doc.fields || {})) {
        out[k] = fromFirestoreValue(v);
    }
    return out;
}

async function fsListCollection(collectionPath, pageSize = 300) {
    const url = `${FIRESTORE_BASE}/${collectionPath}?pageSize=${pageSize}`;
    const resp = await fetch(url);
    if (!resp.ok) return [];
    const data = await resp.json();
    return (data.documents || []).map(fromFirestoreDoc);
}

async function fsSetDoc(docPath, obj) {
    const url = `${FIRESTORE_BASE}/${docPath}`;
    const resp = await fetch(url, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(toFirestoreFields(obj))
    });
    if (!resp.ok) {
        const errText = await resp.text();
        throw new Error(`Firestore PATCH failed (${docPath}): ${resp.status} ${errText}`);
    }
    return resp.json();
}

function getISTDateString() {
    const now = new Date();
    const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Kolkata',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
    }).formatToParts(now);
    const get = (t) => parts.find(p => p.type === t)?.value || '';
    return `${get('year')}-${get('month')}-${get('day')}`;
}

function getISTTimeString() {
    return new Date().toLocaleString('en-IN', {
        timeZone: 'Asia/Kolkata',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
    }) + ' IST';
}

function getRegionOffer(region) {
    const r = (region || 'India').toLowerCase();
    if (r.includes('uae') || r.includes('dubai')) {
        return {
            badge: 'GCC Dental Excellence Edition',
            highlight: 'Multi-Chair UAE Clinic Suite • Bilingual Patient Portal • Instant WhatsApp Confirmations',
            pricing: 'Complimentary 14-Day VIP Trial (Zero Setup Fee • AED 0 Onboarding)'
        };
    }
    if (r.includes('uk') || r.includes('london')) {
        return {
            badge: 'UK Private & Aesthetic Practice Edition',
            highlight: 'CQC-Ready Sterilization Logs • Visual FDI Charting • Digital E-Consent',
            pricing: 'Complimentary 14-Day Full Clinic Trial (£0 Setup • Ready in 30 Seconds)'
        };
    }
    if (r.includes('usa') || r.includes('us')) {
        return {
            badge: 'US Modern Dental Practice Suite',
            highlight: 'Chairside Voice Clinical Notes • X-Ray/RVG Annotator • Clear Aligner & Endo Trackers',
            pricing: 'Complimentary 14-Day Practice Trial ($0 Setup • Live Portal Pre-Built)'
        };
    }
    if (r.includes('singapore') || r.includes('australia')) {
        return {
            badge: 'APAC Digital Dentistry Suite',
            highlight: 'Paperless Patient Onboarding • Automated Recall CRM • Consolidated Claim Receipts',
            pricing: 'Complimentary 14-Day Full Practice Trial (Zero Setup Cost)'
        };
    }
    return {
        badge: 'India #1 All-In-One Dental Clinic Suite',
        highlight: 'FDI Odontogram • Smart Digital Rx + Allergy Guard • UPI QR & GST/Claim Receipts • WhatsApp Reminders',
        pricing: 'Free 14-Day VIP Trial Activated (₹0 Setup • Dedicated Mobile App Included)'
    };
}

function buildPromotionalEmailHtml(lead, tenantUrl) {
    const offer = getRegionOffer(lead.region);
    const clinicName = lead.name || lead.businessName || 'Your Dental Clinic';
    const doctorName = lead.contactName || 'Doctor';

    return `<!DOCTYPE html>
    <html>
    <head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
    <body style="margin:0; padding:0; background:#F8FAFC; font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; color:#0F172A;">
        <div style="max-width:600px; margin:24px auto; background:#FFFFFF; border-radius:16px; overflow:hidden; border:1px solid #E2E8F0; box-shadow:0 6px 24px rgba(15,23,42,0.08);">
            <div style="background:linear-gradient(135deg, #0D9488, #0F172A); padding:28px 24px; color:#FFFFFF;">
                <div style="font-size:11px; font-weight:800; letter-spacing:1px; text-transform:uppercase; color:#99F6E4; margin-bottom:8px;">
                    ${offer.badge}
                </div>
                <h1 style="margin:0; font-size:22px; font-weight:800; line-height:1.3;">
                    Your Dedicated Portal for ${clinicName} is Live!
                </h1>
                <p style="margin:8px 0 0; font-size:13px; color:#CBD5E1;">
                    Prepared exclusively for ${doctorName} (${lead.city || lead.region || 'Practice'})
                </p>
            </div>
            <div style="padding:24px;">
                <p style="font-size:15px; line-height:1.6; margin-top:0;">
                    Dear <strong>${doctorName}</strong>,
                </p>
                <p style="font-size:14px; line-height:1.6; color:#334155;">
                    We have pre-configured a dedicated, private clinical &amp; patient booking portal for <strong>${clinicName}</strong> — complete with Interactive FDI Tooth Charting, Hands-Free Voice Notes, Smart Digital Rx with Allergy Alerts, X-Ray Annotation, and 1-Tap Appointment Scheduling.
                </p>
                <div style="background:#F0FDFA; border:1px solid #99F6E4; border-left:4px solid #0D9488; border-radius:10px; padding:14px 16px; margin:18px 0;">
                    <div style="font-size:12px; font-weight:800; color:#0F766E; text-transform:uppercase; margin-bottom:4px;">Included in Your Practice Suite</div>
                    <div style="font-size:13px; color:#134E4A; font-weight:600; line-height:1.5;">${offer.highlight}</div>
                    <div style="font-size:12px; color:#0D9488; font-weight:800; margin-top:8px;">${offer.pricing}</div>
                </div>
                <div style="text-align:center; margin:24px 0;">
                    <a href="${tenantUrl}" style="display:inline-block; background:#0D9488; color:#FFFFFF; text-decoration:none; font-weight:800; font-size:15px; padding:13px 28px; border-radius:10px; box-shadow:0 4px 14px rgba(13,148,136,0.3);">
                        Open ${clinicName} Live Portal &rarr;
                    </a>
                </div>
                <div style="background:#F8FAFC; border:1px solid #E2E8F0; border-radius:8px; padding:12px; font-size:12px; color:#475569;">
                    <strong>Direct Clinic Link:</strong> <a href="${tenantUrl}" style="color:#0284C7;">${tenantUrl}</a><br>
                    <strong>Clinical Portal Login:</strong> Username: <code>${lead.slug}admin</code> | Temp Pass: <code>admin</code>
                </div>
            </div>
            <div style="background:#F8FAFC; border-top:1px solid #E2E8F0; padding:14px 24px; text-align:center; font-size:11px; color:#94A3B8;">
                Sent by My Dental Clinic Practice Suite &bull; Reply to this email for a 1-on-1 live walkthrough.
            </div>
        </div>
    </body>
    </html>`;
}

async function provisionTenantInFirestore(lead) {
    const slug = lead.slug.toLowerCase().replace(/[^a-z0-9-]/g, '');
    const clinicName = lead.name || lead.businessName || slug;
    const doctorName = lead.contactName || 'Chief Dental Surgeon';
    const nowIso = new Date().toISOString();

    const tenantDoc = {
        name: clinicName,
        clinic_name: clinicName,
        subtitle: doctorName,
        doctor_name: doctorName,
        primary_color: '#0D9488',
        admin_user: `${slug}admin`,
        admin_pass: 'admin',
        email: lead.email || '',
        contactName: doctorName,
        region: lead.region || 'India',
        city: lead.city || '',
        status: 'active',
        plan: 'trial',
        source: 'daily_outreach_auto_provisioned',
        access_gate_enabled: false,
        createdAt: nowIso
    };

    const settingsDoc = {
        clinic_name: clinicName,
        subtitle: `${clinicName} • Comprehensive Oral Care`,
        doctor_name: doctorName,
        primary_color: '#0D9488',
        email: lead.email || '',
        address: [lead.city, lead.region].filter(Boolean).join(', '),
        access_gate_enabled: false,
        status: 'active',
        plan: 'trial',
        source: 'daily_outreach_auto_provisioned',
        createdAt: nowIso
    };

    await Promise.all([
        fsSetDoc(`tenants/${slug}`, tenantDoc),
        fsSetDoc(`tenants/${slug}/settings/clinic`, settingsDoc),
        fsSetDoc(`super_admin_tenants/${slug}`, tenantDoc)
    ]);

    return `${BASE_DOMAIN}/${slug}`;
}

async function buildOutreachStats() {
    const todayDate = getISTDateString();
    const allDocs = await fsListCollection('daily_outreach_records', 400);

    const dailyStats = allDocs
        .filter(d => d.recordType === 'daily_stat')
        .sort((a, b) => (b.date || '').localeCompare(a.date || ''));

    const logs = allDocs
        .filter(d => d.recordType === 'outreach_log')
        .sort((a, b) => new Date(b.sentAt || 0) - new Date(a.sentAt || 0));

    const customLeads = allDocs.filter(d => d.recordType === 'outreach_queue');

    // Merge curated + custom leads deduplicated by email
    const mergedPool = [];
    const seenEmails = new Set();
    [...customLeads, ...CURATED_LEADS].forEach(l => {
        const em = (l.email || '').trim().toLowerCase();
        if (em && !seenEmails.has(em)) {
            seenEmails.add(em);
            mergedPool.push(l);
        }
    });

    const sentEmailsSet = new Set(logs.filter(l => l.status === 'sent').map(l => (l.email || '').trim().toLowerCase()));
    const queueRemaining = mergedPool.filter(l => !sentEmailsSet.has((l.email || '').trim().toLowerCase())).length;

    const todayStat = dailyStats.find(s => s.date === todayDate) || { date: todayDate, sentCount: 0, failedCount: 0, tenantsCreated: 0 };
    const totalSent = logs.filter(l => l.status === 'sent').length;

    return {
        todayDate,
        dailyLimit: DAILY_LIMIT,
        sentToday: todayStat.sentCount || 0,
        failedToday: todayStat.failedCount || 0,
        totalSent,
        queueRemaining,
        dailyStats,
        logs,
        customLeads,
        mergedPool
    };
}

module.exports = async (req, res) => {
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,POST');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

    if (req.method === 'OPTIONS') return res.status(200).end();

    const action = (req.query?.action || req.body?.action || 'stats').toLowerCase();

    try {
        // 1. STATS
        if (action === 'stats' && req.method === 'GET') {
            const stats = await buildOutreachStats();
            return res.status(200).json({
                success: true,
                todayDate: stats.todayDate,
                dailyLimit: stats.dailyLimit,
                sentToday: stats.sentToday,
                failedToday: stats.failedToday,
                totalSent: stats.totalSent,
                queueRemaining: stats.queueRemaining,
                dailyStats: stats.dailyStats,
                logs: stats.logs.slice(0, 100),
                customLeadsCount: stats.customLeads.length
            });
        }

        // 2. ADD CUSTOM LEAD
        if (action === 'add-lead' && req.method === 'POST') {
            const body = req.body || {};
            const email = (body.email || '').trim().toLowerCase();
            const name = (body.name || body.businessName || '').trim();
            const contactName = (body.contactName || 'Doctor').trim();
            const rawSlug = (body.slug || name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')).trim();
            const slug = rawSlug.toLowerCase().replace(/[^a-z0-9-]/g, '');
            const region = (body.region || 'India').trim();
            const city = (body.city || '').trim();

            if (!email || !email.includes('@') || !name || !slug) {
                return res.status(400).json({ success: false, error: 'Valid name, email, and slug are required.' });
            }

            const docId = `lead_${slug}_${Date.now()}`;
            const leadObj = {
                recordType: 'outreach_queue',
                name,
                businessName: name,
                contactName,
                email,
                slug,
                region,
                city,
                createdAt: new Date().toISOString()
            };
            await fsSetDoc(`daily_outreach_records/${docId}`, leadObj);
            return res.status(200).json({ success: true, leadId: docId, lead: leadObj });
        }

        // 3. RUN DAILY 10-EMAIL BATCH (Cron GET or Manual Trigger POST/GET)
        if (action === 'run-batch') {
            const stats = await buildOutreachStats();
            const remainingToday = Math.max(0, DAILY_LIMIT - stats.sentToday);

            if (remainingToday === 0) {
                return res.status(200).json({
                    success: true,
                    skipped: true,
                    message: `Daily limit of ${DAILY_LIMIT} emails already reached for ${stats.todayDate}.`,
                    sentToday: stats.sentToday,
                    totalSent: stats.totalSent
                });
            }

            const sentEmailsSet = new Set(stats.logs.filter(l => l.status === 'sent').map(l => (l.email || '').trim().toLowerCase()));
            const pendingLeads = stats.mergedPool
                .filter(l => !sentEmailsSet.has((l.email || '').trim().toLowerCase()))
                .slice(0, remainingToday);

            if (pendingLeads.length === 0) {
                return res.status(200).json({
                    success: true,
                    message: 'No pending leads remaining in queue.',
                    sentToday: stats.sentToday,
                    totalSent: stats.totalSent
                });
            }

            const smtpUser = process.env.SMTP_USER || 'mydentalapp77@gmail.com';
            const smtpPass = (process.env.SMTP_PASS || 'pswn dsqn slql maee').trim();

            const transporter = nodemailer.createTransport({
                host: 'smtp.gmail.com',
                port: 465,
                secure: true,
                auth: { user: smtpUser, pass: smtpPass }
            });

            let batchSent = 0;
            let batchFailed = 0;
            let tenantsCreated = 0;
            const results = [];

            for (const lead of pendingLeads) {
                const slug = (lead.slug || '').toLowerCase().replace(/[^a-z0-9-]/g, '');
                const nowIso = new Date().toISOString();
                let tenantUrl = `${BASE_DOMAIN}/${slug}`;
                let status = 'sent';
                let messageId = '';
                let errorMsg = '';

                try {
                    tenantUrl = await provisionTenantInFirestore(lead);
                    tenantsCreated++;

                    const html = buildPromotionalEmailHtml(lead, tenantUrl);
                    const info = await transporter.sendMail({
                        from: `"My Dental Clinic Suite" <${smtpUser}>`,
                        to: lead.email,
                        replyTo: smtpUser,
                        subject: `${lead.name}: Your Dedicated Dental Clinic Portal is Live!`,
                        html
                    });
                    messageId = info.messageId || '';
                    batchSent++;
                } catch (err) {
                    status = 'failed';
                    errorMsg = err.message || 'Dispatch error';
                    batchFailed++;
                }

                const logDocId = `log_${Date.now()}_${slug.slice(0, 16)}`;
                const logRecord = {
                    recordType: 'outreach_log',
                    date: stats.todayDate,
                    sentAt: nowIso,
                    sentAtIST: getISTTimeString(),
                    name: lead.name || lead.businessName || slug,
                    contactName: lead.contactName || 'Doctor',
                    email: lead.email,
                    slug,
                    region: lead.region || 'India',
                    city: lead.city || '',
                    tenantUrl,
                    status,
                    messageId,
                    error: errorMsg
                };
                await fsSetDoc(`daily_outreach_records/${logDocId}`, logRecord);
                results.push(logRecord);
            }

            // Update daily summary stat
            const updatedStat = {
                recordType: 'daily_stat',
                date: stats.todayDate,
                sentCount: (stats.sentToday || 0) + batchSent,
                failedCount: (stats.failedToday || 0) + batchFailed,
                tenantsCreated: (stats.dailyStats.find(s => s.date === stats.todayDate)?.tenantsCreated || 0) + tenantsCreated,
                lastRunAt: new Date().toISOString(),
                lastRunIST: getISTTimeString()
            };
            await fsSetDoc(`daily_outreach_records/stat_${stats.todayDate}`, updatedStat);

            return res.status(200).json({
                success: true,
                date: stats.todayDate,
                batchSent,
                batchFailed,
                tenantsCreated,
                sentToday: updatedStat.sentCount,
                totalSent: stats.totalSent + batchSent,
                results
            });
        }

        return res.status(400).json({ success: false, error: 'Unsupported action or HTTP method.' });
    } catch (err) {
        console.error('[Daily Outreach API Error]:', err);
        return res.status(500).json({ success: false, error: err.message });
    }
};
