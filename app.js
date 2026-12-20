// Firebase Module Imports via CDN
const fbCDN = "https://www.gstatic.com/firebasejs/10.12.0/";
const { initializeApp } = await import(fbCDN + "firebase-app.js");
const { getAuth, GoogleAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, onAuthStateChanged } = await import(fbCDN + "firebase-auth.js");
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
const ADMIN_PASSCODE = "rushAdmin@511";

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

const getTodayStr = () => new Date().toISOString().split("T")[0];

// Load Local Fallback Data (if offline or guest)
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
        adminBtn.classList.remove("hidden"); // Always show Admin button for easy access

        if (user) {
            currentUser = user;
            authBtn.innerHTML = `<i class="fa-solid fa-right-from-bracket"></i> Sign Out (${user.displayName || user.email})`;
            await loadUserProfile(user);
        } else {
            currentUser = null;
            authBtn.innerHTML = `<i class="fa-solid fa-right-to-bracket"></i> Sign In`;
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
    if (!currentUser) {
        b.innerHTML = `<i class="fa-solid fa-bolt"></i> Sign in (2 Free/Day)`;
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
        document.getElementById("auth-modal").classList.remove("hidden");
    }
};

document.getElementById("google-signin-btn").onclick = () => {
    window.closeModal("auth-modal");
    performSignIn();
};

document.getElementById("email-signup-btn").onclick = async () => {
    const email = document.getElementById("auth-email").value.trim();
    const password = document.getElementById("auth-password").value.trim();
    if (!email || !password) return alert("ইমেইল ও পাসওয়ার্ড দিন!");
    try {
        await createUserWithEmailAndPassword(auth, email, password);
        window.closeModal("auth-modal");
        alert("সফলভাবে একাউন্ট তৈরি এবং সাইন-ইন হয়েছে!");
    } catch (err) {
        alert("Sign up error: " + err.message);
    }
};

document.getElementById("email-signin-btn").onclick = async () => {
    const email = document.getElementById("auth-email").value.trim();
    const password = document.getElementById("auth-password").value.trim();
    if (!email || !password) return alert("ইমেইল ও পাসওয়ার্ড দিন!");
    try {
        await signInWithEmailAndPassword(auth, email, password);
        window.closeModal("auth-modal");
        alert("সফলভাবে লগইন হয়েছে!");
    } catch (err) {
        alert("Login error: " + err.message);
    }
};

let currentMode = "build";

window.switchMode = (mode) => {
    currentMode = mode;
    const buildBtnTab = document.getElementById("mode-build-btn");
    const chatBtnTab = document.getElementById("mode-chat-btn");
    const chatBox = document.getElementById("chat-feed-box");
    const mainBtn = document.getElementById("build-btn");
    const promptBox = document.getElementById("prompt-input");

    if (mode === "build") {
        buildBtnTab.classList.add("active");
        chatBtnTab.classList.remove("active");
        chatBox.classList.add("hidden");
        mainBtn.innerHTML = `<i class="fa-solid fa-rocket"></i> Build Website Now`;
        promptBox.placeholder = "উদাহরণ: একটি আধুনিক পোর্টফোলিও ওয়েবসাইট বানাও উইথ ডার্ক থিম...";
    } else {
        chatBtnTab.classList.add("active");
        buildBtnTab.classList.remove("active");
        chatBox.classList.remove("hidden");
        mainBtn.innerHTML = `<i class="fa-solid fa-paper-plane"></i> Send Chat Message`;
        promptBox.placeholder = "এখানে যেকোনো প্রশ্ন করুন বা চ্যাট করুন...";
    }
};

// Main Build & Chat Button Click
document.getElementById("build-btn").onclick = async () => {
    const prompt = document.getElementById("prompt-input").value.trim();
    if (!prompt) return alert("অনুগ্রহ করে আপনার বার্তা বা আইডিয়া লিখুন!");

    const btn = document.getElementById("build-btn");
    const st = document.getElementById("status-msg");
    const selectedModel = document.getElementById("model-select").value;

    if (currentMode === "chat") {
        // Conversational Chat Assistant Mode (Free & Unlimited)
        appendChatMsg("user", prompt);
        document.getElementById("prompt-input").value = "";
        btn.disabled = true;
        st.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> এআই উত্তর দিচ্ছে...`;

        try {
            const reply = await sendChatMessage(prompt, selectedModel);
            appendChatMsg("ai", reply);
            st.innerHTML = "";
        } catch (e) {
            appendChatMsg("ai", `❌ Error: ${e.message}`);
            st.innerHTML = "";
        } finally {
            btn.disabled = false;
        }
        return;
    }

    // Website Builder Mode
    if (!currentUser) {
        alert("ওয়েবসাইট তৈরি করতে প্রথমে আপনার জিমেইল দিয়ে 'Sign In' করুন!");
        performSignIn();
        return;
    }

    // Check freemium limit (2 free builds per day)
    if (!userData.isPro && userData.dailyCount >= 2) {
        document.getElementById("pro-modal").classList.remove("hidden");
        return;
    }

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
            code = await generateDirectGemini(prompt, selectedModel);
        }

        if (!code) throw new Error("ওয়েবসাইট কোড তৈরি করতে ব্যর্থ হয়েছে। পুনরায় চেষ্টা করুন!");

        generatedHTML = code;
        document.getElementById("live-frame").srcdoc = generatedHTML;
        document.getElementById("code-viewer").value = generatedHTML;
        document.getElementById("refine-section").classList.remove("hidden");

        // Increment count for free users
        if (!userData.isPro) {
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
    } finally {
        btn.disabled = false;
    }
};

function appendChatMsg(sender, text) {
    const container = document.getElementById("chat-messages");
    if (!container) return;
    const div = document.createElement("div");
    div.className = `chat-msg ${sender === 'user' ? 'user-msg' : 'ai-msg'}`;
    if (sender === 'ai' && window.marked) {
        div.innerHTML = marked.parse(text);
    } else {
        div.textContent = text;
    }
    container.appendChild(div);
    container.scrollTop = container.scrollHeight;
}

async function sendChatMessage(prompt, chosenModel) {
    const apiKey = "AIzaSyCIiYS8DX-4h_oxF06rcAGAmxnoKctV84c";
    const sys = "You are a helpful, friendly, and expert AI Assistant. Respond in clear Bengali or English based on the user's input.";
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${chosenModel || 'gemini-3.5-flash-lite'}:generateContent?key=${apiKey}`;

    const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            contents: [{ parts: [{ text: `${sys}\n\nUser Question: ${prompt}` }] }]
        })
    });

    if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error?.message || `HTTP ${response.status}`);
    }

    const data = await response.json();
    return data?.candidates?.[0]?.content?.parts?.[0]?.text || "দুঃখিত, কোনো উত্তর পাওয়া যায়নি।";
}

// Client-Side Direct Gemini API Call with Candidate Fallbacks
async function generateDirectGemini(prompt, chosenModel) {
    const apiKey = "AIzaSyCIiYS8DX-4h_oxF06rcAGAmxnoKctV84c";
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
    if (!currentUser) return alert("প্রথমে সাইন ইন করুন!");
    const trxId = document.getElementById("trx-input").value.trim();
    const sender = document.getElementById("sender-input").value.trim();
    if (!trxId || !sender) return alert("অনুগ্রহ করে সব তথ্য সঠিকভাবে পূরণ করুন!");

    const paymentObj = {
        uid: currentUser.uid,
        email: currentUser.email,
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

    alert("আপনার পেমেন্ট তথ্য সফলভাবে জমা দেওয়া হয়েছে! অ্যাডমিন যাচাই করার পর আপনার VIP প্রফাইল একটিভ হয়ে যাবে।");
    window.closeModal("pro-modal");
};

// Admin Modal Button
document.getElementById("admin-btn").onclick = () => {
    const isAdmin = localStorage.getItem("rush_is_admin") === "true" || (currentUser && currentUser.email === ADMIN_EMAIL);
    if (isAdmin) {
        openAdminPanel();
    } else {
        document.getElementById("admin-login-modal").classList.remove("hidden");
    }
};

document.getElementById("admin-login-confirm").onclick = () => {
    const passVal = document.getElementById("admin-pass-input").value.trim();
    if (passVal === ADMIN_PASSCODE) {
        localStorage.setItem("rush_is_admin", "true");
        userData.isPro = true;
        window.closeModal("admin-login-modal");
        openAdminPanel();
        updateBadge();
        alert("সফলভাবে অ্যাডমিন হিসেবে প্রবেশ করেছেন!");
        document.getElementById("admin-pass-input").value = "";
    } else {
        alert("ভুল সিক্রেট পাসওয়ার্ড! অন্য কেউ অ্যাডমিন প্যানেলে ঢুকতে পারবে না।");
    }
};

document.getElementById("add-test-pay-btn").onclick = async () => {
    const testPayment = {
        uid: "test_user_uid_" + Date.now(),
        email: "testcustomer@gmail.com",
        trxId: "TRX" + Math.floor(Math.random() * 900000 + 100000),
        sender: "01812345678",
        status: "pending",
        createdAt: new Date().toISOString()
    };
    try {
        if (db) {
            await addDoc(collection(db, "payments"), testPayment);
        }
    } catch (e) {
        const localPayments = JSON.parse(localStorage.getItem("rush_payments") || "[]");
        localPayments.push(testPayment);
        localStorage.setItem("rush_payments", JSON.stringify(localPayments));
    }
    alert("🧪 একটি টেস্ট পেমেন্ট রিকোয়েস্ট তৈরি করা হয়েছে!");
    openAdminPanel();
};

async function openAdminPanel() {
    document.getElementById("admin-modal").classList.remove("hidden");
    const list = document.getElementById("payment-list");
    list.innerHTML = "অনুরোধসমূহ লোড হচ্ছে...";

    try {
        if (!db) throw new Error("No DB");
        const snap = await getDocs(collection(db, "payments"));
        list.innerHTML = "";
        if (snap.empty) {
            list.innerHTML = `
                <div style="text-align: center; padding: 25px; color: #94a3b8;">
                    <i class="fa-solid fa-inbox" style="font-size: 2.5rem; margin-bottom: 10px; color: #38bdf8;"></i>
                    <p style="font-size: 1rem; color: #f8fafc;">কোনো পেন্ডিং পেমেন্ট রিকোয়েস্ট নেই।</p>
                    <p style="font-size: 0.85rem; margin-top: 6px;">কাস্টমাররা পেমেন্ট সাবমিট করলে এখানে দেখাবে। আপনি চাইলে উপরে <strong>"+ Add Test Payment"</strong> বাটনে ক্লিক করে টেস্ট করতে পারেন।</p>
                </div>
            `;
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
        const localPayments = JSON.parse(localStorage.getItem("rush_payments") || "[]");
        list.innerHTML = "";
        if (localPayments.length === 0) {
            list.innerHTML = `
                <div style="text-align: center; padding: 25px; color: #94a3b8;">
                    <i class="fa-solid fa-inbox" style="font-size: 2.5rem; margin-bottom: 10px; color: #38bdf8;"></i>
                    <p style="font-size: 1rem; color: #f8fafc;">কোনো পেমেন্ট রিকোয়েস্ট নেই।</p>
                    <p style="font-size: 0.85rem; margin-top: 6px;">উপরে <strong>"+ Add Test Payment"</strong> বাটনে ক্লিক করে টেস্ট করুন।</p>
                </div>
            `;
            return;
        }
        localPayments.forEach((p, idx) => {
            const div = document.createElement("div");
            div.className = "pay-item";
            div.innerHTML = `<div><strong>${p.email}</strong><br/><small>নম্বর: ${p.sender} | TrxID: ${p.trxId}</small></div><span style="color:#10b981;">✅ Saved</span>`;
            list.appendChild(div);
        });
    }
}

// Enterprise Admin Tab Switcher & Settings
window.switchAdminTab = (tabName, e) => {
    document.querySelectorAll(".admin-tab").forEach(t => t.classList.remove("active"));
    document.querySelectorAll(".admin-tab-content").forEach(c => c.classList.add("hidden"));
    e.currentTarget.classList.add("active");
    const activeContent = document.getElementById("admin-tab-" + tabName);
    if (activeContent) activeContent.classList.remove("hidden");
};

window.updatePlanPrice = () => {
    const newPrice = document.getElementById("plan-price-input").value;
    localStorage.setItem("rush_plan_price", newPrice);
    alert("সফলভাবে সাবস্ক্রিপশন মূল্য ৳" + newPrice + " এ আপডেট করা হয়েছে!");
};

window.saveGateways = () => {
    const bkash = document.getElementById("gw-bkash").value;
    const nagad = document.getElementById("gw-nagad").value;
    const rocket = document.getElementById("gw-rocket").value;
    localStorage.setItem("rush_gw_bkash", bkash);
    localStorage.setItem("rush_gw_nagad", nagad);
    localStorage.setItem("rush_gw_rocket", rocket);
    alert("পেমেন্ট গেটওয়ে সেটিংস সফলভাবে সেভ হয়েছে!");
};

window.filterTransactions = () => {
    const q = document.getElementById("search-trx").value.toLowerCase();
    const items = document.querySelectorAll(".pay-item");
    items.forEach(item => {
        const text = item.textContent.toLowerCase();
        item.style.display = text.includes(q) ? "flex" : "none";
    });
};
        localPayments.forEach((p) => {
            const div = document.createElement("div");
            div.className = "pay-item";
            div.innerHTML = `<div><strong>${p.email}</strong><br/><small>নম্বর: ${p.sender} | TrxID: ${p.trxId}</small></div><span style="color:#10b981;">✅ Saved</span>`;
            list.appendChild(div);
        });
    }
}

window.approvePro = async (uid, docId) => {
    try {
        await updateDoc(doc(db, "users", uid), { isPro: true });
        await updateDoc(doc(db, "payments", docId), { status: "approved" });
        alert("ইউজার সফলভাবে VIP Pro হিসেবে অনুমোদিত হয়েছে!");
        document.getElementById("admin-btn").click();
        updateBadge();
    } catch (err) {
        alert("Approve error: " + err.message);
    }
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

// VIP Pro AI Chat Refinement Handler
document.getElementById("refine-btn").onclick = async () => {
    if (!currentUser) {
        alert("ওয়েবসাইট আপডেট করতে প্রথমে সাইন ইন করুন!");
        return;
    }
    if (!userData.isPro) {
        document.getElementById("pro-modal").classList.remove("hidden");
        return;
    }
    const refinePrompt = document.getElementById("refine-input").value.trim();
    if (!refinePrompt) return alert("এআই-কে বলার জন্য আপনার পরিবর্তন বা নির্দেশনা লিখুন!");
    if (!generatedHTML) return alert("প্রথমে একটি ওয়েবসাইট তৈরি করুন!");

    const btn = document.getElementById("refine-btn");
    const st = document.getElementById("status-msg");
    const selectedModel = document.getElementById("model-select").value;

    btn.disabled = true;
    st.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> 💬 VIP চ্যাট এআই সাইট আপডেট করছে...`;

    try {
        const updatedCode = await refineWebsiteWithGemini(generatedHTML, refinePrompt, selectedModel);
        if (!updatedCode) throw new Error("সাইট আপডেট করা যায়নি।");

        generatedHTML = updatedCode;
        document.getElementById("live-frame").srcdoc = generatedHTML;
        document.getElementById("code-viewer").value = generatedHTML;
        document.getElementById("refine-input").value = "";
        st.innerHTML = `<span style="color: #f59e0b;"><i class="fa-solid fa-circle-check"></i> ✅ VIP AI চ্যাট দ্বারা সাইট আপডেট সফল!</span>`;
    } catch (e) {
        st.innerHTML = `<span style="color: #ef4444;"><i class="fa-solid fa-circle-xmark"></i> ❌ ${e.message}</span>`;
    } finally {
        btn.disabled = false;
    }
};

async function refineWebsiteWithGemini(currentHTML, instruction, chosenModel) {
    const apiKey = "AIzaSyCIiYS8DX-4h_oxF06rcAGAmxnoKctV84c";
    const sys = "You are an expert web developer. The user has an existing HTML website and wants to modify/refine it based on their instructions. Return ONLY the complete updated raw HTML starting with <!DOCTYPE html> and ending with </html>. Do not include markdown code block syntax (no ```html).";

    const promptText = `${sys}\n\nExisting HTML Code:\n${currentHTML}\n\nUser Instruction: ${instruction}`;
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${chosenModel || 'gemini-3.5-flash-lite'}:generateContent?key=${apiKey}`;

    const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            contents: [{ parts: [{ text: promptText }] }]
        })
    });

    if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error?.message || `HTTP ${response.status}`);
    }

    const data = await response.json();
    let code = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    code = code.replace(/^```html\s*/i, '').replace(/^```\s*/i, '').replace(/```\s*$/i, '').trim();
    return code;
};
