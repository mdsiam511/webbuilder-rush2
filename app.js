// Firebase Module Imports via CDN
const fbCDN = "https://www.gstatic.com/firebasejs/10.12.0/";
const { initializeApp } = await import(fbCDN + "firebase-app.js");
const { getAuth, GoogleAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult, signOut, onAuthStateChanged } = await import(fbCDN + "firebase-auth.js");
const { getFirestore, doc, getDoc, setDoc, updateDoc, collection, addDoc, getDocs } = await import(fbCDN + "firebase-firestore.js");

// Firebase Configuration
const firebaseConfig = {
    apiKey: "AIzaSyCIiYS8DX-4h_oxF06rcAGAmxnoKctV84c",
    authDomain: "webbuilder-rush.firebaseapp.com",
    projectId: "webbuilder-rush",
    storageBucket: "webbuilder-rush.firebasestorage.app",
    messagingSenderId: "257941171309",
    appId: "1:257941171309:web:55babcbea655db7e526364"
};

const ADMIN_EMAIL = "mdsiam511h@gmail.com";

// Initialize Firebase
let app, auth, db, provider;
try {
    app = initializeApp(firebaseConfig);
    auth = getAuth(app);
    db = getFirestore(app);
    provider = new GoogleAuthProvider();
} catch (e) {
    console.warn("Firebase Init notice:", e);
}

// Global State
let currentUser = null;
let userData = { isPro: false, dailyCount: 0, lastDate: "" };
let generatedHTML = "";
let customApiKey = localStorage.getItem("custom_gemini_key") || "";

const getTodayStr = () => new Date().toISOString().split("T")[0];

// Load Local Fallback Data
function loadLocalData() {
    const today = getTodayStr();
    const localPro = localStorage.getItem("rush_is_pro") === "true";
    let count = parseInt(localStorage.getItem("rush_daily_count") || "0", 10);
    const lastDate = localStorage.getItem("rush_last_date") || "";

    if (lastDate !== today) {
        count = 0;
        localStorage.setItem("rush_daily_count", "0");
        localStorage.setItem("rush_last_date", today);
    }

    return { isPro: localPro, dailyCount: count, lastDate: today };
}

// Auth State Observer
if (auth) {
    getRedirectResult(auth).catch((err) => {
        console.warn("Redirect result notice:", err);
    });

    onAuthStateChanged(auth, async (user) => {
        const authBtn = document.getElementById("auth-btn");
        const adminBtn = document.getElementById("admin-btn");

        if (user) {
            currentUser = user;
            authBtn.innerHTML = `<i class="fa-solid fa-right-from-bracket"></i> Sign Out`;
            if (user.email === ADMIN_EMAIL) adminBtn.classList.remove("hidden");
            await loadUserProfile(user);
        } else {
            currentUser = null;
            authBtn.innerHTML = `<i class="fa-solid fa-right-to-bracket"></i> Sign In`;
            adminBtn.classList.add("hidden");
            userData = loadLocalData();
            updateBadge();
        }
    });
} else {
    userData = loadLocalData();
    updateBadge();
}

// Load User Profile from Firestore
async function loadUserProfile(user) {
    const today = getTodayStr();
    try {
        const ref = doc(db, "users", user.uid);
        const snap = await getDoc(ref);

        if (snap.exists()) {
            userData = snap.data();
            if (userData.lastDate !== today) {
                userData.dailyCount = 0;
                userData.lastDate = today;
                await updateDoc(ref, { dailyCount: 0, lastDate: today });
            }
        } else {
            userData = { email: user.email, isPro: false, dailyCount: 0, lastDate: today };
            await setDoc(ref, userData);
        }
    } catch (err) {
        console.warn("Firestore user load fallback to local:", err);
        userData = loadLocalData();
    }
    updateBadge();
}

// Update Badge UI
function updateBadge() {
    const b = document.getElementById("limit-badge");
    if (customApiKey) {
        b.innerHTML = `<i class="fa-solid fa-key"></i> Personal API Key Active`;
        return;
    }
    if (userData.isPro) {
        b.innerHTML = `<i class="fa-solid fa-crown" style="color: #f59e0b;"></i> VIP Pro: Unlimited`;
    } else {
        const left = Math.max(0, 2 - (userData.dailyCount || 0));
        b.innerHTML = `<i class="fa-solid fa-bolt"></i> Free: ${left}/2 Left Today`;
    }
}

// Perform Login with Popup + Redirect Fallback
async function performSignIn() {
    if (!auth) return alert("Firebase Auth unavailable");
    try {
        await signInWithPopup(auth, provider);
    } catch (err) {
        if (err.code === "auth/popup-blocked" || err.message?.includes("popup-blocked")) {
            console.warn("Popup blocked by browser. Retrying with redirect...");
            await signInWithRedirect(auth, provider);
        } else {
            console.warn("Sign in notice:", err);
            alert("Sign in notice: " + (err.message || "Login failed"));
        }
    }
}

// Auth Button Click
document.getElementById("auth-btn").onclick = () => {
    if (currentUser) {
        signOut(auth);
    } else {
        performSignIn();
    }
};

// Main Build Button Click
document.getElementById("build-btn").onclick = async () => {
    const prompt = document.getElementById("prompt-input").value.trim();
    if (!prompt) return alert("অনুগ্রহ করে আপনার ওয়েবসাইটের আইডিয়া বা বিবরণ লিখুন!");

    // Check limit
    if (!customApiKey && !userData.isPro && userData.dailyCount >= 2) {
        document.getElementById("pro-modal").classList.remove("hidden");
        return;
    }

    const btn = document.getElementById("build-btn");
    const st = document.getElementById("status-msg");
    const selectedModel = document.getElementById("model-select").value;

    btn.disabled = true;
    st.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> ⚡ AI ওয়েবসাইট তৈরি করা হচ্ছে...`;

    try {
        let code = "";

        // Try Vercel Backend API first
        try {
            const res = await fetch("/api/generate", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ prompt, modelName: selectedModel })
            });
            if (res.ok) {
                const data = await res.json();
                if (data.code) code = data.code;
            }
        } catch (apiErr) {
            console.log("Vercel API route unavailable, using direct client-side fallback...");
        }

        // Direct Client-Side Gemini Call Fallback
        if (!code) {
            code = await generateDirectGemini(prompt, selectedModel, customApiKey);
        }

        if (!code) throw new Error("ওয়েবসাইট কোড তৈরি করতে ব্যর্থ হয়েছে। পুনরায় চেষ্টা করুন!");

        generatedHTML = code;
        document.getElementById("live-frame").srcdoc = generatedHTML;
        document.getElementById("code-viewer").value = generatedHTML;

        // Increment count for free users
        if (!customApiKey && !userData.isPro) {
            userData.dailyCount += 1;
            const today = getTodayStr();

            if (currentUser && db) {
                try {
                    await updateDoc(doc(db, "users", currentUser.uid), { dailyCount: userData.dailyCount, lastDate: today });
                } catch (e) { console.warn(e); }
            }

            localStorage.setItem("rush_daily_count", userData.dailyCount.toString());
            localStorage.setItem("rush_last_date", today);
            updateBadge();
        }

        st.innerHTML = `<span style="color: #10b981;"><i class="fa-solid fa-circle-check"></i> ✅ ওয়েবসাইট সফলভাবে তৈরি হয়েছে!</span>`;
    } catch (e) {
        st.innerHTML = `<span style="color: #ef4444;"><i class="fa-solid fa-circle-xmark"></i> ❌ ${e.message}</span>`;
        if (e.message.includes("API key not valid") || e.message.includes("API Key") || e.message.includes("key")) {
            setTimeout(() => {
                document.getElementById("key-modal").classList.remove("hidden");
            }, 600);
        }
    } finally {
        btn.disabled = false;
    }
};

// Client-Side Direct Gemini API Call with Candidate Fallbacks
async function generateDirectGemini(prompt, chosenModel, userKey) {
    const apiKey = userKey || customApiKey;
    if (!apiKey) {
        document.getElementById("key-modal").classList.remove("hidden");
        throw new Error("আপনার কোনো Gemini API Key সেট করা নেই! দয়া করে আপনার ফ্রি API Key টি বক্সে দিয়ে সেভ করুন।");
    }

    const sys = "You are an expert web developer. Generate a complete single-file responsive HTML website with embedded CSS (<style>) and JS (<script>). The website must be modern, beautiful, and fully functional. Return ONLY raw HTML starting with <!DOCTYPE html> and ending with </html>. Do not include markdown code block syntax (no ```html).";

    const candidateModels = [
        chosenModel || 'gemini-3.5-flash-lite',
        'gemini-3.5-flash-lite',
        'gemini-2.0-flash',
        'gemini-1.5-flash',
        'gemini-1.5-pro'
    ];

    const modelsToTry = [...new Set(candidateModels)];
    let lastErr = null;

    for (const model of modelsToTry) {
        try {
            const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
            const response = await fetch(url, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    contents: [{ parts: [{ text: `${sys}\n\nUser Prompt: ${prompt}` }] }]
                })
            });

            if (!response.ok) {
                const errData = await response.json().catch(() => ({}));
                throw new Error(errData.error?.message || `HTTP ${response.status}`);
            }

            const data = await response.json();
            let code = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
            code = code.replace(/^```html\s*/i, '').replace(/^```\s*/i, '').replace(/```\s*$/i, '').trim();

            if (code) return code;
        } catch (err) {
            lastErr = err;
            console.warn(`Model ${model} direct call notice: ${err.message}`);
        }
    }

    throw lastErr || new Error("Gemini API থেকে উত্তর পাওয়া যায়নি");
}

// Submit Payment
document.getElementById("submit-payment-btn").onclick = async () => {
    const trxId = document.getElementById("trx-input").value.trim();
    const sender = document.getElementById("sender-input").value.trim();
    if (!trxId || !sender) return alert("অনুগ্রহ করে সব তথ্য সঠিকভাবে পূরণ করুন!");

    const paymentObj = {
        uid: currentUser ? currentUser.uid : "guest_" + Date.now(),
        email: currentUser ? currentUser.email : "guest@" + sender,
        trxId,
        sender,
        status: "pending",
        createdAt: new Date().toISOString()
    };

    try {
        if (db) {
            await addDoc(collection(db, "payments"), paymentObj);
        }
    } catch (e) { console.warn(e); }

    // Save locally
    const existingPayments = JSON.parse(localStorage.getItem("rush_payments") || "[]");
    existingPayments.push(paymentObj);
    localStorage.setItem("rush_payments", JSON.stringify(existingPayments));

    alert("আপনার পেমেন্ট তথ্য জমা দেওয়া হয়েছে! অ্যাডমিন যাচাই করার পর আপনার VIP প্রফাইল একটিভ হয়ে যাবে।");
    window.closeModal("pro-modal");
};

// Admin Modal Button
document.getElementById("admin-btn").onclick = async () => {
    document.getElementById("admin-modal").classList.remove("hidden");
    const list = document.getElementById("payment-list");
    list.innerHTML = "অনুরোধসমূহ লোড হচ্ছে...";

    try {
        const snap = await getDocs(collection(db, "payments"));
        list.innerHTML = "";
        if (snap.empty) {
            list.innerHTML = "<p>কোনো পেন্ডিং পেমেন্ট নেই।</p>";
            return;
        }

        snap.forEach((d) => {
            const p = d.data();
            const div = document.createElement("div");
            div.className = "pay-item";
            const btn = p.status === "pending"
                ? `<button class="btn-primary" onclick="approvePro('${p.uid}','${d.id}')">Approve VIP</button>`
                : `<span style="color:#10b981;"><i class="fa-solid fa-circle-check"></i> Approved</span>`;
            div.innerHTML = `<div><strong>${p.email}</strong><br/><small>নম্বর: ${p.sender} | TrxID: ${p.trxId}</small></div>${btn}`;
            list.appendChild(div);
        });
    } catch (e) {
        list.innerHTML = "<p>Firebase Connection error</p>";
    }
};

window.approvePro = async (uid, docId) => {
    try {
        await updateDoc(doc(db, "users", uid), { isPro: true });
        await updateDoc(doc(db, "payments", docId), { status: "approved" });
        localStorage.setItem("rush_is_pro", "true");
        alert("ইউজার সফলভাবে VIP Pro হিসেবে অনুমোদিত হয়েছে!");
        document.getElementById("admin-btn").click();
        updateBadge();
    } catch (err) {
        alert("Approve error: " + err.message);
    }
};

// Custom API Key Modal Handlers
document.getElementById("key-modal-btn").onclick = () => {
    document.getElementById("key-modal").classList.remove("hidden");
    const keyInput = document.getElementById("custom-api-key");
    if (keyInput) keyInput.value = customApiKey;
};

document.getElementById("save-key-btn").onclick = () => {
    const val = document.getElementById("custom-api-key").value.trim();
    if (val) {
        customApiKey = val;
        localStorage.setItem("custom_gemini_key", val);
        alert("API Key সফলভাবে সেভ হয়েছে!");
    } else {
        customApiKey = "";
        localStorage.removeItem("custom_gemini_key");
    }
    updateBadge();
    window.closeModal("key-modal");
};

document.getElementById("remove-key-btn").onclick = () => {
    customApiKey = "";
    localStorage.removeItem("custom_gemini_key");
    document.getElementById("custom-api-key").value = "";
    updateBadge();
    window.closeModal("key-modal");
};

// Global UI Helper Functions
window.setPrompt = (t) => {
    document.getElementById("prompt-input").value = t;
};

window.closeModal = (id) => {
    document.getElementById(id).classList.add("hidden");
};

document.getElementById("upgrade-btn").onclick = () => {
    document.getElementById("pro-modal").classList.remove("hidden");
};

window.switchTab = (tab, e) => {
    document.querySelectorAll(".tab").forEach(t => t.classList.remove("active"));
    e.target.classList.add("active");
    const frameWrap = document.getElementById("frame-wrapper");
    const codeView = document.getElementById("code-viewer");

    if (tab === "preview") {
        frameWrap.classList.remove("hidden");
        codeView.classList.add("hidden");
    } else {
        frameWrap.classList.add("hidden");
        codeView.classList.remove("hidden");
    }
};

window.setDeviceView = (widthStr) => {
    document.querySelectorAll(".device-btn").forEach(b => b.classList.remove("active"));
    event.currentTarget.classList.add("active");
    const frame = document.getElementById("live-frame");
    frame.style.width = widthStr;
};

document.getElementById("copy-btn").onclick = () => {
    if (!generatedHTML) return alert("প্রথমে একটি ওয়েবসাইট তৈরি করুন!");
    navigator.clipboard.writeText(generatedHTML);
    alert("ওয়েবসাইট কোড কপি করা হয়েছে!");
};

document.getElementById("download-btn").onclick = () => {
    if (!generatedHTML) return alert("প্রথমে একটি ওয়েবসাইট তৈরি করুন!");
    const blob = new Blob([generatedHTML], { type: "text/html" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "index.html";
    a.click();
};
