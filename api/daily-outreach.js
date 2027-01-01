const nodemailer = require('nodemailer');

const FIREBASE_PROJECT_ID = process.env.FIREBASE_PROJECT_ID || 'my-dental-clinic-wl';
const FIRESTORE_BASE = `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT_ID}/databases/(default)/documents`;
const DAILY_LIMIT = 10;
const COOLDOWN_DAYS = 30;
const COOLDOWN_MS = COOLDOWN_DAYS * 24 * 60 * 60 * 1000;
const BASE_DOMAIN = process.env.PUBLIC_DOMAIN || 'https://mydentalclinic01.vercel.app';

// Curated pool of real, publicly listed dental clinic prospects across regions
const CURATED_LEADS = [
    { name: 'Procare Dental Clinic', contactName: 'Dr. Pratik Chheda', email: 'pratik.s.chheda@gmail.com', slug: 'procare-dental-mumbai', region: 'India', city: 'Mumbai' },
    { name: 'Dr. Mistry Orthodontic & Dental Care', contactName: 'Dr. Mistry', email: 'dr.mistry.clinic@gmail.com', slug: 'dr-mistry-dental', region: 'India', city: 'Mumbai' },
    { name: 'The Dental HQ', contactName: 'Dental HQ Team', email: 'thedentalhq@gmail.com', slug: 'the-dental-hq', region: 'India', city: 'Mumbai' },
    { name: 'Turner Dentists Specialities', contactName: 'Turner Dental Team', email: 'turnerdents@gmail.com', slug: 'turner-dentists', region: 'India', city: 'Mumbai' },
    { name: 'YKS Smile Studio', contactName: 'Dr. KK Memorial Team', email: 'kkmdcbandra@gmail.com', slug: 'yks-smile-studio', region: 'India', city: 'Mumbai' },
    { name: 'Dental Fit Studio', contactName: 'Dental Fit Team', email: 'dentalfitstudio@gmail.com', slug: 'dental-fit-studio', region: 'India', city: 'Mumbai' },
    { name: 'Prakash Dental Care', contactName: 'Dr. Prakash', email: 'prakashdentalcare@gmail.com', slug: 'prakash-dental-care', region: 'India', city: 'Bengaluru' },
    { name: 'Geetha Dental Clinic', contactName: 'Dr. Dharmi', email: 'drdharmi@gmail.com', slug: 'geetha-dental-clinic', region: 'India', city: 'Bengaluru' },
    { name: 'KB Dental & Implant Center', contactName: 'KB Implant Team', email: 'kbdentalandimplantcenter@gmail.com', slug: 'kb-dental-implants', region: 'India', city: 'Bengaluru' },
    { name: 'Amaya Dental Clinic', contactName: 'Amaya Dental Team', email: 'amayadental.ind@gmail.com', slug: 'amaya-dental-clinic', region: 'India', city: 'Bengaluru' },
    { name: 'Teeth Care Centre Dental Hospital', contactName: 'Teeth Care Team', email: 'adcsatellite@gmail.com', slug: 'teeth-care-centre', region: 'India', city: 'Ahmedabad' },
    { name: 'DentiCare Dental Centre', contactName: 'DentiCare Team', email: 'denticaresurat@gmail.com', slug: 'denticare-surat', region: 'India', city: 'Surat' },
    { name: 'Hellenic Dental Clinic', contactName: 'Hellenic Dental Team', email: 'hellenicdental@gmail.com', slug: 'hellenic-dental-dubai', region: 'UAE', city: 'Dubai' },
    { name: 'Enfield Dental Clinic', contactName: 'Enfield Dental Team', email: 'info@dentalclinicdubai.ae', slug: 'enfield-dental-dubai', region: 'UAE', city: 'Dubai' },
    { name: 'NOA Dental Clinic', contactName: 'NOA Dental Team', email: 'info@noadentalclinic.com', slug: 'noa-dental-dubai', region: 'UAE', city: 'Dubai' },
    { name: 'Iris Dental Clinic LLC', contactName: 'Iris Dental Team', email: 'irisdentaldubai@gmail.com', slug: 'iris-dental-dubai', region: 'UAE', city: 'Dubai' },
    { name: 'Dentistree Dental Clinic', contactName: 'Dentistree Team', email: 'info@dentistree.ae', slug: 'dentistree-dubai', region: 'UAE', city: 'Dubai' },
    { name: 'Chelsea Dental Studio', contactName: 'Chelsea Dental Team', email: 'info@chelseadentalstudio.co.uk', slug: 'chelsea-dental-london', region: 'UK', city: 'London' },
    { name: 'SDA Dental Studio', contactName: 'SDA Dental Team', email: 'info@sdadentalstudio.co.uk', slug: 'sda-dental-london', region: 'UK', city: 'London' },
    { name: 'Smile Central Clinic', contactName: 'Smile Central Team', email: 'info@smilecentral.sg', slug: 'smile-central-sg', region: 'Singapore', city: 'Singapore' },
    { name: 'Royce Dental Group', contactName: 'Royce Dental Team', email: 'enquiry@roycedental.com.sg', slug: 'royce-dental-sg', region: 'Singapore', city: 'Singapore' },
    { name: 'Greenlife Dental Clinic', contactName: 'Greenlife Dental Team', email: 'yewtee@greenlifedental.com.sg', slug: 'greenlife-dental-sg', region: 'Singapore', city: 'Singapore' },
    { name: 'Clear Dental Sydney', contactName: 'Clear Dental Team', email: 'info@cleardental.com.au', slug: 'clear-dental-sydney', region: 'Australia', city: 'Sydney' },
    { name: 'Pitt Street Dental Centre', contactName: 'Pitt St Dental Team', email: 'info@pittstdentalcentre.com.au', slug: 'pitt-st-dental', region: 'Australia', city: 'Sydney' },
    { name: 'Sydney CBD Dentistry', contactName: 'Sydney CBD Team', email: 'info@sydneycbddentistry.com.au', slug: 'sydney-cbd-dentistry', region: 'Australia', city: 'Sydney' },
    { name: 'Melbourne Dentistry', contactName: 'Melbourne Dental Team', email: 'info@melbournedentistry.com', slug: 'melbourne-dentistry', region: 'Australia', city: 'Melbourne' },
    { name: 'Dentist Melbourne Clinic', contactName: 'Melbourne Clinic Team', email: 'dentistmelbourneclinic@gmail.com', slug: 'dentist-melbourne', region: 'Australia', city: 'Melbourne' },
    { name: 'South Austin Dental', contactName: 'South Austin Team', email: 'info@southaustindental.com', slug: 'south-austin-dental', region: 'USA', city: 'Austin' },
    { name: 'Austin City Dental', contactName: 'Austin City Team', email: 'info@austincitydental.com', slug: 'austin-city-dental', region: 'USA', city: 'Austin' },
    { name: 'Austin General Dentistry', contactName: 'Austin Dental Team', email: 'austingeneraldentistry@gmail.com', slug: 'austin-general-dental', region: 'USA', city: 'Austin' },
    { name: 'Big Smile Dental', contactName: 'Big Smile Team', email: 'info@bigsmiledental.com', slug: 'big-smile-chicago', region: 'USA', city: 'Chicago' },
    { name: 'Lee Dental Clinic', contactName: 'Dr. Lee', email: 'leedentalclinic@gmail.com', slug: 'lee-dental-chicago', region: 'USA', city: 'Chicago' },
    { name: 'Teeth and Gum Dental Clinic', contactName: 'Dr. Bhabatosh', email: 'bhabatosh000111@gmail.com', slug: 'teeth-and-gum-kolkata', region: 'India', city: 'Kolkata' },
    { name: 'Dental World India', contactName: 'Dental World Team', email: 'dentalworldindia@gmail.com', slug: 'dental-world-kolkata', region: 'India', city: 'Kolkata' },
    { name: 'Dr. Gupta Dental Specialities', contactName: 'Dr. Gupta', email: 'info@drguptadentalcare.com', slug: 'dr-gupta-chennai', region: 'India', city: 'Chennai' },
    { name: 'Cranio Facial Clinic', contactName: 'Dr. S. Murukesan', email: 'smurukesan@dentalclinic.in', slug: 'cranio-facial-chennai', region: 'India', city: 'Chennai' },
    { name: 'American Medical & Dental Center', contactName: 'AMDC Dental Team', email: 'info@americanmdcenter.com', slug: 'amdc-dubai', region: 'UAE', city: 'Dubai' },
    { name: 'Dental Care Clinic Dubai', contactName: 'Dental Care Team', email: 'info@dentalcareclinic.ae', slug: 'dental-care-dubai', region: 'UAE', city: 'Dubai' },
    { name: 'Dental Club Clinic LLC', contactName: 'Dental Club Team', email: 'info@dentalclubclinic.com', slug: 'dental-club-dubai', region: 'UAE', city: 'Dubai' }
];

// Curated pool of real, publicly listed Female Dentists near Dahod & across Gujarat, India (separate 10/day track)
const GUJARAT_FEMALE_DENTIST_LEADS = [
    { name: "Dr. Nikita Bhatt's Shiv Dental Clinic", contactName: 'Dr. Nikita Bhatt', email: 'dr.nikita.bhatt@gmail.com', slug: 'dr-nikita-bhatt-vadodara', region: 'India', city: 'Vadodara, Gujarat' },
    { name: "Dr. Priya's Dental Solutions", contactName: 'Dr. Priya Langalia', email: 'drpriyalangalia@gmail.com', slug: 'dr-priya-langalia-vadodara', region: 'India', city: 'Vadodara, Gujarat' },
    { name: "Dr. Pooja's Dental Care", contactName: 'Dr. Pooja', email: 'drpooja.periodontist@gmail.com', slug: 'dr-pooja-dental-vadodara', region: 'India', city: 'Vadodara, Gujarat' },
    { name: "Dr. Divya's Dental Care & Implant Centre", contactName: 'Dr. Divya Gupta', email: 'divya.gpt1@gmail.com', slug: 'dr-divya-gupta-vadodara', region: 'India', city: 'Vadodara, Gujarat' },
    { name: 'Aadhya Dental Clinic', contactName: 'Dr. Ami Patel', email: 'dr.amipatel1712@gmail.com', slug: 'dr-ami-patel-vadodara', region: 'India', city: 'Vadodara, Gujarat' },
    { name: 'Surya Deep Dental Clinic', contactName: 'Dr. Padmaja Arora & Dr. Neelam Joshi', email: 'suryadeepclinic@gmail.com', slug: 'suryadeep-dental-vadodara', region: 'India', city: 'Vadodara, Gujarat' },
    { name: "Dr. Nidhi's Family Dental Care", contactName: 'Dr. Nidhi Kantharia Gupta', email: 'drnidhifamilydentalcare@gmail.com', slug: 'dr-nidhi-gupta-ahmedabad', region: 'India', city: 'Ahmedabad, Gujarat' },
    { name: 'Vyom Dental Care', contactName: 'Dr. Kalyani M. Trivedi', email: 'kalyanimtrivedi@gmail.com', slug: 'dr-kalyani-trivedi-ahmedabad', region: 'India', city: 'Ahmedabad, Gujarat' },
    { name: 'Sweet Tooth Dental Clinic', contactName: 'Dr. Charmi Patanvadiya', email: 'charmipatanvadiya@gmail.com', slug: 'dr-charmi-patanvadiya-ahm', region: 'India', city: 'Ahmedabad, Gujarat' },
    { name: 'New Smile Multi-Speciality Dental Clinic', contactName: 'Dr. Priyanka Patel', email: 'newsmileclinicinfo@gmail.com', slug: 'dr-priyanka-patel-ahmedabad', region: 'India', city: 'Ahmedabad, Gujarat' },
    { name: 'Tattvam Orthodontic & Dental Clinic', contactName: 'Dr. Nidhi Variya', email: 'tattvamorthodonticdentalclinic@gmail.com', slug: 'dr-nidhi-variya-gandhinagar', region: 'India', city: 'Gandhinagar, Gujarat' },
    { name: 'Dr. Kruti Panchal Dental Care', contactName: 'Dr. Kruti Panchal', email: 'drkrutipanchal@gmail.com', slug: 'dr-kruti-panchal-surat', region: 'India', city: 'Surat, Gujarat' },
    { name: 'OM Multispeciality Dental Clinic', contactName: 'Dr. Kruti Shah', email: 'krutiashah@rediffmail.com', slug: 'dr-kruti-shah-ahmedabad', region: 'India', city: 'Ahmedabad, Gujarat' },
    { name: 'Dr. Umadevi Gohil Dental Care', contactName: 'Dr. Umadevi Gohil', email: 'umabhakti@gmail.com', slug: 'dr-umadevi-gohil-viramgam', region: 'India', city: 'Viramgam, Gujarat' },
    { name: 'Shree Dental Clinic Palanpur', contactName: 'Dr. Foram Trivedi', email: 'dr.forambtrivedi1993@gmail.com', slug: 'dr-foram-trivedi-palanpur', region: 'India', city: 'Palanpur, Gujarat' },
    { name: 'Ivories Dental Clinic', contactName: 'Dr. Kinjal Shah', email: 'ivoriesdentalclinic@gmail.com', slug: 'dr-kinjal-shah-ahmedabad', region: 'India', city: 'Ahmedabad, Gujarat' },
    { name: 'Patel Dental Hospital Rajkot', contactName: 'Dr. Kinjal Patel', email: 'pateldentalhospital1@gmail.com', slug: 'dr-kinjal-patel-rajkot', region: 'India', city: 'Rajkot, Gujarat' },
    { name: 'Dr. Mansi Kotak Dental Care', contactName: 'Dr. Mansi Kotak', email: 'mansikatira25@gmail.com', slug: 'dr-mansi-kotak-bhuj', region: 'India', city: 'Bhuj, Gujarat' },
    { name: 'Dr. Mansi Longhani Dental Care', contactName: 'Dr. Mansi Longhani', email: 'mansilonghani698@gmail.com', slug: 'dr-mansi-longhani-gandhinagar', region: 'India', city: 'Gandhinagar, Gujarat' },
    { name: 'Ivory Glow Dental & Aesthetic Clinic', contactName: 'Dr. Anjali Raval', email: 'ivoryglowclinic@gmail.com', slug: 'dr-anjali-raval-ahmedabad', region: 'India', city: 'Ahmedabad, Gujarat' },
    { name: "Dr. Meera's Super Speciality Dental Clinic", contactName: 'Dr. Meera Gohil Padhiyar', email: 'meeragohil5040@gmail.com', slug: 'dr-meera-padhiyar-jamnagar', region: 'India', city: 'Jamnagar, Gujarat' },
    { name: 'Tooth Treasure Dental Clinic', contactName: 'Dr. Nikita Lahoti Rathi', email: 'drnikitastoothtreasure@gmail.com', slug: 'dr-nikita-rathi-surat', region: 'India', city: 'Surat, Gujarat' },
    { name: 'Karma Dental Care Kheda', contactName: 'Dr. Payal Shyamkumar Mistry', email: 'payal.doc2007@gmail.com', slug: 'dr-payal-mistry-kheda', region: 'India', city: 'Kheda, Gujarat' },
    { name: 'Ruchi Dental Care Surat', contactName: 'Dr. Ruchi Mehta', email: 'ruchidentalcare@gmail.com', slug: 'dr-ruchi-mehta-surat', region: 'India', city: 'Surat, Gujarat' },
    { name: 'Dr. Shweta Kumarswami Dental Clinic', contactName: 'Dr. Shweta Kumarswami', email: 'drshwetaks@gmail.com', slug: 'dr-shweta-kumarswami-ahm', region: 'India', city: 'Ahmedabad, Gujarat' },
    { name: "Dr. Sweta's Precision Dental Clinic", contactName: 'Dr. Sweta J.', email: 'drswetaj.precisiondental@gmail.com', slug: 'dr-sweta-precision-ahm', region: 'India', city: 'Ahmedabad, Gujarat' },
    { name: 'Ami Dental Clinic & Implant Center', contactName: 'Dr. Divya Patel', email: '21amidental@gmail.com', slug: 'dr-divya-patel-ahmedabad', region: 'India', city: 'Ahmedabad, Gujarat' },
    { name: 'Dr. Kavita Verma Dental Practice', contactName: 'Dr. Kavita Verma', email: 'kavitaverma@gmail.com', slug: 'dr-kavita-verma-visnagar', region: 'India', city: 'Visnagar, Gujarat' },
    { name: 'Dr. Maitry M. Shah Dental Clinic', contactName: 'Dr. Maitri M. Shah', email: 'drmaitrymshah@gmail.com', slug: 'dr-maitri-shah-ahmedabad', region: 'India', city: 'Ahmedabad, Gujarat' },
    { name: 'Smile N Shine Dental Care', contactName: 'Dr. Ami Patel', email: 'dramipatel88@gmail.com', slug: 'dr-ami-patel-ahmedabad', region: 'India', city: 'Ahmedabad, Gujarat' },
    { name: 'Lifedent Dental Hospital', contactName: 'Dr. Hemali Bhalani', email: 'lifedentdentalhospital@gmail.com', slug: 'dr-hemali-bhalani-rajkot', region: 'India', city: 'Rajkot, Gujarat' }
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
    const allDocs = [];
    let pageToken = '';
    do {
        const tokenParam = pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : '';
        const url = `${FIRESTORE_BASE}/${collectionPath}?pageSize=${pageSize}${tokenParam}`;
        const resp = await fetch(url);
        if (!resp.ok) break;
        const data = await resp.json();
        const docs = (data.documents || []).map(fromFirestoreDoc);
        allDocs.push(...docs);
        pageToken = data.nextPageToken || '';
    } while (pageToken);
    return allDocs;
}

async function fsGetDoc(docPath) {
    const url = `${FIRESTORE_BASE}/${docPath}`;
    const resp = await fetch(url);
    if (!resp.ok) return null;
    const doc = await resp.json();
    return doc && doc.fields ? fromFirestoreDoc(doc) : null;
}

function getSentIndexDocId(email) {
    return 'sent_idx_' + (email || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '_').slice(0, 80);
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

async function fsDeleteDoc(docPath) {
    const url = `${FIRESTORE_BASE}/${docPath}`;
    await fetch(url, { method: 'DELETE' }).catch(() => {});
}

async function deprovisionTenantInFirestore(slug) {
    const cleanSlug = (slug || '').toLowerCase().replace(/[^a-z0-9-]/g, '');
    if (!cleanSlug) return;
    await Promise.all([
        fsDeleteDoc(`tenants/${cleanSlug}`),
        fsDeleteDoc(`tenants/${cleanSlug}/settings/clinic`),
        fsDeleteDoc(`tenants/${cleanSlug}/settings/trial`),
        fsDeleteDoc(`super_admin_tenants/${cleanSlug}`),
        fsDeleteDoc(`tenant_trials/${cleanSlug}`)
    ]);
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

// Automated web lead discovery (DuckDuckGo HTML public search) to replenish prospect queue automatically
const dns = require('dns').promises;

async function verifyEmailDomainMx(email) {
    const domain = (email.split('@')[1] || '').toLowerCase().trim();
    if (!domain || !domain.includes('.')) return false;
    if (['gmail.com', 'yahoo.com', 'outlook.com', 'hotmail.com', 'icloud.com'].includes(domain)) return true;
    try {
        const mx = await Promise.race([
            dns.resolveMx(domain),
            new Promise((_, reject) => setTimeout(() => reject(new Error('MX timeout')), 2500))
        ]);
        return Array.isArray(mx) && mx.length > 0;
    } catch (e) {
        return false;
    }
}

async function discoverFromOverpass(existingEmailsSet) {
    // Rotating daily pool of city/region Overpass queries (<2.5s each) so fresh clinics are found every single day
    const cityClusters = [
        { ql: '[out:json][timeout:6];(node["amenity"="dentist"]["email"](18.8,72.7,19.3,73.1);node["amenity"="dentist"]["contact:email"](18.8,72.7,19.3,73.1);node["amenity"="dentist"]["email"](18.4,73.7,18.7,74.0););out body 50;', region: 'India', defaultCity: 'Mumbai / Pune' },
        { ql: '[out:json][timeout:6];(node["amenity"="dentist"]["email"](12.8,77.4,13.2,77.8);node["amenity"="dentist"]["contact:email"](12.8,77.4,13.2,77.8);node["amenity"="dentist"]["email"](17.2,78.3,17.6,78.6););out body 50;', region: 'India', defaultCity: 'Bengaluru / Hyderabad' },
        { ql: '[out:json][timeout:6];(node["amenity"="dentist"]["email"](28.4,76.9,28.9,77.4);node["amenity"="dentist"]["contact:email"](28.4,76.9,28.9,77.4);node["amenity"="dentist"]["email"](22.9,72.4,23.2,72.7););out body 50;', region: 'India', defaultCity: 'Delhi NCR / Ahmedabad' },
        { ql: '[out:json][timeout:6];(node["amenity"="dentist"]["email"](12.9,80.1,13.2,80.35);node["amenity"="dentist"]["contact:email"](12.9,80.1,13.2,80.35);node["amenity"="dentist"]["email"](9.8,76.2,10.1,76.4););out body 50;', region: 'India', defaultCity: 'Chennai / Kochi' },
        { ql: '[out:json][timeout:6];(node["amenity"="dentist"]["email"](24.9,54.9,25.4,55.5);node["amenity"="dentist"]["contact:email"](24.9,54.9,25.4,55.5);node["amenity"="dentist"]["email"](24.3,54.2,24.6,54.6););out body 50;', region: 'UAE', defaultCity: 'Dubai / Abu Dhabi' },
        { ql: '[out:json][timeout:6];(node["amenity"="dentist"]["email"](51.3,-0.5,51.7,0.3);node["amenity"="dentist"]["contact:email"](51.3,-0.5,51.7,0.3););out body 50;', region: 'UK', defaultCity: 'London' },
        { ql: '[out:json][timeout:6];(node["amenity"="dentist"]["email"](53.3,-2.5,53.6,-1.4);node["amenity"="dentist"]["contact:email"](53.3,-2.5,53.6,-1.4);node["amenity"="dentist"]["email"](52.3,-2.0,52.6,-1.7););out body 50;', region: 'UK', defaultCity: 'Manchester / Birmingham' },
        { ql: '[out:json][timeout:6];(node["amenity"="dentist"]["email"](43.5,-79.7,43.9,-79.1);node["amenity"="dentist"]["contact:email"](43.5,-79.7,43.9,-79.1);node["amenity"="dentist"]["email"](49.1,-123.3,49.4,-122.7););out body 50;', region: 'USA', defaultCity: 'Toronto / Vancouver' },
        { ql: '[out:json][timeout:6];(node["amenity"="dentist"]["email"](40.5,-74.3,40.9,-73.7);node["amenity"="dentist"]["contact:email"](40.5,-74.3,40.9,-73.7);node["amenity"="dentist"]["email"](41.7,-87.9,42.0,-87.5););out body 50;', region: 'USA', defaultCity: 'New York / Chicago' },
        { ql: '[out:json][timeout:6];(node["amenity"="dentist"]["email"](33.7,-118.6,34.3,-118.0);node["amenity"="dentist"]["contact:email"](33.7,-118.6,34.3,-118.0);node["amenity"="dentist"]["email"](30.1,-97.9,30.5,-97.5););out body 50;', region: 'USA', defaultCity: 'Los Angeles / Austin' },
        { ql: '[out:json][timeout:6];(node["amenity"="dentist"]["email"](1.15,103.6,1.48,104.05);node["amenity"="dentist"]["contact:email"](1.15,103.6,1.48,104.05););out body 50;', region: 'Singapore', defaultCity: 'Singapore' },
        { ql: '[out:json][timeout:6];(node["amenity"="dentist"]["email"](-34.1,150.8,-33.6,151.4);node["amenity"="dentist"]["email"](-38.0,144.7,-37.6,145.2););out body 50;', region: 'Australia', defaultCity: 'Sydney / Melbourne' },
        { ql: '[out:json][timeout:6];(node["amenity"="dentist"]["email"];node["amenity"="dentist"]["contact:email"];);out body 250;', region: 'Global', defaultCity: 'International' }
    ];

    const dayIndex = Math.floor(Date.now() / 86400000);
    const rot = dayIndex % (cityClusters.length - 1);
    const orderedClusters = [
        ...cityClusters.slice(rot, cityClusters.length - 1),
        ...cityClusters.slice(0, rot),
        cityClusters[cityClusters.length - 1]
    ];

    const candidates = [];
    const seen = new Set(existingEmailsSet);
    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    const blockedDomains = ['example.com', 'sentry.io', 'wixpress.com', 'test.com'];

    // Query at most 4 clusters per invocation to stay safely under Vercel 10s limit
    for (let i = 0; i < Math.min(4, orderedClusters.length); i++) {
        const qItem = orderedClusters[i];
        if (candidates.length >= 24) break;
        try {
            const resp = await fetch('https://overpass-api.de/api/interpreter', {
                method: 'POST',
                headers: {
                    'Accept': 'application/json',
                    'Content-Type': 'application/x-www-form-urlencoded',
                    'User-Agent': 'MyDentalClinicOutreach/1.0'
                },
                body: 'data=' + encodeURIComponent(qItem.ql),
                signal: AbortSignal.timeout(4500)
            });
            if (!resp.ok) continue;
            const data = await resp.json();
            const elements = Array.isArray(data?.elements) ? data.elements : [];

            for (const el of elements) {
                const tags = el.tags || {};
                const rawEmail = (tags.email || tags['contact:email'] || '').split(/[;,]/)[0].trim().toLowerCase();
                const clinicName = (tags.name || tags['name:en'] || '').trim();
                if (!rawEmail || !clinicName || !emailRegex.test(rawEmail)) continue;
                const domain = rawEmail.split('@')[1] || '';
                if (
                    seen.has(rawEmail) ||
                    rawEmail.includes('noreply') ||
                    rawEmail.includes('no-reply') ||
                    rawEmail.includes('abdulqadir.galaxy53') ||
                    rawEmail.includes('mydentalapp77') ||
                    blockedDomains.some(b => domain.includes(b))
                ) continue;

                seen.add(rawEmail);
                const country = (tags['addr:country'] || '').toUpperCase();
                const region = country === 'IN' ? 'India'
                    : (country === 'AE' ? 'UAE'
                    : (country === 'GB' || country === 'UK' ? 'UK'
                    : (country === 'US' || country === 'CA' ? 'USA'
                    : (country === 'SG' ? 'Singapore'
                    : (country === 'AU' ? 'Australia' : qItem.region)))));
                const city = (tags['addr:city'] || qItem.defaultCity).trim();
                const slug = clinicName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 28)
                    || (rawEmail.split('@')[0] + '-' + domain.split('.')[0]).toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 28);
                if (!slug || slug.length < 3) continue;

                const doctorContact = (clinicName.toLowerCase().startsWith('dr.') || clinicName.toLowerCase().startsWith('dr '))
                    ? clinicName
                    : `${clinicName} Team`;

                candidates.push({
                    recordType: 'outreach_queue',
                    name: clinicName,
                    businessName: clinicName,
                    contactName: doctorContact,
                    email: rawEmail,
                    slug,
                    region,
                    city,
                    discoveredVia: 'overpass_mx_verified',
                    createdAt: new Date().toISOString()
                });
            }
        } catch (e) {}
    }

    // Parallel MX verification (~300ms total instead of sequential)
    const verified = await Promise.all(
        candidates.slice(0, 24).map(async (lead) => (await verifyEmailDomainMx(lead.email)) ? lead : null)
    );
    const discovered = verified.filter(Boolean).slice(0, 12);
    for (const leadObj of discovered) {
        existingEmailsSet.add(leadObj.email);
    }
    return discovered;
}

async function discoverFreshGujaratDentistsFromWeb(existingEmailsSet) {
    const gujaratClusters = [
        { ql: '[out:json][timeout:6];(node["amenity"="dentist"]["email"](22.2,72.9,23.2,74.6);node["amenity"="dentist"]["contact:email"](22.2,72.9,23.2,74.6););out body 60;', city: 'Dahod / Panchmahal / Vadodara, Gujarat' },
        { ql: '[out:json][timeout:6];(node["amenity"="dentist"]["email"](20.1,68.1,24.7,74.5);node["amenity"="dentist"]["contact:email"](20.1,68.1,24.7,74.5););out body 120;', city: 'Gujarat' }
    ];
    const candidates = [];
    const seen = new Set(existingEmailsSet);
    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    const blockedDomains = ['example.com', 'sentry.io', 'wixpress.com', 'test.com'];

    for (const qItem of gujaratClusters) {
        if (candidates.length >= 20) break;
        try {
            const resp = await fetch('https://overpass-api.de/api/interpreter', {
                method: 'POST',
                headers: {
                    'Accept': 'application/json',
                    'Content-Type': 'application/x-www-form-urlencoded',
                    'User-Agent': 'MyDentalClinicOutreach/1.0'
                },
                body: 'data=' + encodeURIComponent(qItem.ql),
                signal: AbortSignal.timeout(4500)
            });
            if (!resp.ok) continue;
            const data = await resp.json();
            const elements = Array.isArray(data?.elements) ? data.elements : [];
            for (const el of elements) {
                const tags = el.tags || {};
                const rawEmail = (tags.email || tags['contact:email'] || '').split(/[;,]/)[0].trim().toLowerCase();
                const clinicName = (tags.name || tags['name:en'] || '').trim();
                if (!rawEmail || !clinicName || !emailRegex.test(rawEmail)) continue;
                const domain = rawEmail.split('@')[1] || '';
                if (
                    seen.has(rawEmail) ||
                    rawEmail.includes('noreply') ||
                    rawEmail.includes('no-reply') ||
                    rawEmail.includes('abdulqadir.galaxy53') ||
                    rawEmail.includes('mydentalapp77') ||
                    blockedDomains.some(b => domain.includes(b))
                ) continue;
                seen.add(rawEmail);
                const city = ((tags['addr:city'] || qItem.city) + (String(tags['addr:city'] || '').toLowerCase().includes('gujarat') ? '' : ', Gujarat')).trim();
                const slugBase = clinicName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 28) || 'gujarat-dental';
                const slug = `${slugBase}-${Math.abs(rawEmail.split('').reduce((a, c) => ((a << 5) - a + c.charCodeAt(0)) | 0, 0)).toString(36).slice(0, 4)}`;
                candidates.push({
                    recordType: 'outreach_queue',
                    name: clinicName,
                    businessName: clinicName,
                    contactName: tags['contact:person'] || `Dr. ${clinicName.split(' ')[0]}`,
                    email: rawEmail,
                    slug,
                    region: 'India',
                    city,
                    subTrack: 'gujarat_female_dentist',
                    discoveredVia: 'overpass_gujarat_mx_verified',
                    createdAt: new Date().toISOString()
                });
            }
        } catch (e) {}
    }

    const verified = await Promise.all(
        candidates.slice(0, 20).map(async (lead) => (await verifyEmailDomainMx(lead.email)) ? lead : null)
    );
    const discovered = verified.filter(Boolean).slice(0, 12);
    for (const leadObj of discovered) {
        existingEmailsSet.add(leadObj.email);
    }
    return discovered;
}

async function discoverFreshDentalLeadsFromWeb(existingEmailsSet) {
    const discovered = await discoverFromOverpass(existingEmailsSet);
    if (discovered.length >= 12) return discovered;

    const allQueries = [
        { q: '"dental clinic" "@gmail.com" Mumbai OR Thane OR Navi Mumbai contact', region: 'India', city: 'Mumbai' },
        { q: '"dental clinic" "@gmail.com" Pune OR Nashik OR Nagpur contact', region: 'India', city: 'Pune' },
        { q: '"dental clinic" "@gmail.com" Bengaluru OR Mysuru OR Mangalore contact', region: 'India', city: 'Bengaluru' },
        { q: '"dental clinic" "@gmail.com" Hyderabad OR Secunderabad OR Vijayawada contact', region: 'India', city: 'Hyderabad' },
        { q: '"dental clinic" "@gmail.com" Chennai OR Coimbatore OR Madurai contact', region: 'India', city: 'Chennai' },
        { q: '"dental clinic" "@gmail.com" Ahmedabad OR Surat OR Vadodara contact', region: 'India', city: 'Ahmedabad' },
        { q: '"dental clinic" "@gmail.com" Delhi OR Noida OR Gurgaon contact', region: 'India', city: 'Delhi NCR' },
        { q: '"dental clinic" "@gmail.com" Jaipur OR Udaipur OR Indore OR Bhopal contact', region: 'India', city: 'Jaipur' },
        { q: '"dental clinic" "@gmail.com" Kochi OR Trivandrum OR Kolkata OR Chandigarh contact', region: 'India', city: 'Kochi' },
        { q: '"dental clinic" "info@" Dubai OR Abu Dhabi OR Sharjah email', region: 'UAE', city: 'Dubai' },
        { q: '"dental practice" "info@" London OR Manchester OR Birmingham email', region: 'UK', city: 'London' },
        { q: '"dental clinic" "info@" Toronto OR Vancouver OR Calgary email', region: 'USA', city: 'Toronto' },
        { q: '"dental" "appointment" "info@" Austin OR Chicago OR San Diego email', region: 'USA', city: 'USA' },
        { q: '"dental clinic" "info@" Singapore OR Sydney OR Melbourne email', region: 'Singapore', city: 'Singapore' }
    ];

    // Rotate starting offset daily so fresh cities are searched every day
    const dayOffset = new Date().getUTCDate() % allQueries.length;
    const queries = [...allQueries.slice(dayOffset), ...allQueries.slice(0, dayOffset)];

    const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
    const blockedDomains = ['example.com', 'sentry.io', 'wixpress.com', 'duckduckgo.com', 'google.com', 'facebook.com', 'instagram.com', 'twitter.com', 'schema.org', 'w3.org'];
    const badExtensions = ['.png', '.jpg', '.jpeg', '.gif', '.svg', '.webp', '.css', '.js'];

    for (const item of queries) {
        try {
            const resp = await fetch(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(item.q)}`, {
                headers: { 'User-Agent': 'Mozilla/5.0 (compatible; DentalPracticeBot/1.0)' }
            });
            if (!resp.ok) continue;
            const html = await resp.text();
            const matches = html.match(emailRegex) || [];

            for (const rawEmail of matches) {
                const em = rawEmail.toLowerCase().trim();
                const domain = em.split('@')[1] || '';
                if (
                    existingEmailsSet.has(em) ||
                    em.length > 80 ||
                    em.includes('noreply') ||
                    em.includes('no-reply') ||
                    em.includes('support@wix') ||
                    em.includes('abdulqadir.galaxy53') ||
                    em.includes('mydentalapp77') ||
                    badExtensions.some(ext => em.endsWith(ext)) ||
                    blockedDomains.some(b => domain.includes(b))
                ) continue;

                const mxValid = await verifyEmailDomainMx(em);
                if (!mxValid) continue;

                existingEmailsSet.add(em);
                const prefix = em.split('@')[0].replace(/[._-]+/g, ' ').trim();
                const prettyName = (prefix.length > 3 ? prefix.replace(/\b\w/g, c => c.toUpperCase()) : 'Smile Care') + ' Dental Clinic';
                const slug = (em.split('@')[0] + '-' + domain.split('.')[0]).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30);
                if (!slug || slug.length < 3) continue;

                const leadObj = {
                    recordType: 'outreach_queue',
                    name: prettyName,
                    businessName: prettyName,
                    contactName: 'Doctor / Clinic Director',
                    email: em,
                    slug,
                    region: item.region,
                    city: item.city,
                    discoveredVia: 'auto_web_search_mx_verified',
                    createdAt: new Date().toISOString()
                };
                await fsSetDoc(`daily_outreach_records/lead_${slug}_${Date.now()}`, leadObj).catch(() => {});
                discovered.push(leadObj);
                if (discovered.length >= 12) return discovered;
            }
        } catch(e) {}
    }
    return discovered;
}

function getRegionOffer(region) {
    const r = (region || 'India').toLowerCase();
    if (r.includes('uae') || r.includes('dubai')) {
        return {
            badge: 'GCC Dental Excellence Edition',
            highlight: 'Multi-Chair UAE Clinic Suite • Bilingual Patient Portal • Instant WhatsApp Confirmations',
            pricing: 'Complimentary 1-Month Free VIP Trial (Zero Setup Fee • AED 0 Onboarding)'
        };
    }
    if (r.includes('uk') || r.includes('london')) {
        return {
            badge: 'UK Private & Aesthetic Practice Edition',
            highlight: 'Audit-Ready Sterilization Logs • Visual FDI Charting • Digital E-Consent',
            pricing: 'Complimentary 1-Month Free Full Clinic Trial (£0 Setup • Ready in 30 Seconds)'
        };
    }
    if (r.includes('usa') || r.includes('us')) {
        return {
            badge: 'US Modern Dental Practice Suite',
            highlight: 'Chairside Voice Clinical Notes • X-Ray/RVG Annotator • Clear Aligner & Endo Trackers',
            pricing: 'Complimentary 1-Month Free Practice Trial ($0 Setup • Live Portal Pre-Built)'
        };
    }
    if (r.includes('singapore') || r.includes('australia')) {
        return {
            badge: 'APAC Digital Dentistry Suite',
            highlight: 'Paperless Patient Onboarding • Automated Recall CRM • Consolidated Claim Receipts',
            pricing: 'Complimentary 1-Month Free Full Practice Trial (Zero Setup Cost)'
        };
    }
    return {
        badge: 'India #1 All-In-One Dental Clinic Suite',
        highlight: 'FDI Odontogram • Smart Digital Rx + Allergy Guard • UPI QR & GST/Claim Receipts • WhatsApp Reminders',
        pricing: '1-Month Free VIP Trial Activated (₹0 Setup • Dedicated Mobile App Included)'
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
        <div style="max-width:620px; margin:24px auto; background:#FFFFFF; border-radius:16px; overflow:hidden; border:1px solid #E2E8F0; box-shadow:0 8px 28px rgba(15,23,42,0.09);">
            
            <!-- Header Banner -->
            <div style="background:linear-gradient(135deg, #0D9488, #0F172A); padding:28px 24px; color:#FFFFFF;">
                <div style="font-size:11px; font-weight:800; letter-spacing:1px; text-transform:uppercase; color:#99F6E4; margin-bottom:8px;">
                    ${offer.badge}
                </div>
                <h1 style="margin:0; font-size:22px; font-weight:800; line-height:1.3;">
                    ${clinicName}: Your Dedicated Digital Practice Portal is Ready!
                </h1>
                <p style="margin:8px 0 0; font-size:13px; color:#CBD5E1;">
                    Exclusively prepared for ${doctorName} (${lead.city || lead.region || 'Practice'})
                </p>
            </div>

            <!-- Main Value Body -->
            <div style="padding:26px 24px;">
                <p style="font-size:15px; line-height:1.6; margin-top:0;">
                    Dear <strong>${doctorName}</strong>,
                </p>
                <p style="font-size:14px; line-height:1.65; color:#334155;">
                    Modern patients choose clinics that look organized, explain treatments visually, and make booking effortless. We have pre-built a private, dedicated digital clinic &amp; patient portal for <strong>${clinicName}</strong> so you can experience how leading dental practices save <strong>4+ minutes per patient</strong> and significantly boost high-value case acceptance.
                </p>

                <!-- High-Impact Dentist Value Pillars -->
                <div style="background:#F8FAFC; border:1px solid #E2E8F0; border-radius:12px; padding:16px 18px; margin:18px 0;">
                    <div style="font-size:12px; font-weight:800; color:#0F172A; text-transform:uppercase; letter-spacing:0.5px; margin-bottom:10px;">
                        Why Leading Dentists Switch Immediately:
                    </div>
                    <table style="width:100%; border-collapse:collapse; font-size:13px; color:#334155;">
                        <tr>
                            <td style="padding:5px 0; vertical-align:top; width:24px; font-size:15px;">🦷</td>
                            <td style="padding:5px 0;"><strong>Visual Chairside Charting &amp; X-Ray Walkthroughs:</strong> Help patients instantly understand decay, RCT &amp; implants so they approve treatment faster.</td>
                        </tr>
                        <tr>
                            <td style="padding:5px 0; vertical-align:top; font-size:15px;">🎙️</td>
                            <td style="padding:5px 0;"><strong>Hands-Free Voice Notes &amp; Smart Digital Rx:</strong> Dictate findings chairside and issue prescriptions with automatic drug-allergy safety alerts.</td>
                        </tr>
                        <tr>
                            <td style="padding:5px 0; vertical-align:top; font-size:15px;">💎</td>
                            <td style="padding:5px 0;"><strong>Higher Case Acceptance &amp; Zero No-Shows:</strong> Staged treatment proposals, paperless e-consent, automated recall follow-ups &amp; 1-tap appointment booking.</td>
                        </tr>
                        <tr>
                            <td style="padding:5px 0; vertical-align:top; font-size:15px;">🛡️</td>
                            <td style="padding:5px 0;"><strong>Complete Clinic Compliance &amp; Mobile App:</strong> Autoclave logs, stock expiry alerts, associate revenue splits &amp; your own clinic-branded mobile experience.</td>
                        </tr>
                    </table>
                </div>

                <!-- Region Offer -->
                <div style="background:#F0FDFA; border:1px solid #99F6E4; border-left:4px solid #0D9488; border-radius:10px; padding:14px 16px; margin:18px 0;">
                    <div style="font-size:12px; font-weight:800; color:#0F766E; text-transform:uppercase; margin-bottom:4px;">Included in Your Practice Suite</div>
                    <div style="font-size:13px; color:#134E4A; font-weight:600; line-height:1.5;">${offer.highlight}</div>
                    <div style="font-size:12px; color:#0D9488; font-weight:800; margin-top:8px;">${offer.pricing}</div>
                </div>

                <!-- Primary Portal CTA -->
                <div style="text-align:center; margin:22px 0 14px;">
                    <a href="${tenantUrl}" style="display:inline-block; background:#0D9488; color:#FFFFFF; text-decoration:none; font-weight:800; font-size:15px; padding:14px 30px; border-radius:10px; box-shadow:0 4px 14px rgba(13,148,136,0.3);">
                        Open ${clinicName} Live Portal &rarr;
                    </a>
                </div>

                <!-- Highlighted Complete Video User Guide CTA -->
                <div style="background:linear-gradient(135deg, #312E81 0%, #4F46E5 55%, #0D9488 100%); border:2px solid #F59E0B; border-radius:14px; padding:18px 18px; margin:20px 0 18px; text-align:center; box-shadow:0 8px 20px rgba(79,70,229,0.22);">
                    <div style="display:inline-block; background:#F59E0B; color:#0F172A; font-size:10.5px; font-weight:900; text-transform:uppercase; letter-spacing:0.8px; padding:4px 12px; border-radius:20px; margin-bottom:10px;">
                        🎬 Must-Watch Video User Guide • Male Voiceover &amp; Captions
                    </div>
                    <div style="font-size:16px; font-weight:800; color:#FFFFFF; margin-bottom:6px; line-height:1.35;">
                        Watch the Complete 20-Section Platform Walkthrough
                    </div>
                    <div style="font-size:12.5px; color:#E0E7FF; margin-bottom:14px; line-height:1.55;">
                        See every patient &amp; doctor feature in action — Priority Booking, Pain Triage, FDI Visual Charting, Digital Rx, Growth Hub, Billing &amp; Super Admin in one secure stream.
                    </div>
                    <a href="${lead.slug ? `${BASE_DOMAIN}/watch-guide?tenant=${encodeURIComponent(lead.slug)}` : `${BASE_DOMAIN}/watch-guide`}" style="display:inline-block; background:#FFFFFF; color:#312E81; text-decoration:none; font-weight:900; font-size:14px; padding:12px 24px; border-radius:10px; box-shadow:0 4px 12px rgba(0,0,0,0.2);">
                        &#9654; Watch Complete App Guide Video (View-Only) &rarr;
                    </a>
                </div>

                <div style="background:#F8FAFC; border:1px solid #E2E8F0; border-radius:8px; padding:12px; font-size:12px; color:#475569; margin-bottom:20px;">
                    <strong>Direct Clinic Link:</strong> <a href="${tenantUrl}" style="color:#0284C7; font-weight:700;">${tenantUrl}</a><br>
                    <strong>Video User Guide (View Only):</strong> <a href="${lead.slug ? `${BASE_DOMAIN}/watch-guide?tenant=${encodeURIComponent(lead.slug)}` : `${BASE_DOMAIN}/watch-guide`}" style="color:#4F46E5; font-weight:700;">${lead.slug ? `${BASE_DOMAIN}/watch-guide?tenant=${encodeURIComponent(lead.slug)}` : `${BASE_DOMAIN}/watch-guide`}</a><br>
                    <strong>Clinical Portal Access:</strong> Instant 1-Click Google Sign-In (No username or password required).
                </div>

                <!-- Highlighted CTO Appointment & Direct Contact Card -->
                <div style="background:linear-gradient(135deg, #0F172A, #1E293B); border-radius:14px; padding:20px; color:#FFFFFF; margin:22px 0; border:1px solid #334155;">
                    <div style="font-size:11px; font-weight:800; text-transform:uppercase; letter-spacing:1px; color:#5EEAD4; margin-bottom:6px;">
                        Direct Leadership &amp; Live 1-on-1 Walkthrough
                    </div>
                    <h2 style="margin:0 0 8px; font-size:17px; font-weight:800; color:#FFFFFF; line-height:1.35;">
                        Want a Personal Demo or Custom Features Tailored to ${clinicName}?
                    </h2>
                    <p style="margin:0 0 16px; font-size:13px; color:#CBD5E1; line-height:1.5;">
                        Speak directly with our CTO &amp; Founder to see how we can customize this entire suite around your clinic's workflow, branding, and growth goals.
                    </p>
                    <div style="text-align:center; margin-bottom:16px;">
                        <a href="https://proconixsoftware.vercel.app/appointmentwithcto" style="display:inline-block; background:#F59E0B; color:#0F172A; text-decoration:none; font-weight:900; font-size:14px; padding:12px 24px; border-radius:10px; box-shadow:0 4px 12px rgba(245,158,11,0.35);">
                            📅 Book Appointment with CTO &rarr;
                        </a>
                    </div>
                    <div style="display:flex; justify-content:center; gap:12px; flex-wrap:wrap; font-size:13px; text-align:center;">
                        <a href="tel:+919238940366" style="color:#99F6E4; text-decoration:none; font-weight:800; background:rgba(255,255,255,0.08); padding:8px 14px; border-radius:8px; display:inline-block;">
                            📞 CTO Call: +919238940366
                        </a>
                        <a href="https://wa.me/971554087129" style="color:#86EFAC; text-decoration:none; font-weight:800; background:rgba(255,255,255,0.08); padding:8px 14px; border-radius:8px; display:inline-block;">
                            💬 WhatsApp Only: +971554087129
                        </a>
                    </div>
                </div>

                <!-- Standard Contact Us & Founder Sign-off Paragraph -->
                <div style="border-top:1.5px solid #E2E8F0; padding-top:18px; margin-top:20px; font-size:13px; line-height:1.65; color:#334155;">
                    <p style="margin:0 0 10px;">
                        <strong>Contact Us:</strong> Have questions, need a custom clinic setup, or want a guided walkthrough for your doctors and reception team? Reach out directly by phone, WhatsApp, or schedule a priority slot using the appointment link below — we respond promptly.
                    </p>
                    <p style="margin:12px 0 0; color:#0F172A;">
                        Thanks,<br>
                        <strong>Eng Abdulqadir</strong><br>
                        CTO (Founder)<br>
                        🌐 <a href="https://proconixsoftware.vercel.app" style="color:#0284C7; font-weight:700; text-decoration:none;">https://proconixsoftware.vercel.app</a><br>
                        📞 <a href="tel:+919238940366" style="color:#0F172A; font-weight:700; text-decoration:none;">+919238940366</a> (CTO Call)<br>
                        💬 <a href="https://wa.me/971554087129" style="color:#15803D; font-weight:700; text-decoration:none;">+971554087129</a> (WhatsApp Only)<br>
                        📅 <strong>Book Appointment:</strong> <a href="https://proconixsoftware.vercel.app/appointmentwithcto" style="color:#0D9488; font-weight:800; text-decoration:underline;">https://proconixsoftware.vercel.app/appointmentwithcto</a>
                    </p>
                </div>
            </div>

            <div style="background:#F8FAFC; border-top:1px solid #E2E8F0; padding:12px 24px; text-align:center; font-size:11px; color:#94A3B8;">
                Proconix Software &bull; Dedicated Dental Practice Suite &bull; <a href="https://proconixsoftware.vercel.app/appointmentwithcto" style="color:#0D9488; text-decoration:none; font-weight:700;">Book Appointment with CTO</a>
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

    const existingTenant = await fsGetDoc(`tenants/${slug}`).catch(() => null);
    const createdDateIso = (existingTenant && (existingTenant.trialStartDate || existingTenant.createdAt)) || nowIso;
    const trialStartMs = new Date(createdDateIso).getTime() || Date.now();
    const trialEndIso = (existingTenant && existingTenant.trialEndDate)
        || new Date(trialStartMs + 30 * 24 * 60 * 60 * 1000).toISOString();

    const trialFields = {
        plan: 'trial',
        status: 'active',
        trialStatus: 'active',
        trialDays: 30,
        trialStartDate: createdDateIso,
        trialEndDate: trialEndIso,
        source: 'daily_outreach_auto_provisioned',
        createdAt: createdDateIso,
        updatedAt: nowIso
    };

    const tenantDoc = {
        name: clinicName,
        clinic_name: clinicName,
        subtitle: doctorName,
        doctor_name: doctorName,
        primary_color: '#0D9488',
        email: lead.email || '',
        contactName: doctorName,
        region: lead.region || 'India',
        city: lead.city || '',
        access_gate_enabled: false,
        ...trialFields
    };

    const settingsDoc = {
        clinic_name: clinicName,
        subtitle: `${clinicName} • Comprehensive Oral Care`,
        doctor_name: doctorName,
        primary_color: '#0D9488',
        email: lead.email || '',
        address: [lead.city, lead.region].filter(Boolean).join(', '),
        access_gate_enabled: false,
        ...trialFields
    };

    const trialDoc = {
        slug,
        clinic_name: clinicName,
        email: lead.email || '',
        ...trialFields
    };

    await Promise.all([
        fsSetDoc(`tenants/${slug}`, tenantDoc),
        fsSetDoc(`tenants/${slug}/settings/clinic`, settingsDoc),
        fsSetDoc(`tenants/${slug}/settings/trial`, trialDoc),
        fsSetDoc(`super_admin_tenants/${slug}`, tenantDoc),
        fsSetDoc(`tenant_trials/${slug}`, trialDoc)
    ]);

    return `${BASE_DOMAIN}/${slug}`;
}

async function buildOutreachStats() {
    const todayDate = getISTDateString();
    const [allDocs, existingTenants, existingSaTenants] = await Promise.all([
        fsListCollection('daily_outreach_records', 400),
        fsListCollection('tenants', 300).catch(() => []),
        fsListCollection('super_admin_tenants', 300).catch(() => [])
    ]);

    const dailyStats = allDocs
        .filter(d => d.recordType === 'daily_stat')
        .sort((a, b) => (b.date || '').localeCompare(a.date || ''));

    const logs = allDocs
        .filter(d => d.recordType === 'outreach_log')
        .sort((a, b) => new Date(b.sentAt || 0) - new Date(a.sentAt || 0));

    const customLeads = allDocs.filter(d => d.recordType === 'outreach_queue');

    // Map every known email -> existing slug so we NEVER create duplicate slugs for the same email
    const emailToExistingSlug = {};
    [...existingTenants, ...existingSaTenants, ...allDocs.filter(d => d.recordType === 'sent_index' || d.recordType === 'outreach_log')].forEach(doc => {
        const em = (doc.email || '').trim().toLowerCase();
        const sl = (doc.slug || doc.id || '').trim().toLowerCase();
        if (em && sl && !emailToExistingSlug[em]) {
            emailToExistingSlug[em] = sl;
        }
    });

    // Merge curated + custom/discovered leads deduplicated by email, reusing existing slug if present
    const mergedPool = [];
    const seenEmails = new Set();
    [...customLeads, ...CURATED_LEADS].forEach(l => {
        const em = (l.email || '').trim().toLowerCase();
        if (em && !em.includes('abdulqadir.galaxy53') && !seenEmails.has(em)) {
            seenEmails.add(em);
            const resolvedSlug = emailToExistingSlug[em] || l.slug;
            mergedPool.push({ ...l, slug: resolvedSlug });
        }
    });

    // 30-day cooldown: block emails sent within the last 30 days; allow re-sending after 30 days
    const nowMs = Date.now();
    const recentlySentEmailsSet = new Set();
    const isWithinCooldown = (isoStr) => {
        if (!isoStr) return false;
        const ts = new Date(isoStr).getTime();
        return !isNaN(ts) && (nowMs - ts) < COOLDOWN_MS;
    };

    logs.forEach(l => {
        if (l.status === 'sent' && isWithinCooldown(l.sentAt)) {
            const em = (l.email || '').trim().toLowerCase();
            if (em) recentlySentEmailsSet.add(em);
        }
    });
    allDocs.filter(d => d.recordType === 'sent_index').forEach(d => {
        if (isWithinCooldown(d.sentAt)) {
            const em = (d.email || '').trim().toLowerCase();
            if (em) recentlySentEmailsSet.add(em);
        }
    });

    const queueRemaining = mergedPool.filter(l => !recentlySentEmailsSet.has((l.email || '').trim().toLowerCase())).length;

    const todayStat = dailyStats.find(s => s.date === todayDate) || { date: todayDate, sentCount: 0, failedCount: 0, tenantsCreated: 0 };
    const totalSent = logs.filter(l => l.status === 'sent').length;

    const gujaratStats = allDocs
        .filter(d => d.recordType === 'gujarat_female_stat')
        .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    const gujaratTodayStat = gujaratStats.find(s => s.date === todayDate) || { date: todayDate, sentCount: 0, failedCount: 0, tenantsCreated: 0 };
    const gujaratPool = [];
    const seenGujEmails = new Set();
    [...customLeads.filter(l => l.subTrack === 'gujarat_female_dentist'), ...GUJARAT_FEMALE_DENTIST_LEADS].forEach(l => {
        const em = (l.email || '').trim().toLowerCase();
        if (em && !em.includes('abdulqadir.galaxy53') && !seenGujEmails.has(em)) {
            seenGujEmails.add(em);
            gujaratPool.push({ ...l, slug: emailToExistingSlug[em] || l.slug, subTrack: 'gujarat_female_dentist' });
        }
    });
    const gujaratQueueRemaining = gujaratPool.filter(l => !recentlySentEmailsSet.has((l.email || '').trim().toLowerCase())).length;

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
        mergedPool,
        recentlySentEmailsSet,
        emailToExistingSlug,
        gujaratFemale: {
            dailyLimit: DAILY_LIMIT,
            sentToday: gujaratTodayStat.sentCount || 0,
            failedToday: gujaratTodayStat.failedCount || 0,
            queueRemaining: gujaratQueueRemaining,
            dailyStats: gujaratStats,
            pool: gujaratPool
        }
    };
}

async function executeOutreachBatch({ stats, pool, statDocId, statRecordType, existingStat, discoveryFn, forceRun, trackLabel }) {
    const currentSentToday = existingStat?.sentCount || 0;
    const currentFailedToday = existingStat?.failedCount || 0;
    const currentTenantsCreated = existingStat?.tenantsCreated || 0;
    const remainingToday = forceRun ? DAILY_LIMIT : Math.max(0, DAILY_LIMIT - currentSentToday);

    if (remainingToday === 0) {
        return {
            success: true,
            skipped: true,
            track: trackLabel,
            message: `Daily limit of ${DAILY_LIMIT} emails already reached for ${stats.todayDate} (${trackLabel}).`,
            sentToday: currentSentToday,
            totalSent: stats.totalSent
        };
    }

    const sentEmailsSet = stats.recentlySentEmailsSet;
    let pendingLeads = pool.filter(l => !sentEmailsSet.has((l.email || '').trim().toLowerCase()));

    if (pendingLeads.length < remainingToday && typeof discoveryFn === 'function') {
        const knownSet = new Set([...sentEmailsSet, ...pendingLeads.map(l => (l.email || '').toLowerCase())]);
        const discovered = await discoveryFn(knownSet);
        pendingLeads = [...pendingLeads, ...discovered];
    }

    // Parallel MX check across candidates so only verified domains are emailed
    const candidateSlice = pendingLeads.slice(0, remainingToday * 2);
    const mxResults = await Promise.all(
        candidateSlice.map(async (lead) => ((await verifyEmailDomainMx((lead.email || '').trim().toLowerCase())) ? lead : null))
    );
    pendingLeads = mxResults.filter(Boolean).slice(0, remainingToday);

    if (pendingLeads.length === 0) {
        return {
            success: true,
            track: trackLabel,
            message: `No MX-verified pending leads remaining in queue (${trackLabel}).`,
            sentToday: currentSentToday,
            totalSent: stats.totalSent
        };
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

    for (const rawLead of pendingLeads) {
        const normEmail = (rawLead.email || '').trim().toLowerCase();
        const sentIdxId = getSentIndexDocId(normEmail);
        const alreadySentDoc = await fsGetDoc(`daily_outreach_records/${sentIdxId}`).catch(() => null);
        if (alreadySentDoc && alreadySentDoc.sentAt && (Date.now() - new Date(alreadySentDoc.sentAt).getTime()) < COOLDOWN_MS) {
            continue;
        }

        const existingSlug = stats.emailToExistingSlug[normEmail] || alreadySentDoc?.slug;
        const slug = (existingSlug || rawLead.slug || '').toLowerCase().replace(/[^a-z0-9-]/g, '');
        const lead = { ...rawLead, slug };

        const nowIso = new Date().toISOString();
        let tenantUrl = `${BASE_DOMAIN}/${slug}`;
        let status = 'sent';
        let messageId = '';
        let errorMsg = '';
        let provisionedNow = false;

        try {
            tenantUrl = await provisionTenantInFirestore(lead);
            provisionedNow = !existingSlug;

            const html = buildPromotionalEmailHtml(lead, tenantUrl);
            const info = await transporter.sendMail({
                from: `"My Dental Clinic Suite" <${smtpUser}>`,
                to: lead.email,
                replyTo: smtpUser,
                subject: `${lead.name}: Your Dedicated Dental Clinic Portal & Video Guide are Live!`,
                html
            });
            messageId = info.messageId || '';
            if (provisionedNow) tenantsCreated++;
            batchSent++;
            sentEmailsSet.add(normEmail);
            await fsSetDoc(`daily_outreach_records/${sentIdxId}`, {
                recordType: 'sent_index',
                email: normEmail,
                slug,
                subTrack: lead.subTrack || trackLabel,
                date: stats.todayDate,
                sentAt: nowIso
            }).catch(() => {});
        } catch (err) {
            status = 'failed';
            errorMsg = err.message || 'Dispatch error';
            batchFailed++;
            if (provisionedNow && slug) {
                await deprovisionTenantInFirestore(slug);
            }
        }

        const logDocId = `log_${Date.now()}_${slug.slice(0, 16)}`;
        const logRecord = {
            recordType: 'outreach_log',
            subTrack: lead.subTrack || trackLabel,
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

    const updatedStat = {
        recordType: statRecordType,
        date: stats.todayDate,
        sentCount: currentSentToday + batchSent,
        failedCount: currentFailedToday + batchFailed,
        tenantsCreated: currentTenantsCreated + tenantsCreated,
        lastRunAt: new Date().toISOString(),
        lastRunIST: getISTTimeString()
    };
    await fsSetDoc(`daily_outreach_records/${statDocId}`, updatedStat);

    return {
        success: true,
        track: trackLabel,
        date: stats.todayDate,
        batchSent,
        batchFailed,
        tenantsCreated,
        sentToday: updatedStat.sentCount,
        totalSent: stats.totalSent + batchSent,
        results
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
                customLeadsCount: stats.customLeads.length,
                gujaratFemale: {
                    dailyLimit: stats.gujaratFemale.dailyLimit,
                    sentToday: stats.gujaratFemale.sentToday,
                    failedToday: stats.gujaratFemale.failedToday,
                    queueRemaining: stats.gujaratFemale.queueRemaining,
                    dailyStats: stats.gujaratFemale.dailyStats
                }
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

        // 3. RUN DAILY 10-EMAIL GLOBAL BATCH (Cron GET or Manual Trigger POST/GET)
        if (action === 'run-batch') {
            const stats = await buildOutreachStats();
            const forceRun = (req.query?.forceRun === 'true' || req.body?.forceRun === true);
            const existingStat = stats.dailyStats.find(s => s.date === stats.todayDate) || { sentCount: 0, failedCount: 0, tenantsCreated: 0 };
            const result = await executeOutreachBatch({
                stats,
                pool: stats.mergedPool,
                statDocId: `stat_${stats.todayDate}`,
                statRecordType: 'daily_stat',
                existingStat,
                discoveryFn: discoverFreshDentalLeadsFromWeb,
                forceRun,
                trackLabel: 'global_dental'
            });
            return res.status(200).json(result);
        }

        // 4. RUN DAILY 10-EMAIL DAHOD & GUJARAT FEMALE DENTIST BATCH (Separate 10/day quota -> 20/day total)
        if (action === 'run-gujarat-female-batch') {
            const stats = await buildOutreachStats();
            const forceRun = (req.query?.forceRun === 'true' || req.body?.forceRun === true);
            const existingStat = stats.gujaratFemale.dailyStats.find(s => s.date === stats.todayDate) || { sentCount: 0, failedCount: 0, tenantsCreated: 0 };
            const result = await executeOutreachBatch({
                stats,
                pool: stats.gujaratFemale.pool,
                statDocId: `gujarat_female_stat_${stats.todayDate}`,
                statRecordType: 'gujarat_female_stat',
                existingStat,
                discoveryFn: discoverFreshGujaratDentistsFromWeb,
                forceRun,
                trackLabel: 'gujarat_female_dentist'
            });
            return res.status(200).json(result);
        }

        return res.status(400).json({ success: false, error: 'Unsupported action or HTTP method.' });
    } catch (err) {
        console.error('[Daily Outreach API Error]:', err);
        return res.status(500).json({ success: false, error: err.message });
    }
};
