const fb = ["https://www.gstatic.com", "/firebasejs/10.12.0/"].join("");
const { initializeApp } = await import(fb + "firebase-app.js");
const { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } = await import(fb + "firebase-auth.js");
const { getFirestore, doc, getDoc, setDoc, updateDoc, collection, addDoc, getDocs } = await import(fb + "firebase-firestore.js");
const firebaseConfig = { apiKey: "AIzaSyCIiYS8DX-4h_oxF06rcAGAmxnoKctV84c", authDomain: "webbuilder-rush.firebaseapp.com", projectId: "webbuilder-rush", storageBucket: "webbuilder-rush.firebasestorage.app", messagingSenderId: "257941171309", appId: "1:257941171309:web:55babcbea655db7e526364" };
const ADMIN_EMAIL = "mdsiam511h@gmail.com";
const app = initializeApp(firebaseConfig); const auth = getAuth(app); const db = getFirestore(app); const provider = new GoogleAuthProvider();
let currentUser = null; let userData = { isPro: false, dailyCount: 0, lastDate: "" }; let generatedHTML = "";
const todayStr = () => new Date().toISOString().split("T")[0];
onAuthStateChanged(auth, async (user) => {
  const authBtn = document.getElementById("auth-btn"); const adminBtn = document.getElementById("admin-btn");
  if (user) { currentUser = user; authBtn.textContent = "Sign Out"; if (user.email === ADMIN_EMAIL) adminBtn.classList.remove("hidden"); await loadUserProfile(user); }
  else { currentUser = null; authBtn.textContent = "Sign In"; adminBtn.classList.add("hidden"); updateBadge(); }
});
async function loadUserProfile(user) {
  const ref = doc(db, "users", user.uid); const snap = await getDoc(ref); const today = todayStr();
  if (snap.exists()) { userData = snap.data(); if (userData.lastDate !== today) { userData.dailyCount = 0; userData.lastDate = today; await updateDoc(ref, { dailyCount: 0, lastDate: today }); } }
  else { userData = { email: user.email, isPro: false, dailyCount: 0, lastDate: today }; await setDoc(ref, userData); }
  updateBadge();
}
function updateBadge() {
  const b = document.getElementById("limit-badge");
  if (!currentUser) b.textContent = "Sign in (2 Free/Day)";
  else if (userData.isPro) b.textContent = "👑 VIP Pro: Unlimited";
  else b.textContent = `Free: ${Math.max(0, 2 - userData.dailyCount)}/2 Left Today`;
}
document.getElementById("auth-btn").onclick = () => currentUser ? signOut(auth) : signInWithPopup(auth, provider);
document.getElementById("build-btn").onclick = async () => {
  if (!currentUser) return signInWithPopup(auth, provider);
  if (!userData.isPro && userData.dailyCount >= 2) return document.getElementById("pro-modal").classList.remove("hidden");
  const prompt = document.getElementById("prompt-input").value.trim();
  if (!prompt) return alert("Describe your website first!");
  const btn = document.getElementById("build-btn"); const st = document.getElementById("status-msg");
  btn.disabled = true; st.textContent = "⚡ Building website...";
  try {
    const res = await fetch("/api/generate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ prompt }) });
    const data = await res.json(); if (!data.code) throw new Error(data.error || "Build failed");
    generatedHTML = data.code; document.getElementById("live-frame").srcdoc = generatedHTML; document.getElementById("code-viewer").value = generatedHTML;
    if (!userData.isPro) { userData.dailyCount += 1; await updateDoc(doc(db, "users", currentUser.uid), { dailyCount: userData.dailyCount, lastDate: todayStr() }); updateBadge(); }
    st.textContent = "✅ Website Ready!";
  } catch (e) { st.textContent = "❌ " + e.message; } finally { btn.disabled = false; }
};
document.getElementById("submit-payment-btn").onclick = async () => {
  const trxId = document.getElementById("trx-input").value.trim(); const sender = document.getElementById("sender-input").value.trim();
  if (!trxId || !sender) return alert("Fill all fields!");
  await addDoc(collection(db, "payments"), { uid: currentUser.uid, email: currentUser.email, trxId, sender, status: "pending", createdAt: new Date().toISOString() });
  alert("Payment submitted!"); closeModal("pro-modal");
};
document.getElementById("admin-btn").onclick = async () => {
  document.getElementById("admin-modal").classList.remove("hidden"); const list = document.getElementById("payment-list"); list.innerHTML = "Loading...";
  const snap = await getDocs(collection(db, "payments")); list.innerHTML = "";
  snap.forEach((d) => { const p = d.data(); const div = document.createElement("div"); div.className = "pay-item";
    const btn = p.status === "pending" ? `<button class="btn-primary" onclick="approvePro('${p.uid}','${d.id}')">Approve</button>` : `<span>✅ Approved</span>`;
    div.innerHTML = `<div><strong>${p.email}</strong><br/><small>${p.sender} | ${p.trxId}</small></div>${btn}`; list.appendChild(div); });
};
window.approvePro = async (uid, docId) => { await updateDoc(doc(db, "users", uid), { isPro: true }); await updateDoc(doc(db, "payments", docId), { status: "approved" }); alert("Approved!"); document.getElementById("admin-btn").click(); };
window.setPrompt = (t) => { document.getElementById("prompt-input").value = t; };
window.closeModal = (id) => { document.getElementById(id).classList.add("hidden"); };
document.getElementById("upgrade-btn").onclick = () => currentUser ? document.getElementById("pro-modal").classList.remove("hidden") : alert("Sign in first!");
window.switchTab = (tab, e) => { document.querySelectorAll(".tab").forEach(t => t.classList.remove("active")); e.target.classList.add("active"); document.getElementById("live-frame").classList.toggle("hidden", tab !== "preview"); document.getElementById("code-viewer").classList.toggle("hidden", tab === "preview"); };
document.getElementById("copy-btn").onclick = () => { if (!generatedHTML) return alert("Build first!"); navigator.clipboard.writeText(generatedHTML); alert("Copied!"); };
document.getElementById("download-btn").onclick = () => { if (!generatedHTML) return alert("Build first!"); const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([generatedHTML], { type: "text/html" })); a.download = "site.html"; a.click(); };


