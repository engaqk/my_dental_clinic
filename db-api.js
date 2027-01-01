// Firebase Integration - Fully Replaces Supabase while keeping Business Logic Intact
// Get your Firebase credentials from: https://console.firebase.google.com/
class DatabaseAPI {
    constructor() {
        this.useFirebase = true;
        this.db = null;
        this.auth = null;

        // 1. Initialize Default Values - Universal multi-mode tenant resolver
        const urlParams = new URLSearchParams(window.location.search);
        
        let rawPath = window.location.pathname.replace(/^\/+|\/+$/g, '');
        let pathId = '';
        if (rawPath) {
            const segments = rawPath.split('/');
            const lastSegment = segments[segments.length - 1];
            if (lastSegment && !lastSegment.includes('.') && lastSegment !== 'api' && lastSegment !== 'superadmin' && lastSegment !== 'my_dental_clinic') {
                pathId = lastSegment;
            }
        }

        let hashId = window.location.hash.replace(/^#\/?/, '').trim().split('?')[0].split('/')[0];
        if (['home', 'dashboard', 'tour', 'booking', 'services'].includes(hashId)) {
            hashId = '';
        }

        const queryId = urlParams.get('c') || urlParams.get('clinic') || urlParams.get('tenant') || '';
        const urlSlug = queryId || pathId || hashId || '';

        // Explicit URL slug is required; if no slug is in the URL, ALWAYS load the default website
        const resolvedSlug = (urlSlug || 'default').toLowerCase().trim();
        if (!urlSlug) {
            sessionStorage.setItem('activeTenantSlug', 'default');
            localStorage.setItem('activeTenantId', 'default');
            try { document.cookie = 'clinic_tenant=default; path=/; max-age=31536000'; } catch(e){}
        }

        this.tenantId = resolvedSlug;
        this.cacheVersion = '1.0.0';
        this.isTenantValid = null;

        const isKnownTenant = this.tenantId === 'default' || 
                              this.tenantId.includes('smile') || 
                              this.tenantId.includes('swastik') || 
                              this.tenantId.includes('sumya') ||
                              !!localStorage.getItem('clinicSettings_' + this.tenantId);

        if (isKnownTenant) {
            sessionStorage.setItem('activeTenantSlug', this.tenantId);
            localStorage.setItem('activeTenantId', this.tenantId);
            try {
                document.cookie = 'clinic_tenant=' + encodeURIComponent(this.tenantId) + '; path=/; max-age=31536000';
            } catch(e){}
        }

        const firebaseConfig = {
            apiKey: "AIzaSyAW9f8YvUDWpTkaJiwjXSaancicOJcKnBk",
            authDomain: "my-dental-clinic-wl.firebaseapp.com",
            projectId: "my-dental-clinic-wl",
            storageBucket: "my-dental-clinic-wl.firebasestorage.app",
            messagingSenderId: "222622897500",
            appId: "1:222622897500:web:6f0b52907a052d5d91dd99",
            measurementId: "G-H67S5BWGTZ"
        };
        
        // Initialize Analytics if needed (via compat)
        this.analytics = null;

        try {
            if (typeof firebase !== 'undefined') {
                if (!firebase.apps.length) {
                    firebase.initializeApp(firebaseConfig);
                }
                this.db = firebase.firestore();
                this.auth = firebase.auth();
                console.log('Firebase connected successfully');

                // Keep Supabase namespace dummy for auth.js compatibility
                this.supabase = {
                    auth: {
                        onAuthStateChange: (cb) => {
                            this.auth.onAuthStateChanged((user) => {
                                cb(user ? 'SIGNED_IN' : 'SIGNED_OUT', user);
                            });
                        }
                    },
                    from: () => ({ select: () => ({ limit: () => ({ single: () => ({ data: null, error: null }) }) }) }) // minimal mocks if needed
                };

            } else {
                console.warn('Firebase JS not loaded, falling back to local storage');
                this.useFirebase = false;
            }
        } catch (error) {
            console.error('Firebase initialization failed:', error);
            this.useFirebase = false;
        }
    }

    // --- MULTI-TENANT LOCAL STORAGE PARTITIONING HELPERS ---
    getStorageKey(key) {
        return `${this.tenantId}_${key}`;
    }

    getLocalData(key, defaultVal = []) {
        try {
            const tenantVal = localStorage.getItem(this.getStorageKey(key));
            if (tenantVal !== null) {
                return JSON.parse(tenantVal);
            }
            if (this.tenantId === 'default') {
                const legacyVal = localStorage.getItem(key);
                if (legacyVal !== null) return JSON.parse(legacyVal);
            }
        } catch(e) {}
        return defaultVal;
    }

    setLocalData(key, val) {
        try {
            localStorage.setItem(this.getStorageKey(key), JSON.stringify(val));
            if (this.tenantId === 'default') {
                localStorage.setItem(key, JSON.stringify(val));
            }
        } catch(e) {}
    }

    // --- STAFF MANAGEMENT (TENANT ISOLATED) ---
    async addStaff(staffData) {
        if (!this.db) throw new Error('Offline mode');
        const emailKey = staffData.email.toLowerCase();
        const role = (staffData.role || 'staff').toLowerCase();
        if (role === 'doctor') {
            const sub = this.getTenantSubscription();
            const maxDocs = Number(sub.maxDoctors || 1);
            const existingStaff = await this.getStaffList().catch(() => []);
            const alreadyExists = existingStaff.some(s => (s.email || '').toLowerCase() === emailKey);
            const docCount = existingStaff.filter(s => (s.role || '').toLowerCase() === 'doctor').length;
            if (!alreadyExists && docCount >= maxDocs) {
                throw new Error(`Your ${sub.planName || sub.plan} plan allows up to ${maxDocs} dentist(s). Upgrade your plan to add more dentists.`);
            }
        }
        await this.getCollection('staff').doc(emailKey).set({
            ...staffData,
            tenant_id: this.tenantId,
            clinic_slug: this.tenantId
        }, { merge: true });
        return true;
    }

    async getStaffList() {
        if (!this.db) return [];
        const snapshot = await this.getCollection('staff').get();
        return snapshot.docs.map(doc => doc.data()).filter(s => !s.tenant_id || s.tenant_id === this.tenantId);
    }

    async deleteStaff(email) {
        if (!this.db) throw new Error('Offline mode');
        await this.getCollection('staff').doc(email.toLowerCase()).delete();
        return true;
    }

    // --- APPOINTMENTS (TENANT ISOLATED) ---
    async getAppointments() {
        if (!this.useFirebase) {
            return this.getLocalData('dentalAppointments', []);
        }
        try {
            console.log(`Fetching appointments for clinic tenant [${this.tenantId}] from Firestore...`);
            const snapshot = await this.getCollection('appointments').get();
            const appointments = [];
            snapshot.forEach((doc) => {
                const data = doc.data();
                // Strict Tenant Isolation: skip if record belongs to another clinic
                if (data.tenant_id && data.tenant_id !== this.tenantId) {
                    return;
                }
                const docId = doc.id;
                const numericId = data.id || (isNaN(parseInt(docId)) ? 0 : parseInt(docId));

                appointments.push({
                    id: numericId,
                    docId: docId,
                    idString: docId,
                    tenant_id: data.tenant_id || this.tenantId,
                    clinic_slug: data.clinic_slug || this.tenantId,
                    date: data.date || data.booking_date || new Date().toLocaleDateString(),
                    appointmentDate: data.appointmentDate || data.appointment_date || '',
                    appointmentTime: data.appointmentTime || data.appointment_time || '',
                    name: data.name || data.patientName || 'Unknown Patient',
                    email: data.email || '',
                    place: data.place || data.city || '',
                    mobile: data.mobile || data.phoneNumber || data.mobileNo || '', 
                    reason: data.reason || data.service || 'General',
                    fee: parseFloat(data.fee) || 0,
                    status: data.status || 'Pending',
                    medicalAlerts: data.medicalAlerts || [],
                    medicalNotes: data.medicalNotes || '',
                    createdAt: data.createdAt ? (data.createdAt.toDate ? data.createdAt.toDate().getTime() : data.createdAt) : numericId
                });
            });

            console.log(`Successfully fetched ${appointments.length} appointments for tenant [${this.tenantId}].`);

            // Save isolated local cache
            this.setLocalData('dentalAppointments', appointments);

            return appointments.sort((a, b) => {
                const timeA = a.createdAt || a.id || 0;
                const timeB = b.createdAt || b.id || 0;
                return timeB - timeA;
            });
        } catch (error) {
            console.warn(`Firebase error fetching appointments for [${this.tenantId}]:`, error);
            return this.getLocalData('dentalAppointments', []);
        }
    }

    // Create new appointment (Strictly isolated by collection and tenant_id)
    async createAppointment(appointment) {
        const payload = {
            tenant_id: this.tenantId,
            clinic_slug: this.tenantId,
            id: appointment.id || Date.now(),
            name: appointment.name || 'Unknown',
            email: appointment.email || '',
            place: appointment.place || '',
            mobile: window.phoneUtils ? window.phoneUtils.normalizePhone(appointment.mobile) : appointment.mobile,
            phoneNumber: window.phoneUtils ? window.phoneUtils.normalizePhone(appointment.mobile) : appointment.mobile,
            appointmentDate: appointment.appointmentDate || '',
            appointmentTime: appointment.appointmentTime || '',
            reason: appointment.reason || '',
            fee: parseFloat(appointment.fee) || 0,
            status: appointment.status || 'Pending',
            medicalAlerts: appointment.medicalAlerts || [],
            medicalNotes: appointment.medicalNotes || '',
            date: appointment.date || new Date().toLocaleDateString()
        };

        if (!this.useFirebase) {
            let appointments = this.getLocalData('dentalAppointments', []);
            const newAppointment = { ...payload, id: Date.now() };
            appointments.unshift(newAppointment);
            this.setLocalData('dentalAppointments', appointments);
            
            // Log activity
            this.logActivity('appointment', 'Appointment Booked', `Booked appointment for ${payload.name} (${payload.reason || 'Dental Consultation'}) on ${payload.appointmentDate || payload.date} at ${payload.appointmentTime || 'Selected Slot'}${payload.mobile ? ` • Tel: ${payload.mobile}` : ''}`, {
                patientName: payload.name,
                mobile: payload.mobile,
                email: payload.email,
                date: payload.appointmentDate || payload.date,
                timeSlot: payload.appointmentTime,
                treatment: payload.reason,
                fee: payload.fee
            });

            return newAppointment;
        }

        try {
            console.log(`Attempting to save appointment for tenant [${this.tenantId}]...`, payload);
            const docRef = await this.getCollection('appointments').add({
                ...payload,
                createdAt: firebase.firestore.FieldValue.serverTimestamp()
            });

            console.log(`Successfully saved to tenant [${this.tenantId}] with doc ID:`, docRef.id);

            const savedAppt = {
                ...payload,
                docId: docRef.id
            };

            // Update isolated local cache
            let localList = this.getLocalData('dentalAppointments', []);
            localList.unshift(savedAppt);
            this.setLocalData('dentalAppointments', localList);

            // Log activity
            this.logActivity('appointment', 'Appointment Booked', `Booked appointment for ${payload.name} (${payload.reason || 'Dental Consultation'}) on ${payload.appointmentDate || payload.date} at ${payload.appointmentTime || 'Selected Slot'}${payload.mobile ? ` • Tel: ${payload.mobile}` : ''}`, {
                patientName: payload.name,
                mobile: payload.mobile,
                email: payload.email,
                date: payload.appointmentDate || payload.date,
                timeSlot: payload.appointmentTime,
                treatment: payload.reason,
                fee: payload.fee,
                docId: docRef.id
            });

            return savedAppt;
        } catch (error) {
            console.error(`CRITICAL: Booking failed for tenant [${this.tenantId}]!`, error);
            let appointments = this.getLocalData('dentalAppointments', []);
            const fallbackAppt = { ...payload, id: Date.now() };
            appointments.unshift(fallbackAppt);
            this.setLocalData('dentalAppointments', appointments);

            this.logActivity('appointment', 'Appointment Booked (Local)', `Offline booking for ${payload.name} on ${payload.appointmentDate || payload.date}`, {
                patientName: payload.name,
                mobile: payload.mobile,
                treatment: payload.reason
            });

            return fallbackAppt;
        }
    }

    // Update appointment
    async updateAppointment(id, updates) {
        const statusChange = updates.status ? `Status updated to "${updates.status}"` : 'Details updated';
        if (!this.useFirebase) {
            let appointments = this.getLocalData('dentalAppointments', []);
            const index = appointments.findIndex(a => a.id.toString() === id.toString() || a.docId === id);
            if (index !== -1) {
                appointments[index] = { ...appointments[index], ...updates };
                this.setLocalData('dentalAppointments', appointments);
                this.logActivity('appointment', updates.status ? `Appointment ${updates.status}` : 'Appointment Updated', `${statusChange} for appointment #${id}${updates.appointmentDate ? ` (${updates.appointmentDate})` : ''}`, {
                    appointmentId: id,
                    ...updates
                });
                return appointments[index];
            }
            return null;
        }

        try {
            if (!this.db) throw new Error('Firestore not initialized');
            
            // First, find the document if the 'id' passed is the numeric ID
            let docRef;
            if (id.toString().length > 15) { // Likely a docId string
                docRef = this.getCollection('appointments').doc(id.toString());
            } else {
                const q = await this.getCollection('appointments').where('id', '==', parseInt(id)).get();
                if (!q.empty) {
                    docRef = q.docs[0].ref;
                } else {
                    docRef = this.getCollection('appointments').doc(id.toString());
                }
            }
            
            await docRef.update({
                ...updates,
                tenant_id: this.tenantId,
                clinic_slug: this.tenantId
            });
            
            // Local fallback update
            try {
                let local = this.getLocalData('dentalAppointments', []);
                const idx = local.findIndex(a => a.id.toString() === id.toString() || a.docId === id);
                if (idx !== -1) {
                    local[idx] = { ...local[idx], ...updates };
                    this.setLocalData('dentalAppointments', local);
                }
            } catch(e){}

            this.logActivity('appointment', updates.status ? `Appointment ${updates.status}` : 'Appointment Updated', `${statusChange} for appointment #${id}${updates.appointmentDate ? ` (${updates.appointmentDate})` : ''}`, {
                appointmentId: id,
                ...updates
            });

            return { id, ...updates };
        } catch (error) {
            console.error('Firebase error updating appointment:', error);
            return null;
        }
    }

    // Delete appointment
    async deleteAppointment(id) {
        this.logActivity('appointment', 'Appointment Deleted', `Appointment #${id} was deleted/cancelled`, {
            appointmentId: id
        });
        if (!this.useFirebase) {
            let appointments = this.getLocalData('dentalAppointments', []);
            appointments = appointments.filter(a => a.id.toString() !== id.toString() && a.docId !== id);
            this.setLocalData('dentalAppointments', appointments);
            return true;
        }

        try {
            if (!this.db) throw new Error('Firestore not initialized');
            await this.getCollection('appointments').doc(id.toString()).delete();
            let appointments = this.getLocalData('dentalAppointments', []);
            appointments = appointments.filter(a => a.id.toString() !== id.toString() && a.docId !== id);
            this.setLocalData('dentalAppointments', appointments);
            return true;
        } catch (error) {
            console.error('Firebase error deleting appointment:', error);
            return false;
        }
    }

    // Get booked time slots for a specific date (supporting multiple format variations)
    async getBookedTimeSlots(date) {
        if (!date) return [];
        const dateStr = date.toString().trim();

        const getDateVariations = (dStr) => {
            const vars = [dStr];
            try {
                const parts = dStr.split('-');
                if (parts.length === 3) {
                    const y = parts[0];
                    const m = parseInt(parts[1]).toString();
                    const pm = parts[1].padStart(2, '0');
                    const d = parseInt(parts[2]).toString();
                    const pd = parts[2].padStart(2, '0');
                    
                    vars.push(`${d}/${pm}/${y}`);
                    vars.push(`${pd}/${pm}/${y}`);
                    vars.push(`${m}/${d}/${y}`);
                    vars.push(`${pm}/${pd}/${y}`);
                    vars.push(`${d}-${pm}-${y}`);
                    vars.push(`${pd}-${pm}-${y}`);
                }
            } catch(e){}
            return [...new Set(vars)];
        };

        const variations = getDateVariations(dateStr);

        const isMatchingDate = (rawDate) => {
            if (!rawDate) return false;
            const s = rawDate.toString().trim();
            if (variations.includes(s)) return true;
            try {
                const d1 = new Date(s);
                const d2 = new Date(dateStr);
                if (!isNaN(d1.getTime()) && !isNaN(d2.getTime())) {
                    return d1.getFullYear() === d2.getFullYear() &&
                           d1.getMonth() === d2.getMonth() &&
                           d1.getDate() === d2.getDate();
                }
            } catch (e) {}
            return false;
        };

        const bookedSlots = [];

        // Check local storage records
        try {
            const local = this.getLocalData('dentalAppointments', []);
            local.forEach(app => {
                const appDate = app.appointmentDate || app.appointment_date || app.date || '';
                if (isMatchingDate(appDate) && app.status !== 'Cancelled') {
                    const time = app.appointmentTime || app.appointment_time;
                    if (time) bookedSlots.push(time.toString().trim());
                }
            });
        } catch(e) {}

        if (!this.useFirebase || !this.db) {
            return [...new Set(bookedSlots)];
        }

        try {
            // Fetch appointments for this clinic directly without requiring composite indexes
            const snapshot = await this.getCollection('appointments').get();
            snapshot.forEach(doc => {
                const data = doc.data();
                if (data.status !== 'Cancelled') {
                    const appDate = data.appointmentDate || data.appointment_date || data.date || '';
                    if (isMatchingDate(appDate)) {
                        const time = data.appointmentTime || data.appointment_time;
                        if (time) {
                            bookedSlots.push(time.toString().trim());
                        }
                    }
                }
            });
            return [...new Set(bookedSlots)];
        } catch (error) {
            console.warn('Firebase getBookedTimeSlots fetch notice (falling back to cache):', error);
            return [...new Set(bookedSlots)];
        }
    }

    getCollection(collectionName) {
        if (!this.db) throw new Error('DB not initialized');
        return this.db.collection('tenants').doc(this.tenantId).collection(collectionName);
    }

    async signIn(email, password) {
        const lowerEmail = email.trim().toLowerCase();
        
        // 1. Fetch settings (offline + online sync)
        let settings = {};
        try {
            settings = JSON.parse(localStorage.getItem('clinicSettings')) || {};
            if (this.useFirebase && this.db) {
                try {
                    const snap = await this.getCollection('settings').doc('clinic').get();
                    if (snap.exists) {
                        settings = { ...settings, ...snap.data() };
                    }
                } catch(e){}
            }
        } catch (e) { }

        const defaultUser = (settings.admin_user || settings.adminUser || 'abdulqadir.galaxy53@gmail.com').trim().toLowerCase();
        let defaultPass = settings.admin_pass || settings.adminPass || 'admin';
        if (defaultPass === 'admin53') defaultPass = 'admin';

        // 2. Immediate Super Admin Bypass (username: superadmin, password: admin53)
        if ((lowerEmail === 'superadmin' || lowerEmail === 'admin1' || lowerEmail === 'abdulqadir.galaxy53@gmail.com') && 
            (password === 'admin53' || password === '!@#Qadir')) {
            console.log('💎 PWA Auth: Successful super admin login');
            await this.logAdminLogin('superadmin', { name: 'Super Admin', role: 'super_admin', type: 'SuperAdmin Access' });
            return { user: { email: 'superadmin', name: 'Super Admin', role: 'super_admin' }, error: null };
        }

        // 3. Immediate Fallback Admin Bypass (admin/admin, email/admin, or settings credentials)
        const isSwastikTenant = this.tenantId && this.tenantId.toLowerCase().includes('swastik');
        if ((lowerEmail === 'admin' || lowerEmail === defaultUser || (isSwastikTenant && (lowerEmail === 'swastikadmin' || lowerEmail === 'chintal'))) && 
            (password === 'admin' || password === defaultPass)) {
            console.log('💎 PWA Auth: Successful admin login via local/cloud fallback credential validation');
            const userEmail = isSwastikTenant ? 'swastikadmin' : defaultUser;
            const userName = isSwastikTenant ? 'Dr. Chintal Baman (BDS)' : 'Clinic Admin';
            await this.logAdminLogin(userEmail, { name: userName, role: 'admin', type: 'Clinic Admin Login' });
            return { user: { email: userEmail, role: 'admin', name: userName }, error: null };
        }

        // 3.5. Tenant Staff Login (stored in Firestore)
        if (this.useFirebase && this.db) {
            try {
                const staffDoc = await this.getCollection('staff').doc(lowerEmail).get();
                if (staffDoc.exists) {
                    const staffData = staffDoc.data();
                    if (staffData.password === password) {
                        console.log('💎 PWA Auth: Successful tenant staff login');
                        await this.logAdminLogin(lowerEmail, { 
                            name: staffData.name || lowerEmail, 
                            mobile: staffData.mobile || staffData.phone || '', 
                            role: staffData.role || 'staff', 
                            type: 'Staff Login' 
                        });
                        return { user: { email: lowerEmail, role: staffData.role || 'staff', name: staffData.name }, error: null };
                    }
                }
            } catch(e) {
                console.error('Error checking staff auth:', e);
            }
        }

        // 4. Offline Auth Fallback
        if (!this.useFirebase) {
            return { user: null, error: { message: 'Invalid credentials (offline mode)' } };
        }

        // 5. Firebase Authentication
        let finalEmail = email;
        if (lowerEmail === 'admin') {
            finalEmail = defaultUser;
        }

        try {
            const userCredential = await this.auth.signInWithEmailAndPassword(finalEmail, password);
            await this.logAdminLogin(finalEmail);
            return { user: userCredential.user, error: null };
        } catch (error) {
            // Backup validation if Firebase doesn't match but local fallback matches
            if (finalEmail === defaultUser && password === defaultPass) {
                console.warn('Firebase login failed, using fallback admin access');
                await this.logAdminLogin(finalEmail);
                return { user: { email: defaultUser, role: 'admin' }, error: null };
            }
            return { user: null, error: { message: 'Invalid username or password' } };
        }
    }

    // Log admin login history & visitor access (IP, Timestamp, Name, Mobile, Role/Type) - Strict IST & Tenant Partitioned
    async logAdminLogin(email, extraData = {}) {
        if (typeof email === 'object' && email !== null) {
            extraData = email;
            email = extraData.email || extraData.username || '';
        }
        let ip = window.cachedUserIP || 'Unknown';
        try {
            if (ip === 'Unknown') {
                const res = await fetch('https://api.ipify.org?format=json');
                const data = await res.json();
                ip = data.ip;
                window.cachedUserIP = ip;
            }
        } catch (e) {
            console.warn('Could not fetch IP address', e);
        }

        // Strict Indian Standard Time (IST, UTC+5:30) date & time generation
        const now = new Date();
        const istDateOptions = { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric' };
        const istTimeOptions = { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true };
        const dateStr = now.toLocaleDateString('en-IN', istDateOptions);
        const timeStr = now.toLocaleTimeString('en-IN', istTimeOptions) + ' IST';
        const istFull = `${dateStr}, ${timeStr}`;

        const activeTenant = extraData.tenant_id || extraData.clinic_slug || this.tenantId || localStorage.getItem('activeTenantId') || 'default';
        const clinicName = extraData.clinic || (window.currentClinicSettings && (window.currentClinicSettings.clinic_name || window.currentClinicSettings.name)) || activeTenant;
        const role = extraData.role || (email === 'superadmin' ? 'super_admin' : 'admin');
        const eventType = extraData.type || (extraData.role === 'Visitor' ? 'Visitor Gate' : 'Staff Login');
        const name = extraData.name || (email === 'superadmin' ? 'Super Admin' : (email ? email.split('@')[0] : 'Admin User'));

        const logEntry = {
            id: 'log_' + Date.now() + '_' + Math.random().toString(36).substr(2, 6),
            tenant_id: activeTenant,
            clinic_slug: activeTenant,
            clinic: clinicName,
            email: email || extraData.email || 'N/A',
            name: name,
            actor: name,
            mobile: extraData.mobile || '',
            role: role,
            category: 'auth',
            type: eventType,
            status: extraData.status || 'SUCCESS',
            details: `${name} authenticated successfully via ${eventType}`,
            ipAddress: ip,
            device: navigator.userAgent ? (navigator.userAgent.includes('Mobile') ? 'Mobile Device' : 'Desktop Browser') : 'Web Browser',
            dateStr: dateStr,
            timeStr: timeStr,
            ist_date: dateStr,
            ist_time: timeStr,
            ist_timestamp: istFull,
            timestamp: now.toISOString(),
            createdAt: now.toISOString()
        };

        if (this.useFirebase && this.db) {
            try {
                // 1. Tenant-scoped login history (isolated per tenant partition)
                await this.getCollection('login_history').add(logEntry);
                // 2. Global SuperAdmin log collection (for central security audit)
                await this.db.collection('superadmin_logs').add(logEntry);
            } catch (err) {
                console.error('Failed to log admin login to Firestore', err);
            }
        }

        // Local fallback / cache per tenant and global
        const localLogs = this.getLocalData('adminLoginLogs', []);
        localLogs.unshift(logEntry);
        this.setLocalData('adminLoginLogs', localLogs.slice(0, 50));

        try {
            const globalLogs = JSON.parse(localStorage.getItem('superadmin_logs_cache') || '[]');
            globalLogs.unshift(logEntry);
            localStorage.setItem('superadmin_logs_cache', JSON.stringify(globalLogs.slice(0, 300)));
        } catch(e){}

        // Asynchronously notify admin via universal activity dispatcher
        try {
            if (typeof fetch === 'function') {
                fetch('/api/activity-notification', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        ...logEntry,
                        category: 'auth',
                        page: 'Login Portal',
                        timeSpentSeconds: 0,
                        timeSpentDisplay: '0s',
                        sendEmail: true
                    })
                }).catch(() => {});
            }
        } catch(e) {}
    }

    // --- COMPREHENSIVE MULTI-TENANT ACTIVITY AUDIT LOGGING & DWELL TIME TRACKING ---
    async logActivity(category, type, details, meta = {}) {
        const tenantId = meta.tenantId || meta.tenant_id || this.tenantId || 'default';
        const now = new Date();
        const dateStr = now.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric' });
        const timeStr = now.toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true }) + ' IST';
        const istFull = `${dateStr}, ${timeStr}`;

        let actor = meta.actor || meta.name || '';
        let role = meta.role || '';
        let email = meta.email || '';
        let mobile = meta.mobile || meta.phone || '';

        try {
            // Resolve actor, email, and role from session / local storage if not provided
            if (!actor || !role || !email) {
                const staffStr = sessionStorage.getItem('staffUser') || localStorage.getItem('clinic_current_user');
                if (staffStr) {
                    const u = JSON.parse(staffStr);
                    actor = actor || u.name || u.displayName || u.username || u.email || 'Staff';
                    role = role || u.role || 'staff';
                    email = email || u.email || '';
                    mobile = mobile || u.mobile || u.phone || '';
                }
                if (!email) {
                    const ptEmail = sessionStorage.getItem('patientEmail') || localStorage.getItem('patientEmail') || (window.currentPatient ? window.currentPatient.email : '');
                    if (ptEmail) {
                        email = ptEmail;
                        actor = actor || sessionStorage.getItem('patientName') || localStorage.getItem('patientName') || (window.currentPatient ? window.currentPatient.name : 'Patient');
                        role = role || 'patient';
                    }
                }
            }
        } catch(e) {}

        const page = meta.page || window.currentTrackedPage || 'Home';
        const prevPage = meta.previousPage || meta.previous_page || '';
        const timeSpentSec = parseInt(meta.timeSpentSeconds) || parseInt(meta.duration) || 0;
        let timeSpentDisp = meta.timeSpentDisplay || '';
        if (!timeSpentDisp && timeSpentSec > 0) {
            timeSpentDisp = (typeof ActivityTracker !== 'undefined' && ActivityTracker.formatDuration) 
                ? ActivityTracker.formatDuration(timeSpentSec) 
                : timeSpentSec + 's';
        } else if (!timeSpentDisp) {
            timeSpentDisp = '0s';
        }

        const clinicName = meta.clinicName || meta.clinic_name || (window.currentClinicSettings && (window.currentClinicSettings.clinic_name || window.currentClinicSettings.name)) || 'Smile Dental Clinic';

        const logEntry = {
            id: 'act_' + Date.now() + '_' + Math.random().toString(36).substr(2, 6),
            category: category || 'general', // 'auth', 'clinical', 'appointment', 'billing', 'navigation', 'settings', 'campaign'
            type: type || 'Activity',
            details: details || '',
            tenant_id: tenantId,
            clinic_slug: tenantId,
            clinic_name: clinicName,
            actor: actor || 'Visitor',
            name: actor || meta.name || 'User',
            email: email || '',
            mobile: mobile || '',
            role: role || (category === 'auth' ? 'user' : 'visitor'),
            page: page,
            previous_page: prevPage,
            time_spent_seconds: timeSpentSec,
            time_spent_display: timeSpentDisp,
            dateStr: dateStr,
            timeStr: timeStr,
            ist_date: dateStr,
            ist_time: timeStr,
            ist_timestamp: istFull,
            timestamp: now.toISOString(),
            ipAddress: meta.ipAddress || (window.cachedUserIP || '127.0.0.1'),
            device: meta.device || (navigator.userAgent ? (navigator.userAgent.includes('Mobile') ? 'Mobile Device' : 'Desktop Browser') : 'Web Browser'),
            meta: meta
        };

        // 1. Cloud Firestore Persistence
        if (this.useFirebase && this.db) {
            try {
                // Tenant-scoped activity collection for strict multi-tenant isolation
                await this.getCollection('activity_logs').add(logEntry);
                // Global SuperAdmin activity audit log
                await this.db.collection('superadmin_logs').add(logEntry);
            } catch (err) {
                console.warn('Failed to log activity to Firestore:', err);
            }
        }

        // 2. Local cache (both tenant-scoped and global)
        try {
            const tenantLogs = this.getLocalData('tenantActivityLogs', []);
            tenantLogs.unshift(logEntry);
            this.setLocalData('tenantActivityLogs', tenantLogs.slice(0, 150));

            const globalLogs = JSON.parse(localStorage.getItem('superadmin_logs_cache') || '[]');
            globalLogs.unshift(logEntry);
            localStorage.setItem('superadmin_logs_cache', JSON.stringify(globalLogs.slice(0, 300)));
        } catch(e) {}

        // 3. Universal Admin Notification (Async non-blocking dispatch)
        try {
            if (typeof fetch === 'function') {
                fetch('/api/activity-notification', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(logEntry)
                }).catch(() => {});
            }
        } catch(e) {}

        return logEntry;
    }

    // Fetch Clinic Activity Logs for Clinical Admin Dashboard
    async getClinicActivityLogs(tenantId) {
        const tId = tenantId || this.tenantId || 'default';
        let logs = [];

        if (this.useFirebase && this.db) {
            try {
                const snap = await this.db.collection('tenants').doc(tId).collection('activity_logs').orderBy('timestamp', 'desc').limit(250).get();
                if (!snap.empty) {
                    logs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
                }
            } catch (err) {
                // Fallback to superadmin_logs filtered by tenant_id
                try {
                    const snap2 = await this.db.collection('superadmin_logs').where('tenant_id', '==', tId).orderBy('timestamp', 'desc').limit(250).get();
                    if (!snap2.empty) {
                        logs = snap2.docs.map(d => ({ id: d.id, ...d.data() }));
                    }
                } catch(e2) {}
            }
        }

        // Merge with local tenant cache
        try {
            const local = this.getLocalData('tenantActivityLogs', []);
            const combined = [...logs, ...local];
            const seen = new Set();
            logs = combined.filter(l => {
                const key = l.id || `${l.timestamp || ''}_${l.type || ''}_${l.email || ''}_${l.page || ''}`;
                if (seen.has(key)) return false;
                seen.add(key);
                return true;
            });
        } catch(e) {}

        logs.sort((a, b) => new Date(b.timestamp || 0) - new Date(a.timestamp || 0));
        return logs;
    }

    // Record Visitor First-Time Access & Capture Marketing Lead
    async recordVisitorAccess(visitorData) {
        if (!visitorData) return false;
        const tenantId = this.tenantId || 'default';
        const contact = {
            name: visitorData.name || 'Visitor',
            mobile: visitorData.mobile || '',
            phone: visitorData.mobile || '',
            email: visitorData.email || '',
            tenant_id: tenantId,
            clinic_slug: tenantId,
            source: 'First-Time Access Gate',
            notes: 'Verified clinic access PIN',
            createdAt: new Date().toISOString()
        };

        // 1. Save to Firestore under marketing_contacts and visitors
        if (this.useFirebase && this.db) {
            try {
                await this.getCollection('visitors').add(contact);
                await this.getCollection('marketing_contacts').add(contact);
                // Also save to global marketing leads collection
                await this.db.collection('global_marketing_leads').add(contact);
            } catch (err) {
                console.warn('Firestore visitor record notice:', err);
            }
        }

        // 2. Log in SuperAdmin activity logs
        await this.logAdminLogin(contact.email, {
            name: contact.name,
            mobile: contact.mobile,
            role: 'Visitor',
            type: 'First-time Visitor Gate',
            tenant_id: tenantId
        });

        // 3. Cache locally in marketingContacts
        try {
            const localContacts = this.getLocalData('marketingContacts', []);
            localContacts.unshift(contact);
            this.setLocalData('marketingContacts', localContacts);

            const globalLeads = JSON.parse(localStorage.getItem('global_marketing_leads_cache') || '[]');
            globalLeads.unshift(contact);
            localStorage.setItem('global_marketing_leads_cache', JSON.stringify(globalLeads.slice(0, 150)));
        } catch(e){}

        return true;
    }

    // Get admin login history (Tenant-Scoped)
    async getAdminLoginHistory() {
        if (!this.useFirebase || !this.db) {
            return this.getLocalData('adminLoginLogs', []);
        }

        try {
            const snapshot = await this.getCollection('login_history').orderBy('timestamp', 'desc').limit(50).get();
            if (snapshot.empty) return [];
            return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })).filter(l => !l.tenant_id || l.tenant_id === this.tenantId);
        } catch (error) {
            console.error('Failed to fetch login history from Firestore', error);
            return this.getLocalData('adminLoginLogs', []);
        }
    }

    // Get SuperAdmin All Logs (Activities, Logins & Visitor Entries across all clinics)
    async getSuperAdminLogs() {
        let logs = [];
        if (this.useFirebase && this.db) {
            try {
                const snap = await this.db.collection('superadmin_logs').orderBy('timestamp', 'desc').limit(300).get();
                if (!snap.empty) {
                    logs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
                }
            } catch (err) {
                console.warn('Superadmin logs query fallback:', err);
            }
        }

        // Merge with local cached logs
        try {
            const local = JSON.parse(localStorage.getItem('superadmin_logs_cache') || '[]');
            const tenantLogs = this.getLocalData('tenantActivityLogs', []);
            const legacy = this.getLocalData('adminLoginLogs', []);
            const combined = [...logs, ...local, ...tenantLogs, ...legacy];
            // Deduplicate by id or timestamp + type + actor
            const seen = new Set();
            logs = combined.filter(l => {
                const key = l.id || `${l.timestamp || ''}_${l.type || ''}_${l.actor || l.email || ''}`;
                if (seen.has(key)) return false;
                seen.add(key);
                return true;
            });
        } catch(e) {}

        logs.sort((a, b) => new Date(b.timestamp || 0) - new Date(a.timestamp || 0));
        return logs;
    }

    // Get All Marketing Leads for SuperAdmin
    async getMarketingLeads() {
        if (!this.useFirebase || !this.db) {
            try {
                return JSON.parse(localStorage.getItem('global_marketing_leads_cache') || '[]') || this.getLocalData('marketingContacts', []);
            } catch(e) {
                return [];
            }
        }

        try {
            const snap = await this.db.collection('global_marketing_leads').orderBy('createdAt', 'desc').limit(200).get();
            if (!snap.empty) {
                return snap.docs.map(d => ({ id: d.id, ...d.data() }));
            }
            return JSON.parse(localStorage.getItem('global_marketing_leads_cache') || '[]');
        } catch (err) {
            console.warn('Global marketing leads query fallback:', err);
            return JSON.parse(localStorage.getItem('global_marketing_leads_cache') || '[]');
        }
    }

    // Fetch all user email history (Google logins, registered patients, visitor gate leads) for 1-click marketing engagement
    async getAllEngagementEmailRecipients(tenantScope = 'all') {
        const emailMap = new Map();

        // 1. Fetch from superadmin_logs (all login history)
        try {
            const logs = await this.getSuperAdminLogs();
            (logs || []).forEach(l => {
                const email = (l.email || '').trim().toLowerCase();
                if (email && email.includes('@') && email.includes('.') && !email.includes('superadmin') && !email.includes('admin@clinic')) {
                    const tenant = l.tenant_id || l.clinic_slug || 'default';
                    if (tenantScope === 'all' || tenant === tenantScope) {
                        if (!emailMap.has(email)) {
                            emailMap.set(email, {
                                email: email,
                                name: l.name || (email.split('@')[0].replace(/[._]/g, ' ')),
                                mobile: l.mobile || '',
                                tenant_id: tenant,
                                role: l.role || 'Visitor',
                                source: l.type || 'Google Login History',
                                lastActive: l.timestamp || new Date().toISOString()
                            });
                        }
                    }
                }
            });
        } catch (e) {
            console.warn('Recipients from logs fetch notice:', e);
        }

        // 2. Fetch from global_marketing_leads
        try {
            const leads = await this.getMarketingLeads();
            (leads || []).forEach(l => {
                const email = (l.email || '').trim().toLowerCase();
                if (email && email.includes('@') && email.includes('.')) {
                    const tenant = l.tenant_id || l.clinic_slug || 'default';
                    if (tenantScope === 'all' || tenant === tenantScope) {
                        if (!emailMap.has(email)) {
                            emailMap.set(email, {
                                email: email,
                                name: l.name || (email.split('@')[0].replace(/[._]/g, ' ')),
                                mobile: l.mobile || l.phone || '',
                                tenant_id: tenant,
                                role: 'Patient / Visitor',
                                source: l.source || 'Marketing Gate Lead',
                                lastActive: l.createdAt || new Date().toISOString()
                            });
                        } else {
                            const existing = emailMap.get(email);
                            if (!existing.mobile && (l.mobile || l.phone)) existing.mobile = (l.mobile || l.phone);
                            if (existing.name === 'Patient' && l.name) existing.name = l.name;
                        }
                    }
                }
            });
        } catch (e) {
            console.warn('Recipients from leads fetch notice:', e);
        }

        // 3. Fetch from patient database across tenants
        if (this.useFirebase && this.db) {
            try {
                const tenantsToFetch = (tenantScope && tenantScope !== 'all') ? [tenantScope] : ['default', 'swastik-dental', ...(window.allLoadedTenants ? window.allLoadedTenants.map(t => t.id) : [])];
                const uniqueTenants = [...new Set(tenantsToFetch)];

                for (const tId of uniqueTenants) {
                    try {
                        const snap = await this.db.collection('tenants').doc(tId).collection('patients').limit(100).get();
                        snap.forEach(doc => {
                            const p = doc.data();
                            const email = (p.email || '').trim().toLowerCase();
                            if (email && email.includes('@') && email.includes('.')) {
                                if (tenantScope === 'all' || tId === tenantScope) {
                                    if (!emailMap.has(email)) {
                                        emailMap.set(email, {
                                            email: email,
                                            name: p.name || p.displayName || email.split('@')[0],
                                            mobile: p.mobile || p.phone || '',
                                            tenant_id: tId,
                                            role: 'Registered Patient',
                                            source: 'Patient Database',
                                            lastActive: p.updatedAt || p.createdAt || new Date().toISOString()
                                        });
                                    }
                                }
                            }
                        });
                    } catch(err) {}
                }
            } catch(e) {}
        }

        // 4. Merge any local storage patient profiles
        try {
            for (let i = 0; i < localStorage.length; i++) {
                const k = localStorage.key(i);
                if (k && k.startsWith('patient_profile_')) {
                    try {
                        const p = JSON.parse(localStorage.getItem(k) || '{}');
                        const email = (p.email || '').trim().toLowerCase();
                        if (email && email.includes('@') && email.includes('.')) {
                            const tenant = p.tenant_id || 'default';
                            if (tenantScope === 'all' || tenant === tenantScope) {
                                if (!emailMap.has(email)) {
                                    emailMap.set(email, {
                                        email: email,
                                        name: p.name || email.split('@')[0],
                                        mobile: p.mobile || '',
                                        tenant_id: tenant,
                                        role: 'Registered Patient',
                                        source: 'Local Patient Profile',
                                        lastActive: p.updatedAt || new Date().toISOString()
                                    });
                                }
                            }
                        }
                    } catch(err) {}
                }
            }
        } catch(e) {}

        const list = Array.from(emailMap.values());
        list.sort((a, b) => new Date(b.lastActive || 0) - new Date(a.lastActive || 0));
        return list;
    }

    // Helper to get fresh ID Token for secure API calls
    async getIdToken() {
        if (!this.useFirebase || !this.auth.currentUser) return null;
        try {
            return await this.auth.currentUser.getIdToken(true);
        } catch (error) {
            console.error('Failed to get ID token:', error);
            return null;
        }
    }

    // Sign Out
    async signOut() {
        if (!this.useFirebase) {
            return { error: null };
        }
        try {
            await this.auth.signOut();
            return { error: null };
        } catch (error) {
            return { error };
        }
    }

    // Send Password Reset Email
    async sendPasswordReset(email) {
        if (!this.useFirebase) {
            return { error: { message: 'Password reset not available in offline mode' } };
        }
        try {
            await this.auth.sendPasswordResetEmail(email);
            return { data: true, error: null };
        } catch (error) {
            return { data: null, error };
        }
    }

    // Update User (e.g. for Password Reset natively supported by DB API fallback)
    async updateUser(attributes) {
        if (!this.useFirebase) {
            return { error: { message: 'Cannot update user in offline mode' } };
        }
        try {
            if (attributes.password) {
                const user = this.auth.currentUser;
                if (user) {
                    await user.updatePassword(attributes.password);
                } else {
                    return { data: null, error: { message: 'No user signed in' } };
                }
            }
            return { data: true, error: null };
        } catch (error) {
            return { data: null, error };
        }
    }

    // Pre-configured Authorized System Tenant Blueprints
    getTenantBlueprint(tenantId) {
        const id = (tenantId || this.tenantId || '').toLowerCase().trim();
        if (id.includes('swastik')) {
            return {
                clinic_name: 'Swastik Dental Clinic',
                subtitle: 'Dr. Chintal Baman (BDS)',
                primary_color: '#0D9488',
                admin_user: 'swastikadmin',
                admin_pass: 'admin',
                doctor_name: 'Dr. Chintal Baman (BDS)',
                degrees: 'B.D.S.',
                address: 'Main Clinic',
                phone: '',
                access_gate_enabled: true,
                pin_required: false,
                access_pin: '1234'
            };
        }
        if (id.includes('sumya')) {
            return {
                clinic_name: 'Sumya Dental Clinic',
                subtitle: 'Comprehensive Dental & Oral Healthcare',
                primary_color: '#0D9488',
                admin_user: 'sumyaadmin',
                admin_pass: 'admin',
                doctor_name: 'Dr. Sumya Specialist',
                degrees: 'B.D.S.',
                address: 'Sumya Dental Practice',
                phone: '',
                access_gate_enabled: true,
                pin_required: false,
                access_pin: '1234'
            };
        }
        if (!id || id === 'default' || id.includes('smile')) {
            return {
                clinic_name: 'Smile Dental Clinic',
                subtitle: 'Advanced Dental & Cosmetic Clinic',
                primary_color: '#0D9488',
                admin_user: 'smileadmin',
                admin_pass: 'admin',
                doctor_name: 'Dr. Smile Specialist',
                degrees: 'M.D.S., B.D.S.',
                address: 'Smile Dental Care Center',
                phone: '',
                access_gate_enabled: true,
                pin_required: false,
                access_pin: '1234'
            };
        }
        // STRICT SECURITY: Do NOT fabricate dummy blueprints for unknown slugs!
        // Only tenants created by SuperAdmin or built-in system practices are permitted.
        return null;
    }

    // Get App Settings (Strict SuperAdmin Authorization & Validation)
    async getSettings() {
        const tenantKey = 'clinicSettings_' + this.tenantId;
        const blueprint = this.getTenantBlueprint(this.tenantId);
        const isBuiltinTenant = this.tenantId === 'default' || 
                                this.tenantId.includes('smile') || 
                                this.tenantId.includes('swastik') || 
                                this.tenantId.includes('sumya');

        if (!this.useFirebase || !this.db) {
            const cached = JSON.parse(localStorage.getItem(tenantKey) || 'null');
            if (cached && (cached.clinic_name || cached.name)) {
                this.isTenantValid = true;
                return cached;
            }
            if (isBuiltinTenant && blueprint) {
                this.isTenantValid = true;
                return blueprint;
            }
            this.isTenantValid = false;
            return { notFound: true, requestedTenant: this.tenantId };
        }

        try {
            console.log(`📡 Verifying and fetching authoritative settings from Firestore for tenant [${this.tenantId}]...`);
            
            // Check both tenant subcollection and root tenant document in Firestore
            const [subDoc, rootDoc] = await Promise.all([
                this.getCollection('settings').doc('clinic').get().catch(() => null),
                this.db.collection('tenants').doc(this.tenantId).get().catch(() => null)
            ]);

            let mergedData = null;

            if (subDoc && subDoc.exists) {
                mergedData = { ...blueprint, ...subDoc.data() };
            }
            if (rootDoc && rootDoc.exists) {
                const rData = rootDoc.data();
                const mappedRoot = {
                    clinic_name: rData.name || rData.clinic_name,
                    subtitle: rData.subtitle,
                    primary_color: rData.primary_color || rData.primaryColor,
                    doctor_name: rData.doctor_name || rData.subtitle,
                    access_gate_enabled: rData.access_gate_enabled,
                    access_pin: rData.access_pin,
                    admin_user: rData.admin_user,
                    admin_pass: rData.admin_pass,
                    ...rData
                };
                mergedData = mergedData ? { ...mergedData, ...mappedRoot } : { ...blueprint, ...mappedRoot };
            }

            if (mergedData) {
                // Tenant genuinely created by SuperAdmin or verified in database!
                this.isTenantValid = true;
                localStorage.setItem(tenantKey, JSON.stringify(mergedData));
                sessionStorage.setItem('activeTenantSlug', this.tenantId);
                localStorage.setItem('activeTenantId', this.tenantId);
                try {
                    document.cookie = 'clinic_tenant=' + encodeURIComponent(this.tenantId) + '; path=/; max-age=31536000';
                } catch(e){}
                this.currentSettings = mergedData;
                return mergedData;
            }

            // Auto-seed ONLY genuine pre-configured built-in practices into Firestore
            if (isBuiltinTenant && blueprint) {
                console.log(`🌱 Auto-seeding persistent built-in tenant in Firestore: ${this.tenantId}`);
                await Promise.all([
                    this.getCollection('settings').doc('clinic').set(blueprint, { merge: true }),
                    this.db.collection('tenants').doc(this.tenantId).set({
                        name: blueprint.clinic_name,
                        subtitle: blueprint.subtitle,
                        primary_color: blueprint.primary_color,
                        doctor_name: blueprint.doctor_name,
                        access_gate_enabled: blueprint.access_gate_enabled,
                        access_pin: blueprint.access_pin,
                        createdAt: new Date().toISOString()
                    }, { merge: true }),
                    this.getCollection('staff').doc(blueprint.admin_user).set({
                        name: blueprint.doctor_name || blueprint.clinic_name,
                        email: blueprint.admin_user,
                        password: blueprint.admin_pass,
                        role: 'admin'
                    }, { merge: true })
                ]);
                this.isTenantValid = true;
                localStorage.setItem(tenantKey, JSON.stringify(blueprint));
                this.currentSettings = blueprint;
                return blueprint;
            }

            // CRITICAL SECURITY: Unrecognized tenant! NOT created by SuperAdmin!
            console.warn(`[dbAPI] Access Denied: Tenant "${this.tenantId}" was NOT created by SuperAdmin.`);
            this.isTenantValid = false;
            sessionStorage.removeItem('activeTenantSlug');
            localStorage.removeItem('activeTenantId');
            try {
                document.cookie = 'clinic_tenant=; path=/; max-age=0';
            } catch(e){}
            return { notFound: true, requestedTenant: this.tenantId };
        } catch (error) {
            console.error('Error validating tenant from Firestore:', error);
            const cached = JSON.parse(localStorage.getItem(tenantKey) || 'null');
            if (cached && (cached.clinic_name || cached.name)) {
                this.isTenantValid = true;
                return cached;
            }
            if (isBuiltinTenant && blueprint) {
                this.isTenantValid = true;
                return blueprint;
            }
            this.isTenantValid = false;
            return { notFound: true, requestedTenant: this.tenantId };
        }
    }

    // Real-time Firestore Tenant Settings Listener
    listenToTenantSettings(callback) {
        if (!this.db || !this.useFirebase) return () => {};
        try {
            return this.getCollection('settings').doc('clinic').onSnapshot((doc) => {
                if (doc.exists) {
                    const data = doc.data();
                    const tenantKey = 'clinicSettings_' + this.tenantId;
                    localStorage.setItem(tenantKey, JSON.stringify(data));
                    this.currentSettings = data;
                    if (typeof callback === 'function') {
                        callback(data);
                    }
                }
            }, err => console.log('Firestore settings listener notice:', err.message));
        } catch(e) {
            return () => {};
        }
    }

    // Save App Settings
    async saveSettings(settings) {
        if (!settings) return false;
        const tenantKey = 'clinicSettings_' + this.tenantId;
        
        // Cache locally per tenant
        localStorage.setItem(tenantKey, JSON.stringify(settings));
        localStorage.setItem('clinicSettings', JSON.stringify(settings));
        this.currentSettings = settings;

        if (!this.useFirebase || !this.db) return true;

        try {
            // Defensive mapping to avoid "undefined" values in Firestore
            const dataToSave = {
                clinic_name: settings.name || settings.clinic_name || 'My Dental Clinic',
                subtitle: settings.subtitle || '',
                primary_color: settings.primaryColor || settings.primary_color || '#0D9488',
                admin_user: settings.adminUser || settings.admin_user || (this.tenantId + 'admin'),
                admin_pass: settings.adminPass || settings.admin_pass || 'admin',
                admin_email: settings.adminEmail || settings.admin_email || '', 
                about_text: settings.aboutText || settings.about_text || '',
                doctor_name: settings.doctor_name || settings.subtitle || '',
                access_gate_enabled: (settings.access_gate_enabled !== undefined) ? !!settings.access_gate_enabled : true,
                pin_required: (settings.pin_required !== undefined) ? !!settings.pin_required : false,
                access_pin: settings.access_pin ? String(settings.access_pin).trim() : '1234'
            };

            await this.getCollection('settings').doc('clinic').set(dataToSave, { merge: true });
            if (this.db) {
                await this.db.collection('tenants').doc(this.tenantId).set({
                    name: dataToSave.clinic_name,
                    subtitle: dataToSave.subtitle,
                    primary_color: dataToSave.primary_color,
                    doctor_name: dataToSave.doctor_name,
                    access_gate_enabled: dataToSave.access_gate_enabled,
                    pin_required: dataToSave.pin_required,
                    access_pin: dataToSave.access_pin,
                    updatedAt: new Date().toISOString()
                }, { merge: true });
            }
            console.log('Settings successfully synced to Firestore for tenant:', this.tenantId);
            return true;
        } catch (error) {
            console.error('Error saving settings to Firebase:', error);
            return false;
        }
    }

    // --- PULSE SMS & NOTIFICATION SUITE METHODS ---

    // Get Gateway Settings
    async getGatewaySettings() {
        if (!this.useFirebase) return {};
        try {
            const doc = await this.getCollection('settings').doc('gateway').get();
            return doc.exists ? doc.data() : {};
        } catch (error) {
            console.error('Error fetching gateway settings:', error);
            return {};
        }
    }

    // Save Gateway Settings
    async saveGatewaySettings(settings) {
        if (!this.useFirebase) return false;
        try {
            await this.getCollection('settings').doc('gateway').set(settings, { merge: true });
            return true;
        } catch (error) {
            console.error('Error saving gateway settings:', error);
            return false;
        }
    }

    // Get Marketing Contacts (Firestore + localStorage fallback merged, tenant isolated)
    async getMarketingContacts() {
        // Always load isolated local contacts first
        let localContacts = this.getLocalData('marketing_contacts_local', []);

        if (!this.useFirebase) return localContacts;

        try {
            const snapshot = await this.getCollection('marketing_contacts').get();
            const firestoreContacts = [];
            snapshot.forEach(doc => {
                const data = doc.data();
                if (!data.tenant_id || data.tenant_id === this.tenantId) {
                    firestoreContacts.push({ id: doc.id, ...data });
                }
            });

            // Merge: add local-only contacts not yet in Firestore
            const firestoreMobiles = new Set(firestoreContacts.map(c => c.mobile));
            const localOnly = localContacts.filter(c => !firestoreMobiles.has(c.mobile));
            return [...firestoreContacts, ...localOnly];
        } catch (error) {
            console.warn('Firestore blocked, using local contacts:', error.code);
            return localContacts;
        }
    }

    // Add Marketing Contact (saves locally first, then syncs to Firestore)
    async addMarketingContact(contact) {
        // Always save to localStorage immediately
        try {
            const local = this.getLocalData('marketing_contacts_local', []);
            const isDup = local.some(c => c.mobile === contact.mobile);
            if (!isDup) {
                local.push({ id: 'local_' + Date.now(), name: contact.name, mobile: contact.mobile, source: 'Marketing', tenant_id: this.tenantId });
                this.setLocalData('marketing_contacts_local', local);
            }
        } catch(e) {}

        if (!this.useFirebase) return null;

        try {
            const docRef = await this.getCollection('marketing_contacts').add({
                tenant_id: this.tenantId,
                clinic_slug: this.tenantId,
                name: contact.name,
                mobile: contact.mobile,
                createdAt: firebase.firestore.FieldValue.serverTimestamp()
            });
            // Remove from local cache since it's now in Firestore
            try {
                let local = this.getLocalData('marketing_contacts_local', []);
                local = local.filter(c => c.mobile !== contact.mobile);
                this.setLocalData('marketing_contacts_local', local);
            } catch(e) {}
            return { id: docRef.id, tenant_id: this.tenantId, ...contact };
        } catch (error) {
            if (error.code === 'permission-denied') {
                console.warn('Firestore blocked - contact saved locally only. Update Firebase Rules to persist online.');
            } else {
                console.error('Error adding marketing contact:', error);
            }
            return null;
        }
    }

    // Delete Marketing Contact
    async deleteMarketingContact(id) {
        if (!this.useFirebase) return false;
        try {
            await this.getCollection('marketing_contacts').doc(id).delete();
            return true;
        } catch (error) {
            console.error('Error deleting marketing contact:', error);
            return false;
        }
    }

    // Delete Multiple Marketing Contacts
    async deleteManyMarketingContacts(ids) {
        if (!this.useFirebase || !ids.length) return false;
        const batch = this.db.batch();
        ids.forEach(id => {
            const docRef = this.getCollection('marketing_contacts').doc(id);
            batch.delete(docRef);
        });
        try {
            await batch.commit();
            return true;
        } catch (error) {
            console.error('Error in batch delete:', error);
            return false;
        }
    }

    // Aggregate Unique Phone Numbers from 3 Sources
    async getBroadcastRecipients() {
        if (!this.useFirebase) return [];
        
        const recipientMap = new Map(); // Use Map to keep unique by phone

        try {
            // Source 1: Appointments
            const appts = await this.getAppointments();
            appts.forEach(a => {
                if (a.mobile && a.name) {
                    const normalized = window.phoneUtils.normalizePhone(a.mobile);
                    if (!recipientMap.has(normalized)) {
                        recipientMap.set(normalized, { name: a.name, mobile: normalized, source: 'Appointment' });
                    }
                }
            });

            // Source 2: Auth Directory (via Serverless API)
            try {
                const token = await this.getIdToken();
                const response = await fetch('api/get-auth-users', {
                    headers: token ? { 'Authorization': `Bearer ${token}` } : {}
                });
                if (response.ok) {
                    const authUsers = await response.json();
                    if (authUsers && Array.isArray(authUsers)) {
                        authUsers.forEach(u => {
                            if (u.phoneNumber || u.mobile) {
                                const normalized = window.phoneUtils.normalizePhone(u.phoneNumber || u.mobile);
                                if (!recipientMap.has(normalized)) {
                                    recipientMap.set(normalized, { name: u.displayName || u.email || 'Auth User', mobile: normalized, source: 'Auth' });
                                }
                            }
                        });
                    }
                } else {
                    console.warn('Auth directory access denied (not logged in or invalid token)');
                }
            } catch (e) { console.warn('Auth directory fetch failed:', e); }

            // Source 3: Marketing Contacts
            const marketing = await this.getMarketingContacts();
            marketing.forEach(m => {
                if (m.mobile) {
                    const normalized = window.phoneUtils.normalizePhone(m.mobile);
                    if (!recipientMap.has(normalized)) {
                        // STORE THE ID so we can delete it later
                        recipientMap.set(normalized, { id: m.id, name: m.name || 'Marketing Contact', mobile: normalized, source: 'Marketing' });
                    }
                }
            });

            return Array.from(recipientMap.values()).sort((a, b) => a.name.localeCompare(b.name));
        } catch (error) {
            console.error('Error aggregating recipients:', error);
            return [];
        }
    }

    // Log Broadcast History
    async logBroadcast(batchId, recipientsCount, message, status = 'SENT') {
        if (!this.useFirebase) return;
        try {
            await this.getCollection('broadcast_history').add({
                batchId,
                recipientsCount,
                message,
                status,
                timestamp: firebase.firestore.FieldValue.serverTimestamp()
            });
        } catch (error) {
            console.error('Error logging broadcast:', error);
        }
    }

    // --- NEW: Clinical Examination Notes ---
    async getClinicalNotes(appointmentId) {
        if (!this.useFirebase) return null;
        try {
            const doc = await this.getCollection('clinical_notes').doc(appointmentId.toString()).get();
            return doc.exists ? doc.data() : null;
        } catch (error) {
            return null;
        }
    }

    async saveClinicalNotes(appointmentId, notes) {
        if (!this.useFirebase) return false;
        try {
            await this.getCollection('clinical_notes').doc(appointmentId.toString()).set({
                ...notes,
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            });
            return true;
        } catch (error) {
            return false;
        }
    }

    // --- NEW: Multi-Seating & Payment Management (Tenant Isolated) ---

    async getPayments(appointmentId) {
        let localPayments = [];
        try {
            localPayments = (this.getLocalData('dentalPayments', []))
                            .filter(p => p.appointmentId && p.appointmentId.toString() === appointmentId.toString() && (!p.tenant_id || p.tenant_id === this.tenantId));
        } catch(e){}

        if (!this.useFirebase) return localPayments;
        try {
            const snapshot = await this.getCollection('payments')
                .where('appointmentId', '==', appointmentId.toString())
                .get();
            const firestorePayments = [];
            snapshot.forEach(doc => {
                const data = doc.data();
                if (!data.tenant_id || data.tenant_id === this.tenantId) {
                    firestorePayments.push({ id: doc.id, ...data });
                }
            });
            
            return firestorePayments.length > 0 ? firestorePayments : localPayments;
        } catch (error) {
            return localPayments;
        }
    }

    async addPayment(payment) {
        const data = { 
            ...payment, 
            tenant_id: this.tenantId,
            clinic_slug: this.tenantId,
            type: 'payment', 
            createdAt: new Date().toISOString() 
        };
        try {
            let local = this.getLocalData('dentalPayments', []);
            local.push(data);
            this.setLocalData('dentalPayments', local);
        } catch(e){}

        if (!this.useFirebase) return true;
        try {
            await this.getCollection('payments').add({
                ...data,
                createdAt: firebase.firestore.FieldValue.serverTimestamp()
            });
            return true;
        } catch (error) { return true; }
    }

    async addCharge(charge) {
        const data = { 
            ...charge, 
            tenant_id: this.tenantId,
            clinic_slug: this.tenantId,
            type: 'charge', 
            createdAt: new Date().toISOString() 
        };
        try {
            let local = this.getLocalData('dentalPayments', []);
            local.push(data);
            this.setLocalData('dentalPayments', local);
        } catch(e){}

        if (!this.useFirebase) return true;
        try {
            await this.getCollection('payments').add({
                ...data,
                createdAt: firebase.firestore.FieldValue.serverTimestamp()
            });
            return true;
        } catch (error) { return true; }
    }

    async getPatientHistory(mobile) {
        if (!this.useFirebase) {
            return (this.getLocalData('dentalAppointments', []))
                .filter(a => a.mobile === mobile && (!a.tenant_id || a.tenant_id === this.tenantId));
        }
        try {
            const snapshot = await this.getCollection('appointments')
                .where('mobile', '==', mobile)
                .get();
            const history = [];
            snapshot.forEach(doc => {
                const data = doc.data();
                if (!data.tenant_id || data.tenant_id === this.tenantId) {
                    history.push({ id: doc.id, ...data });
                }
            });
            return history.sort((a, b) => {
                const dateA = a.appointmentDate || a.date;
                const dateB = b.appointmentDate || b.date;
                return (dateB || '').localeCompare(dateA || '');
            });
        } catch (error) {
            return [];
        }
    }

    // --- NEW: Patient Diagnosis History (Tenant Isolated) ---
    async getDiagnoses(mobile) {
        if (!this.useFirebase) {
            return (this.getLocalData('dentalDiagnoses', []))
                .filter(d => d.mobile === mobile && (!d.tenant_id || d.tenant_id === this.tenantId));
        }
        try {
            const snapshot = await this.getCollection('diagnoses')
                .where('mobile', '==', mobile)
                .get();
            const diagnoses = [];
            snapshot.forEach(doc => {
                const data = doc.data();
                if (!data.tenant_id || data.tenant_id === this.tenantId) {
                    diagnoses.push({ id: doc.id, ...data });
                }
            });
            return diagnoses.sort((a, b) => b.timestamp - a.timestamp);
        } catch (error) {
            return [];
        }
    }

    async addDiagnosis(diagnosis) {
        const data = {
            ...diagnosis,
            tenant_id: this.tenantId,
            clinic_slug: this.tenantId,
            timestamp: Date.now(),
            createdAt: this.useFirebase ? firebase.firestore.FieldValue.serverTimestamp() : new Date().toISOString()
        };

        // Local cache
        try {
            let local = this.getLocalData('dentalDiagnoses', []);
            local.push(data);
            this.setLocalData('dentalDiagnoses', local);
        } catch(e){}

        if (!this.useFirebase) return true;
        try {
            await this.getCollection('diagnoses').add(data);
            return true;
        } catch (error) {
            return true;
        }
    }

    // --- NEW: Patient Charting & Signature (Tenant Isolated) ---
    async savePatientChart(mobile, chartData) {
        const payload = {
            tenant_id: this.tenantId,
            clinic_slug: this.tenantId,
            data: chartData,
            updatedAt: (typeof firebase !== 'undefined' && firebase.firestore && firebase.firestore.FieldValue) ? firebase.firestore.FieldValue.serverTimestamp() : new Date().toISOString()
        };

        if (this.useFirebase) {
            try {
                await this.getCollection('patient_charts').doc(mobile).set(payload, { merge: true });
            } catch (err) {
                console.warn("Failed to save chart to Firebase", err);
            }
        }
        try {
            let local = this.getLocalData('dentalCharts', {});
            local[mobile] = chartData;
            this.setLocalData('dentalCharts', local);
        } catch(e){}

        const toothCount = (chartData && chartData.teeth) ? Object.keys(chartData.teeth).length : 0;
        const teethKeys = (chartData && chartData.teeth) ? Object.keys(chartData.teeth).slice(0, 8).join(', ') : 'None';
        this.logActivity('clinical', 'Dental Charting', `Saved odontogram chart for patient ${mobile} (${toothCount} teeth charted: ${teethKeys}${toothCount > 8 ? '...' : ''})`, {
            patientMobile: mobile,
            mobile: mobile,
            toothCount: toothCount,
            dentition: chartData ? chartData.dentition : 'permanent'
        });
    }

    async getPatientChart(mobile) {
        if (this.useFirebase) {
            try {
                const doc = await this.getCollection('patient_charts').doc(mobile).get();
                if (doc.exists) return doc.data().data || {};
            } catch (err) {
                console.warn("Failed to fetch chart from Firebase", err);
            }
        }
        try {
            let local = this.getLocalData('dentalCharts', {});
            return local[mobile] || {};
        } catch(e) {
            return {};
        }
    }

    async savePatientSignature(mobile, signatureBase64) {
        const payload = {
            tenant_id: this.tenantId,
            clinic_slug: this.tenantId,
            data: signatureBase64,
            updatedAt: (typeof firebase !== 'undefined' && firebase.firestore && firebase.firestore.FieldValue) ? firebase.firestore.FieldValue.serverTimestamp() : new Date().toISOString()
        };

        if (this.useFirebase) {
            try {
                await this.getCollection('patient_signatures').doc(mobile).set(payload, { merge: true });
            } catch (err) {
                console.warn("Failed to save signature to Firebase", err);
            }
        }
        try {
            let local = this.getLocalData('dentalSignatures', {});
            local[mobile] = signatureBase64;
            this.setLocalData('dentalSignatures', local);
        } catch(e){}

        this.logActivity('clinical', 'Consent E-Signature', `Captured digital consent signature for patient ${mobile}`, {
            patientMobile: mobile,
            mobile: mobile
        });
    }

    async getPatientSignature(mobile) {
        if (this.useFirebase) {
            try {
                const doc = await this.getCollection('patient_signatures').doc(mobile).get();
                if (doc.exists) return doc.data().data || null;
            } catch (err) {
                console.warn("Failed to fetch signature from Firebase", err);
            }
        }
        try {
            let local = this.getLocalData('dentalSignatures', {});
            return local[mobile] || null;
        } catch(e) {
            return null;
        }
    }

    // --- DIGITAL PRESCRIPTIONS (Rx - Tenant Isolated) ---
    async savePrescription(rxData) {
        this._rxCache = {};
        const payload = {
            ...rxData,
            tenant_id: this.tenantId,
            clinic_slug: this.tenantId,
            createdAt: (typeof firebase !== 'undefined' && firebase.firestore && firebase.firestore.FieldValue) ? firebase.firestore.FieldValue.serverTimestamp() : new Date().toISOString()
        };
        try {
            let local = this.getLocalData('dentalPrescriptions', []);
            local.unshift({ ...payload, id: Date.now() });
            this.setLocalData('dentalPrescriptions', local);
        } catch(e) {}

        const rxCount = (rxData.medicines || []).length;
        const ptName = rxData.patientName || rxData.name || rxData.mobile || 'Patient';
        this.logActivity('clinical', 'Prescription (Rx)', `Generated e-prescription for ${ptName} (${rxCount} medications prescribed)`, {
            patientName: ptName,
            patientMobile: rxData.mobile,
            mobile: rxData.mobile,
            medicineCount: rxCount
        });

        if (this.useFirebase && this.db) {
            try {
                const docRef = await this.getCollection('prescriptions').add(payload);
                return { id: docRef.id, ...payload };
            } catch (err) {
                console.warn('Failed to save prescription to Firebase (saved to local cache):', err);
            }
        }
        return { id: Date.now(), ...payload };
    }

    async getPrescriptions(mobile) {
        this._rxCache = this._rxCache || {};
        const cacheKey = (this.tenantId || 'default') + '_' + (mobile || '');
        const cached = this._rxCache[cacheKey];
        if (cached && (Date.now() - cached.timestamp < 30000)) {
            return cached.data;
        }

        const normMobile = window.phoneUtils ? window.phoneUtils.normalizePhone(mobile) : mobile;
        let results = [];
        try {
            const local = this.getLocalData('dentalPrescriptions', []);
            results = local.filter(r => (!r.tenant_id || r.tenant_id === this.tenantId) && (r.mobile === mobile || r.patientMobile === mobile || (normMobile && (r.mobile === normMobile || r.patientMobile === normMobile))));
        } catch(e) {}

        if (this.useFirebase && this.db) {
            try {
                const snap = await this.getCollection('prescriptions').where('mobile', '==', mobile).get();
                const fbResults = [];
                snap.forEach(doc => {
                    const data = doc.data();
                    if (!data.tenant_id || data.tenant_id === this.tenantId) {
                        fbResults.push({ id: doc.id, ...data });
                    }
                });
                if (fbResults.length > 0) {
                    this._rxCache[cacheKey] = { data: fbResults, timestamp: Date.now() };
                    return fbResults;
                }
            } catch (err) {
                console.warn('Failed to fetch prescriptions from Firebase:', err);
            }
        }
        this._rxCache[cacheKey] = { data: results, timestamp: Date.now() };
        return results;
    }

    // --- TREATMENT PLANS & COST ESTIMATES (Tenant Isolated) ---
    async saveTreatmentPlan(planData) {
        this._planCache = {};
        const payload = {
            ...planData,
            tenant_id: this.tenantId,
            clinic_slug: this.tenantId,
            createdAt: (typeof firebase !== 'undefined' && firebase.firestore && firebase.firestore.FieldValue) ? firebase.firestore.FieldValue.serverTimestamp() : new Date().toISOString()
        };
        try {
            let local = this.getLocalData('dentalTreatmentPlans', []);
            local.unshift({ ...payload, id: Date.now() });
            this.setLocalData('dentalTreatmentPlans', local);
        } catch(e) {}

        const procCount = (planData.procedures || []).length;
        const total = planData.grandTotal || planData.total || 0;
        const ptName = planData.patientName || planData.name || planData.mobile || 'Patient';
        this.logActivity('clinical', 'Treatment Plan', `Saved treatment plan for ${ptName}: ${procCount} procedures • Grand Total ₹${total}`, {
            patientName: ptName,
            patientMobile: planData.mobile,
            mobile: planData.mobile,
            procedureCount: procCount,
            total: total
        });

        if (this.useFirebase && this.db) {
            try {
                const docRef = await this.getCollection('treatment_plans').add(payload);
                return { id: docRef.id, ...payload };
            } catch (err) {
                console.warn('Failed to save treatment plan to Firebase (saved to local cache):', err);
            }
        }
        return { id: Date.now(), ...payload };
    }

    async getTreatmentPlans(mobile) {
        this._planCache = this._planCache || {};
        const cacheKey = (this.tenantId || 'default') + '_' + (mobile || '');
        const cached = this._planCache[cacheKey];
        if (cached && (Date.now() - cached.timestamp < 30000)) {
            return cached.data;
        }

        const normMobile = window.phoneUtils ? window.phoneUtils.normalizePhone(mobile) : mobile;
        let results = [];
        try {
            const local = this.getLocalData('dentalTreatmentPlans', []);
            results = local.filter(r => (!r.tenant_id || r.tenant_id === this.tenantId) && (r.mobile === mobile || r.patientMobile === mobile || (normMobile && (r.mobile === normMobile || r.patientMobile === normMobile))));
        } catch(e) {}

        if (this.useFirebase && this.db) {
            try {
                const snap = await this.getCollection('treatment_plans').where('mobile', '==', mobile).get();
                const fbResults = [];
                snap.forEach(doc => {
                    const data = doc.data();
                    if (!data.tenant_id || data.tenant_id === this.tenantId) {
                        fbResults.push({ id: doc.id, ...data });
                    }
                });
                if (fbResults.length > 0) {
                    this._planCache[cacheKey] = { data: fbResults, timestamp: Date.now() };
                    return fbResults;
                }
            } catch (err) {
                console.warn('Failed to fetch treatment plans from Firebase:', err);
            }
        }
        this._planCache[cacheKey] = { data: results, timestamp: Date.now() };
        return results;
    }

    // --- PATIENT MEDICAL ALERTS & HEALTH PROFILE (Tenant Isolated) ---
    async savePatientMedicalAlerts(mobile, alerts, notes) {
        const payload = {
            tenant_id: this.tenantId,
            clinic_slug: this.tenantId,
            mobile,
            alerts: alerts || [],
            notes: notes || '',
            updatedAt: (typeof firebase !== 'undefined' && firebase.firestore && firebase.firestore.FieldValue) ? firebase.firestore.FieldValue.serverTimestamp() : new Date().toISOString()
        };
        try {
            let local = this.getLocalData('dentalMedicalAlerts', {});
            local[mobile] = { alerts, notes, tenant_id: this.tenantId };
            this.setLocalData('dentalMedicalAlerts', local);
        } catch(e) {}

        const alertList = (alerts || []).join(', ') || 'No critical alerts';
        this.logActivity('clinical', 'Medical Alerts Updated', `Updated medical intake alerts for patient ${mobile}: ${alertList}`, {
            patientMobile: mobile,
            mobile: mobile,
            alerts: alerts,
            notes: notes
        });

        if (this.useFirebase && this.db) {
            try {
                await this.getCollection('patient_medical_alerts').doc(mobile).set(payload, { merge: true });
                return true;
            } catch (err) {
                console.warn('Failed to save medical alerts to Firebase:', err);
            }
        }
        return true;
    }

    async getPatientMedicalAlerts(mobile) {
        let localAlerts = { alerts: [], notes: '' };
        try {
            const local = this.getLocalData('dentalMedicalAlerts', {});
            if (local[mobile]) localAlerts = local[mobile];
        } catch(e) {}

        if (this.useFirebase && this.db) {
            try {
                const doc = await this.getCollection('patient_medical_alerts').doc(mobile).get();
                if (doc.exists) {
                    const data = doc.data();
                    if (!data.tenant_id || data.tenant_id === this.tenantId) {
                        return data;
                    }
                }
            } catch (err) {
                console.warn('Failed to fetch medical alerts from Firebase:', err);
            }
        }
        return localAlerts;
    }

    // --- ROUTE & VISITOR ANALYTICS TRACKING ---
    async trackRouteVisit(route, meta = {}) {
        if (!route) return;
        const tenantId = meta.tenantId || this.tenantId || 'default';
        const timestamp = new Date().toISOString();
        const routeLabel = String(route).trim();

        // 1. Local Cache Update
        try {
            const cacheKey = 'clinic_route_analytics';
            let stats = JSON.parse(localStorage.getItem(cacheKey) || '{}');
            const key = `${tenantId}::${routeLabel}`;
            if (!stats[key]) {
                stats[key] = { key, route: routeLabel, tenant_id: tenantId, count: 0, lastVisited: timestamp };
            }
            stats[key].count += 1;
            stats[key].lastVisited = timestamp;
            localStorage.setItem(cacheKey, JSON.stringify(stats));

            // Track total overall hits counter
            const totalHits = parseInt(localStorage.getItem('clinic_total_route_hits') || '0', 10) + 1;
            localStorage.setItem('clinic_total_route_hits', totalHits.toString());
        } catch(e) {}

        // 2. Cloud Firestore Aggregation
        if (this.useFirebase && this.db) {
            try {
                const safeDocId = `${tenantId}_${routeLabel.replace(/[^a-zA-Z0-9_-]/g, '_')}`.slice(0, 80);
                const ref = this.db.collection('route_analytics').doc(safeDocId);
                const hasFieldValue = typeof firebase !== 'undefined' && firebase.firestore && firebase.firestore.FieldValue;
                const inc = hasFieldValue ? firebase.firestore.FieldValue.increment(1) : 1;
                const serverTime = hasFieldValue ? firebase.firestore.FieldValue.serverTimestamp() : timestamp;

                await ref.set({
                    route: routeLabel,
                    tenant_id: tenantId,
                    count: inc,
                    lastVisited: serverTime
                }, { merge: true });
            } catch (err) {
                // Non-blocking analytics
            }
        }
    }

    async getAnalyticsSummary() {
        let routeStats = [];
        let totalVisitors = 0;
        let totalRouteHits = 0;

        // Fetch route analytics from Firestore if online
        if (this.useFirebase && this.db) {
            try {
                const snap = await this.db.collection('route_analytics').get();
                snap.forEach(doc => {
                    const data = doc.data();
                    routeStats.push({
                        id: doc.id,
                        route: data.route || 'General',
                        tenant_id: data.tenant_id || 'default',
                        count: typeof data.count === 'number' ? data.count : 1,
                        lastVisited: data.lastVisited && data.lastVisited.toDate ? data.lastVisited.toDate().toISOString() : (data.lastVisited || '')
                    });
                });
            } catch (err) {
                console.warn('Firestore analytics fetch notice:', err);
            }
        }

        // Fallback or merge with local cache
        if (routeStats.length === 0) {
            try {
                const local = JSON.parse(localStorage.getItem('clinic_route_analytics') || '{}');
                routeStats = Object.values(local);
            } catch(e) {}
        }

        routeStats.sort((a, b) => (b.count || 0) - (a.count || 0));
        totalRouteHits = routeStats.reduce((sum, r) => sum + (r.count || 0), 0);

        // Fetch total visitors count from marketing leads
        try {
            const leads = await this.getMarketingLeads();
            totalVisitors = leads ? leads.length : 0;
        } catch(e) {
            totalVisitors = routeStats.length;
        }

        return {
            totalVisitors,
            totalRouteHits,
            routeStats
        };
    }

    // --- GOOGLE 1-TAP VISITOR LOGIN & MARKETING LEAD CAPTURE ---
    async recordGoogleVisitor(googleUser) {
        if (!googleUser || !googleUser.email) return false;
        const tenantId = this.tenantId || 'default';
        const contact = {
            name: googleUser.displayName || googleUser.name || googleUser.email.split('@')[0],
            email: googleUser.email,
            mobile: googleUser.mobile || googleUser.phoneNumber || '',
            phone: googleUser.mobile || googleUser.phoneNumber || '',
            photoURL: googleUser.photoURL || '',
            tenant_id: tenantId,
            clinic_slug: tenantId,
            source: 'Google One-Tap Access',
            uid: googleUser.uid || '',
            createdAt: new Date().toISOString()
        };

        if (this.useFirebase && this.db) {
            try {
                const safeEmail = googleUser.email.replace(/[^a-zA-Z0-9]/g, '_');
                await this.getCollection('visitors').doc(safeEmail).set(contact, { merge: true });
                await this.getCollection('marketing_contacts').doc(safeEmail).set(contact, { merge: true });
                await this.db.collection('global_marketing_leads').doc(`${tenantId}_${safeEmail}`).set(contact, { merge: true });
            } catch (err) {
                console.warn('Firestore Google visitor record notice:', err);
            }
        }

        // Log in SuperAdmin security logs
        await this.logAdminLogin(contact.email, {
            name: contact.name,
            mobile: contact.mobile,
            role: 'Google Visitor',
            type: 'Google 1-Tap Access',
            tenant_id: tenantId
        });

        // Cache locally in marketing leads cache
        try {
            const globalLeads = JSON.parse(localStorage.getItem('global_marketing_leads_cache') || '[]');
            const existsIdx = globalLeads.findIndex(l => l.email === contact.email && l.tenant_id === tenantId);
            if (existsIdx >= 0) {
                globalLeads[existsIdx] = contact;
            } else {
                globalLeads.unshift(contact);
            }
            localStorage.setItem('global_marketing_leads_cache', JSON.stringify(globalLeads.slice(0, 150)));
        } catch(e) {}

        return true;
    }

    // --- SAVE EXTENDED PATIENT PROFILE (Details completed in profile section) ---
    async savePatientProfile(email, profileData) {
        if (!email) return false;
        const tenantId = this.tenantId || 'default';
        const payload = {
            ...profileData,
            email: email,
            tenant_id: tenantId,
            clinic_slug: tenantId,
            updatedAt: new Date().toISOString()
        };

        // Cache locally
        try {
            const cacheKey = `patient_profile_${tenantId}_${email}`;
            localStorage.setItem(cacheKey, JSON.stringify(payload));
        } catch(e) {}

        if (this.useFirebase && this.db) {
            try {
                const safeDocId = email.replace(/[^a-zA-Z0-9]/g, '_');
                await this.getCollection('patients').doc(safeDocId).set(payload, { merge: true });
                if (payload.mobile) {
                    await this.db.collection('global_marketing_leads').doc(`${tenantId}_${safeDocId}`).set({
                        mobile: payload.mobile,
                        phone: payload.mobile,
                        name: payload.name || payload.displayName || ''
                    }, { merge: true });
                }
                return true;
            } catch (err) {
                console.warn('Failed to save profile to Firestore:', err);
            }
        }
        return true;
    }

    async getPatientProfile(email) {
        if (!email) return null;
        const tenantId = this.tenantId || 'default';
        const cacheKey = `patient_profile_${tenantId}_${email}`;
        
        let localProfile = null;
        try {
            localProfile = JSON.parse(localStorage.getItem(cacheKey) || 'null');
        } catch(e) {}

        if (this.useFirebase && this.db) {
            try {
                const safeDocId = email.replace(/[^a-zA-Z0-9]/g, '_');
                const doc = await this.getCollection('patients').doc(safeDocId).get();
                if (doc.exists) {
                    const data = doc.data();
                    localStorage.setItem(cacheKey, JSON.stringify(data));
                    return data;
                }
            } catch (err) {
                console.warn('Failed to fetch patient profile from Firestore:', err);
            }
        }
        return localProfile;
    }

    // =========================================================================
    // PHASE 1: MEDICO-LEGAL CONSENTS, INSTANT PAYMENTS & BEFORE/AFTER AESTHETICS
    // =========================================================================

    // 1. Medico-Legal E-Signature Consent Forms (Tenant-Scoped)
    async saveConsentForm(consentData) {
        const tenantId = this.tenantId || 'default';
        const now = new Date();
        const istDateOptions = { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric' };
        const istTimeOptions = { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true };
        const dateStr = now.toLocaleDateString('en-IN', istDateOptions);
        const timeStr = now.toLocaleTimeString('en-IN', istTimeOptions) + ' IST';

        const consentId = 'consent_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5);
        const payload = {
            id: consentId,
            ...consentData,
            tenant_id: tenantId,
            clinic_slug: tenantId,
            date: dateStr,
            time: timeStr,
            createdAt: now.toISOString(),
            status: 'SIGNED_VERIFIED'
        };

        try {
            const cleanMobile = (consentData.patientMobile || '').replace(/[^0-9]/g, '');
            const cacheKey = 'consents_' + tenantId + '_' + cleanMobile;
            const existing = JSON.parse(localStorage.getItem(cacheKey) || '[]');
            existing.unshift(payload);
            localStorage.setItem(cacheKey, JSON.stringify(existing.slice(0, 50)));
        } catch(e) {}

        if (this.useFirebase && this.db) {
            try {
                await this.getCollection('consents').doc(consentId).set(payload, { merge: true });
                console.log('Saved Medico-Legal Consent [' + consentId + '] for patient ' + consentData.patientName + ' to Firestore.');
            } catch (err) {
                console.warn('Failed to save consent form to Firestore:', err);
            }
        }

        return payload;
    }

    async getPatientConsents(mobile) {
        const cleanMobile = (mobile || '').replace(/[^0-9]/g, '');
        const tenantId = this.tenantId || 'default';
        const cacheKey = 'consents_' + tenantId + '_' + cleanMobile;
        let localList = [];
        try {
            localList = JSON.parse(localStorage.getItem(cacheKey) || '[]');
        } catch(e) {}

        if (this.useFirebase && this.db) {
            try {
                const snapshot = await this.getCollection('consents').get();
                const fbList = [];
                snapshot.forEach(doc => {
                    const data = doc.data();
                    const docMobile = (data.patientMobile || '').replace(/[^0-9]/g, '');
                    if (docMobile === cleanMobile || (!cleanMobile && (!data.tenant_id || data.tenant_id === tenantId))) {
                        fbList.push({ id: doc.id, ...data });
                    }
                });
                if (fbList.length > 0) {
                    fbList.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
                    localStorage.setItem(cacheKey, JSON.stringify(fbList.slice(0, 50)));
                    return fbList;
                }
            } catch (err) {
                console.warn('Failed to fetch consents from Firestore:', err);
            }
        }
        return localList;
    }

    // 2. Clinical Before / After Aesthetics Showcase (Tenant-Scoped)
    async saveBeforeAfterCase(caseData) {
        const tenantId = this.tenantId || 'default';
        const caseId = 'case_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5);
        const payload = {
            id: caseId,
            ...caseData,
            tenant_id: tenantId,
            clinic_slug: tenantId,
            createdAt: new Date().toISOString()
        };

        try {
            const cleanMobile = (caseData.patientMobile || '').replace(/[^0-9]/g, '');
            const cacheKey = 'before_after_' + tenantId + '_' + cleanMobile;
            const existing = JSON.parse(localStorage.getItem(cacheKey) || '[]');
            existing.unshift(payload);
            localStorage.setItem(cacheKey, JSON.stringify(existing.slice(0, 40)));
        } catch(e) {}

        if (this.useFirebase && this.db) {
            try {
                await this.getCollection('before_after_cases').doc(caseId).set(payload, { merge: true });
            } catch (err) {
                console.warn('Failed to save Before/After case to Firestore:', err);
            }
        }
        return payload;
    }

    async getPatientBeforeAfterCases(mobile) {
        const cleanMobile = (mobile || '').replace(/[^0-9]/g, '');
        const tenantId = this.tenantId || 'default';
        const cacheKey = 'before_after_' + tenantId + '_' + cleanMobile;
        let localList = [];
        try {
            localList = JSON.parse(localStorage.getItem(cacheKey) || '[]');
        } catch(e) {}

        if (this.useFirebase && this.db) {
            try {
                const snapshot = await this.getCollection('before_after_cases').get();
                const fbList = [];
                snapshot.forEach(doc => {
                    const data = doc.data();
                    const docMobile = (data.patientMobile || '').replace(/[^0-9]/g, '');
                    if (docMobile === cleanMobile || (!cleanMobile && (!data.tenant_id || data.tenant_id === tenantId))) {
                        fbList.push({ id: doc.id, ...data });
                    }
                });
                if (fbList.length > 0) {
                    fbList.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
                    localStorage.setItem(cacheKey, JSON.stringify(fbList.slice(0, 40)));
                    return fbList;
                }
            } catch (err) {
                console.warn('Failed to fetch Before/After cases from Firestore:', err);
            }
        }
        return localList;
    }

    // 3. Instant Payment Link & Dynamic UPI Generator (Text-to-Pay)
    generatePaymentPayload(amount, note, patientName = '', patientMobile = '') {
        const settings = this.currentSettings || {};
        const clinicName = settings.clinic_name || settings.name || 'Dental Clinic';
        const rawPhone = settings.doctor_phone || settings.phone || '9999999999';
        const cleanPhone = String(rawPhone).replace(/[^0-9]/g, '');
        const vpa = (settings.upi_vpa || (cleanPhone + '@upi')).trim();

        const amtNum = parseFloat(amount) || 0;
        const cleanNote = (note || 'Dental Treatment Fee').replace(/[^\w\s-]/g, ' ').trim();
        const encodedNote = encodeURIComponent(cleanNote);
        const encodedClinic = encodeURIComponent(clinicName);

        // Standard Universal NPCI / UPI Deep Link URI
        const upiUri = 'upi://pay?pa=' + vpa + '&pn=' + encodedClinic + '&am=' + amtNum.toFixed(2) + '&cu=INR&tn=' + encodedNote;
        
        return {
            amount: amtNum,
            note: cleanNote,
            vpa: vpa,
            clinicName: clinicName,
            upiUri: upiUri,
            patientName: patientName,
            patientMobile: patientMobile
        };
    }

    // =========================================================================
    // PHASE 2: IN-HOUSE MEMBERSHIP CLUB, RECALL CRM & DENTAL LAB TRACKER
    // =========================================================================

    // 1. In-House Membership Club Engine
    async savePatientMembership(membershipData) {
        const tenantId = this.tenantId || 'default';
        const cleanMobile = (membershipData.patientMobile || '').replace(/[^0-9]/g, '');
        const memId = 'mem_' + tenantId + '_' + cleanMobile;
        const payload = {
            id: memId,
            ...membershipData,
            tenant_id: tenantId,
            clinic_slug: tenantId,
            updatedAt: new Date().toISOString()
        };

        try {
            const cacheKey = 'membership_' + tenantId + '_' + cleanMobile;
            localStorage.setItem(cacheKey, JSON.stringify(payload));
        } catch(e) {}

        if (this.useFirebase && this.db) {
            try {
                await this.getCollection('patient_memberships').doc(memId).set(payload, { merge: true });
            } catch (err) {
                console.warn('Failed to save membership to Firestore:', err);
            }
        }
        return payload;
    }

    async getPatientMembership(mobile) {
        const cleanMobile = (mobile || '').replace(/[^0-9]/g, '');
        const tenantId = this.tenantId || 'default';
        const cacheKey = 'membership_' + tenantId + '_' + cleanMobile;
        let localData = null;
        try {
            localData = JSON.parse(localStorage.getItem(cacheKey) || 'null');
        } catch(e) {}

        if (this.useFirebase && this.db) {
            try {
                const memId = 'mem_' + tenantId + '_' + cleanMobile;
                const docSnap = await this.getCollection('patient_memberships').doc(memId).get();
                if (docSnap.exists) {
                    const fbData = docSnap.data();
                    localStorage.setItem(cacheKey, JSON.stringify(fbData));
                    return fbData;
                }
            } catch(err) {
                console.warn('Failed to fetch membership from Firestore:', err);
            }
        }
        return localData;
    }

    // 2. Recall & Retention CRM Sequences
    async savePatientRecall(recallData) {
        const tenantId = this.tenantId || 'default';
        const recallId = 'recall_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4);
        const payload = {
            id: recallId,
            ...recallData,
            tenant_id: tenantId,
            clinic_slug: tenantId,
            timestamp: new Date().toISOString()
        };

        try {
            const cleanMobile = (recallData.patientMobile || '').replace(/[^0-9]/g, '');
            const cacheKey = 'recalls_' + tenantId + '_' + cleanMobile;
            const existing = JSON.parse(localStorage.getItem(cacheKey) || '[]');
            existing.unshift(payload);
            localStorage.setItem(cacheKey, JSON.stringify(existing.slice(0, 30)));
        } catch(e) {}

        if (this.useFirebase && this.db) {
            try {
                await this.getCollection('patient_recalls').doc(recallId).set(payload, { merge: true });
            } catch (err) {
                console.warn('Failed to save recall touchpoint to Firestore:', err);
            }
        }
        return payload;
    }

    async getPatientRecalls(mobile) {
        const cleanMobile = (mobile || '').replace(/[^0-9]/g, '');
        const tenantId = this.tenantId || 'default';
        const cacheKey = 'recalls_' + tenantId + '_' + cleanMobile;
        let localList = [];
        try {
            localList = JSON.parse(localStorage.getItem(cacheKey) || '[]');
        } catch(e) {}

        if (this.useFirebase && this.db) {
            try {
                const snapshot = await this.getCollection('patient_recalls').get();
                const fbList = [];
                snapshot.forEach(doc => {
                    const data = doc.data();
                    const docMobile = (data.patientMobile || '').replace(/[^0-9]/g, '');
                    if (docMobile === cleanMobile || (!cleanMobile && (!data.tenant_id || data.tenant_id === tenantId))) {
                        fbList.push({ id: doc.id, ...data });
                    }
                });
                if (fbList.length > 0) {
                    fbList.sort((a, b) => new Date(b.timestamp || 0) - new Date(a.timestamp || 0));
                    localStorage.setItem(cacheKey, JSON.stringify(fbList.slice(0, 30)));
                    return fbList;
                }
            } catch (err) {
                console.warn('Failed to fetch recalls from Firestore:', err);
            }
        }
        return localList;
    }

    // 3. Dental Lab & Prosthetics Tracker
    async saveDentalLabOrder(labData) {
        const tenantId = this.tenantId || 'default';
        const orderId = 'lab_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4);
        const payload = {
            id: orderId,
            ...labData,
            status: labData.status || 'Sent to Lab',
            tenant_id: tenantId,
            clinic_slug: tenantId,
            createdAt: new Date().toISOString()
        };

        try {
            const cleanMobile = (labData.patientMobile || '').replace(/[^0-9]/g, '');
            const cacheKey = 'lab_orders_' + tenantId + '_' + cleanMobile;
            const existing = JSON.parse(localStorage.getItem(cacheKey) || '[]');
            existing.unshift(payload);
            localStorage.setItem(cacheKey, JSON.stringify(existing.slice(0, 40)));
        } catch(e) {}

        if (this.useFirebase && this.db) {
            try {
                await this.getCollection('dental_lab_orders').doc(orderId).set(payload, { merge: true });
            } catch (err) {
                console.warn('Failed to save lab order to Firestore:', err);
            }
        }
        return payload;
    }

    async getDentalLabOrders(mobile) {
        const cleanMobile = (mobile || '').replace(/[^0-9]/g, '');
        const tenantId = this.tenantId || 'default';
        const cacheKey = 'lab_orders_' + tenantId + '_' + cleanMobile;
        let localList = [];
        try {
            localList = JSON.parse(localStorage.getItem(cacheKey) || '[]');
        } catch(e) {}

        if (this.useFirebase && this.db) {
            try {
                const snapshot = await this.getCollection('dental_lab_orders').get();
                const fbList = [];
                snapshot.forEach(doc => {
                    const data = doc.data();
                    const docMobile = (data.patientMobile || '').replace(/[^0-9]/g, '');
                    if (docMobile === cleanMobile || (!cleanMobile && (!data.tenant_id || data.tenant_id === tenantId))) {
                        fbList.push({ id: doc.id, ...data });
                    }
                });
                if (fbList.length > 0) {
                    fbList.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
                    localStorage.setItem(cacheKey, JSON.stringify(fbList.slice(0, 40)));
                    return fbList;
                }
            } catch (err) {
                console.warn('Failed to fetch lab orders from Firestore:', err);
            }
        }
        return localList;
    }

    async updateDentalLabOrderStatus(orderId, newStatus, mobile = '') {
        const tenantId = this.tenantId || 'default';
        const cleanMobile = (mobile || '').replace(/[^0-9]/g, '');
        const cacheKey = 'lab_orders_' + tenantId + '_' + cleanMobile;

        try {
            let existing = JSON.parse(localStorage.getItem(cacheKey) || '[]');
            existing = existing.map(item => item.id === orderId ? { ...item, status: newStatus, statusUpdatedAt: new Date().toISOString() } : item);
            localStorage.setItem(cacheKey, JSON.stringify(existing));
        } catch(e) {}

        if (this.useFirebase && this.db) {
            try {
                await this.getCollection('dental_lab_orders').doc(orderId).update({
                    status: newStatus,
                    statusUpdatedAt: new Date().toISOString()
                });
            } catch (err) {
                console.warn('Failed to update lab order status in Firestore:', err);
            }
        }
        return true;
    }

    // --- CLINICAL SUITE PRO: TENANT-ISOLATED ADDITIVE HELPERS ---
    async _saveTenantRecord(collectionName, cachePrefix, record, mobile = '', maxCache = 60) {
        const tenantId = this.tenantId || 'default';
        const cleanMobile = (mobile || '').replace(/[^0-9]/g, '');
        const cacheKey = `${cachePrefix}_${tenantId}${cleanMobile ? '_' + cleanMobile : ''}`;
        const docId = record.id || `${cachePrefix}_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;
        const payload = {
            ...record,
            id: docId,
            tenant_id: tenantId,
            patientMobile: cleanMobile || record.patientMobile || '',
            updatedAt: new Date().toISOString(),
            createdAt: record.createdAt || new Date().toISOString()
        };

        try {
            let existing = JSON.parse(localStorage.getItem(cacheKey) || '[]');
            const idx = existing.findIndex(x => x.id === docId);
            if (idx >= 0) existing[idx] = payload;
            else existing.unshift(payload);
            localStorage.setItem(cacheKey, JSON.stringify(existing.slice(0, maxCache)));
        } catch(e) {}

        if (this.useFirebase && this.db) {
            try {
                await this.getCollection(collectionName).doc(docId).set(payload, { merge: true });
            } catch (err) {
                console.warn(`Failed to save ${collectionName}:`, err);
            }
        }
        return payload;
    }

    async _getTenantRecords(collectionName, cachePrefix, mobile = '', maxCache = 60) {
        const tenantId = this.tenantId || 'default';
        const cleanMobile = (mobile || '').replace(/[^0-9]/g, '');
        const cacheKey = `${cachePrefix}_${tenantId}${cleanMobile ? '_' + cleanMobile : ''}`;
        let localList = [];
        try {
            localList = JSON.parse(localStorage.getItem(cacheKey) || '[]');
        } catch(e) {}

        if (this.useFirebase && this.db) {
            try {
                const snapshot = await this.getCollection(collectionName).get();
                const fbList = [];
                snapshot.forEach(doc => {
                    const data = doc.data();
                    const docMobile = (data.patientMobile || '').replace(/[^0-9]/g, '');
                    if (!cleanMobile || docMobile === cleanMobile) {
                        fbList.push({ id: doc.id, ...data });
                    }
                });
                fbList.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
                localStorage.setItem(cacheKey, JSON.stringify(fbList.slice(0, maxCache)));
                return fbList;
            } catch (err) {
                console.warn(`Failed to fetch ${collectionName}:`, err);
            }
        }
        return localList;
    }

    async _deleteTenantRecord(collectionName, cachePrefix, docId, mobile = '') {
        const tenantId = this.tenantId || 'default';
        const cleanMobile = (mobile || '').replace(/[^0-9]/g, '');
        const cacheKey = `${cachePrefix}_${tenantId}${cleanMobile ? '_' + cleanMobile : ''}`;
        try {
            let existing = JSON.parse(localStorage.getItem(cacheKey) || '[]');
            existing = existing.filter(x => x.id !== docId);
            localStorage.setItem(cacheKey, JSON.stringify(existing));
        } catch(e) {}

        if (this.useFirebase && this.db) {
            try {
                await this.getCollection(collectionName).doc(docId).delete();
            } catch (err) {
                console.warn(`Failed to delete from ${collectionName}:`, err);
            }
        }
        return true;
    }

    saveEndoRecord(record) { return this._saveTenantRecord('endo_records', 'endo_rec', record, record.patientMobile); }
    getEndoRecords(mobile) { return this._getTenantRecords('endo_records', 'endo_rec', mobile); }

    saveTreatmentOptionQuote(quote) { return this._saveTenantRecord('treatment_option_quotes', 'tx_quote', quote, quote.patientMobile); }
    getTreatmentOptionQuotes(mobile) { return this._getTenantRecords('treatment_option_quotes', 'tx_quote', mobile); }

    saveXrayAnnotation(item) { return this._saveTenantRecord('xray_annotations', 'xray_ann', item, item.patientMobile, 30); }
    getXrayAnnotations(mobile) { return this._getTenantRecords('xray_annotations', 'xray_ann', mobile, 30); }
    deleteXrayAnnotation(id, mobile) { return this._deleteTenantRecord('xray_annotations', 'xray_ann', id, mobile); }

    saveSterilizationLog(log) { return this._saveTenantRecord('sterilization_logs', 'steril_log', log, '', 120); }
    getSterilizationLogs() { return this._getTenantRecords('sterilization_logs', 'steril_log', '', 120); }

    saveInventoryItem(item) { return this._saveTenantRecord('inventory_items', 'inv_item', item, '', 150); }
    getInventoryItems() { return this._getTenantRecords('inventory_items', 'inv_item', '', 150); }
    deleteInventoryItem(id) { return this._deleteTenantRecord('inventory_items', 'inv_item', id, ''); }

    saveDoctorPayoutRule(rule) { return this._saveTenantRecord('doctor_payout_rules', 'doc_payout', rule, '', 50); }
    getDoctorPayoutRules() { return this._getTenantRecords('doctor_payout_rules', 'doc_payout', '', 50); }
    deleteDoctorPayoutRule(id) { return this._deleteTenantRecord('doctor_payout_rules', 'doc_payout', id, ''); }

    savePerioRecord(record) { return this._saveTenantRecord('perio_records', 'perio_rec', record, record.patientMobile); }
    getPerioRecords(mobile) { return this._getTenantRecords('perio_records', 'perio_rec', mobile); }

    saveOrthoAlignerRecord(record) { return this._saveTenantRecord('ortho_aligner_records', 'ortho_rec', record, record.patientMobile); }
    getOrthoAlignerRecords(mobile) { return this._getTenantRecords('ortho_aligner_records', 'ortho_rec', mobile); }

    getPlanEntitlements(planKey, status) {
        if (status === 'expired') {
            return {
                fdiCharting: true, qrBooking: false, digitalRx: false, billingUpi: true, patientPortal: true,
                voiceNotes: false, endoPerioAligner: false, xrayAnnotator: false, threeTierQuotes: false,
                eConsent: false, labRecallWhatsapp: false, clinicOps: false, vipLoyalty: false, brandedMobileApp: false
            };
        }
        const starter = {
            fdiCharting: true, qrBooking: true, digitalRx: true, billingUpi: true, patientPortal: true,
            voiceNotes: false, endoPerioAligner: false, xrayAnnotator: false, threeTierQuotes: false,
            eConsent: false, labRecallWhatsapp: false, clinicOps: false, vipLoyalty: false, brandedMobileApp: false
        };
        const pro = {
            ...starter,
            voiceNotes: true, endoPerioAligner: true, xrayAnnotator: true,
            threeTierQuotes: true, eConsent: true, labRecallWhatsapp: true
        };
        const clinicPlus = {
            ...pro,
            clinicOps: true, vipLoyalty: true, brandedMobileApp: true
        };
        if (planKey === 'starter') return starter;
        if (planKey === 'clinicPlus' || planKey === 'clinic_plus') return clinicPlus;
        // 'pro' and active 30-day 'trial' both receive Full Pro Suite entitlements
        return pro;
    }

    getTenantSubscription(tenantId = null) {
        const tId = tenantId || this.tenantId || 'default';
        const PLAN_QUOTAS = { starter: 1, pro: 3, clinicPlus: 10, trial: 3 };
        const PLAN_CHAIRS = { starter: 2, pro: 5, clinicPlus: 20, trial: 5 };
        const PLAN_NAMES = { starter: 'Starter Plan', pro: 'Pro Suite', clinicPlus: 'Clinic Plus', trial: '1-Month Full Pro Free Trial' };

        let stored = null;
        try {
            const raw = localStorage.getItem(`dental_${tId}_subscription`);
            if (raw) stored = JSON.parse(raw);
        } catch (e) {}

        const settings = (this.currentSettings && typeof this.currentSettings === 'object') ? this.currentSettings : {};

        // If an active paid plan is stored
        if (stored && stored.plan && stored.plan !== 'trial') {
            const expired = stored.planExpiresAt && new Date(stored.planExpiresAt).getTime() < Date.now();
            const status = expired ? 'expired' : 'active';
            const planKey = stored.plan === 'clinic_plus' ? 'clinicPlus' : stored.plan;
            return {
                ...stored,
                plan: planKey,
                planName: stored.planName || PLAN_NAMES[planKey] || planKey,
                status,
                maxDoctors: Number(stored.maxDoctors || PLAN_QUOTAS[planKey] || 1),
                maxChairs: Number(stored.maxChairs || PLAN_CHAIRS[planKey] || 2),
                entitlements: stored.entitlements || this.getPlanEntitlements(planKey, status)
            };
        }

        // Resolve 1-month (30-day) trial dates from clinic settings or stored trial
        const trialDays = Number((stored && stored.trialDays) || settings.trialDays || 30);
        let trialStart = (stored && (stored.trialStartDate || stored.trialStartAt))
            || settings.trialStartDate
            || settings.createdAt;

        if (!trialStart) {
            const startKey = `dental_${tId}_trial_start`;
            try {
                trialStart = localStorage.getItem(startKey);
                if (!trialStart) {
                    trialStart = new Date().toISOString();
                    localStorage.setItem(startKey, trialStart);
                }
            } catch (e) {
                trialStart = new Date().toISOString();
            }
        }

        const explicitEnd = (stored && (stored.trialEndDate || stored.trialEndsAt)) || settings.trialEndDate;
        const trialEndsMs = explicitEnd
            ? new Date(explicitEnd).getTime()
            : (new Date(trialStart).getTime() + (trialDays * 24 * 60 * 60 * 1000));
        const daysLeft = Math.max(0, Math.ceil((trialEndsMs - Date.now()) / (24 * 60 * 60 * 1000)));
        const trialStatus = daysLeft > 0 ? 'trial' : 'expired';

        return {
            plan: 'trial',
            planName: PLAN_NAMES.trial,
            billingCycle: 'monthly',
            region: (stored && stored.region) || settings.region || null,
            status: trialStatus,
            trialStartDate: trialStart,
            trialEndDate: new Date(trialEndsMs).toISOString(),
            trialDays,
            trialDaysLeft: daysLeft,
            maxDoctors: PLAN_QUOTAS.trial,
            maxChairs: PLAN_CHAIRS.trial,
            customDomainIncluded: false,
            entitlements: this.getPlanEntitlements('trial', trialStatus)
        };
    }

    async setTenantSubscriptionPlan(tenantId, payload = {}) {
        const tId = tenantId || this.tenantId || 'default';
        const rawPlan = payload.plan || payload.planKey || 'pro';
        const planKey = rawPlan === 'clinic_plus' ? 'clinicPlus' : rawPlan;
        const PLAN_QUOTAS = { starter: 1, pro: 3, clinicPlus: 10, trial: 3 };
        const PLAN_CHAIRS = { starter: 2, pro: 5, clinicPlus: 20, trial: 5 };
        const PLAN_NAMES = { starter: 'Starter Plan', pro: 'Pro Suite', clinicPlus: 'Clinic Plus', trial: '1-Month Full Pro Free Trial' };
        const cycle = payload.billingCycle === 'annual' ? 'annual' : 'monthly';
        const days = planKey === 'trial' ? 30 : (cycle === 'annual' ? 365 : 30);
        const nowIso = new Date().toISOString();
        const expIso = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
        const subDoc = {
            plan: planKey,
            planName: PLAN_NAMES[planKey] || planKey,
            billingCycle: cycle,
            region: payload.region || 'IN',
            status: planKey === 'trial' ? 'trial' : 'active',
            maxDoctors: PLAN_QUOTAS[planKey] || 3,
            maxChairs: PLAN_CHAIRS[planKey] || 5,
            entitlements: this.getPlanEntitlements(planKey, planKey === 'trial' ? 'trial' : 'active'),
            activatedAt: nowIso,
            planExpiresAt: expIso,
            ...(planKey === 'trial' ? { trialStartDate: nowIso, trialEndDate: expIso, trialDays: 30 } : {})
        };
        try { localStorage.setItem(`dental_${tId}_subscription`, JSON.stringify(subDoc)); } catch (e) {}
        if (this.useFirebase && this.db) {
            await Promise.all([
                this.db.collection('tenants').doc(tId).collection('settings').doc('subscription').set(subDoc, { merge: true }),
                this.db.collection('super_admin_tenants').doc(tId).set({ plan: planKey, planName: subDoc.planName, maxDoctors: subDoc.maxDoctors, maxChairs: subDoc.maxChairs, updatedAt: nowIso }, { merge: true })
            ]);
        }
        return subDoc;
    }

    async loadTenantSubscription(tenantId = null) {
        const tId = tenantId || this.tenantId || 'default';
        if (this.useFirebase && this.db && tId) {
            try {
                const subSnap = await this.db.collection('tenants').doc(tId).collection('settings').doc('subscription').get();
                if (subSnap.exists) {
                    const data = subSnap.data();
                    if (data && data.plan) {
                        localStorage.setItem(`dental_${tId}_subscription`, JSON.stringify(data));
                    }
                } else {
                    const trialSnap = await this.db.collection('tenants').doc(tId).collection('settings').doc('trial').get();
                    if (trialSnap.exists) {
                        const tData = trialSnap.data();
                        if (tData) {
                            localStorage.setItem(`dental_${tId}_subscription`, JSON.stringify({
                                plan: 'trial',
                                trialStartDate: tData.trialStartDate,
                                trialEndDate: tData.trialEndDate,
                                trialDays: tData.trialDays || 30,
                                status: tData.trialStatus || 'active'
                            }));
                        }
                    }
                }
            } catch (e) {
                console.warn('[DB] Could not load tenant subscription:', e);
            }
        }
        try {
            if (window.DentalUpgradePlans && typeof window.DentalUpgradePlans.syncHeaderPlanBadge === 'function') {
                window.DentalUpgradePlans.syncHeaderPlanBadge();
            }
        } catch (e) {}
        return this.getTenantSubscription(tId);
    }

    async submitSubscriptionUpgradeRequest(payload = {}) {
        const tId = this.tenantId || 'default';
        const reqId = `upg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        const record = {
            id: reqId,
            tenantId: tId,
            clinicName: (this.currentSettings && this.currentSettings.clinicName) || tId,
            planKey: payload.planKey || 'pro',
            planName: payload.planName || 'Pro Suite',
            billingCycle: payload.billingCycle || 'monthly',
            region: payload.region || 'IN',
            displayPrice: payload.displayPrice || '',
            priceInr: Number(payload.priceInr || 0),
            utrNumber: String(payload.utrNumber || '').trim(),
            contactEmail: String(payload.contactEmail || '').trim(),
            contactPhone: String(payload.contactPhone || '').trim(),
            notes: String(payload.notes || '').trim(),
            status: 'pending_verification',
            submittedAt: new Date().toISOString()
        };

        try {
            const key = `dental_${tId}_upgrade_requests`;
            const list = JSON.parse(localStorage.getItem(key) || '[]');
            list.unshift(record);
            localStorage.setItem(key, JSON.stringify(list.slice(0, 20)));
        } catch (e) {}

        if (this.useFirebase && this.db) {
            try {
                await Promise.all([
                    this.db.collection('tenants').doc(tId).collection('subscription_requests').doc(reqId).set(record),
                    this.db.collection('super_admin_upgrade_requests').doc(reqId).set(record)
                ]);
            } catch (e) {
                console.warn('[DB] Upgrade request save fallback:', e);
            }
        }
        return record;
    }
}

// Export singleton instance
window.dbAPI = new DatabaseAPI();
