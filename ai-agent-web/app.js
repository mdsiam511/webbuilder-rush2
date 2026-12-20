document.addEventListener('DOMContentLoaded', () => {
    const apiKeyInput = document.getElementById('api-key-input');
    const saveKeyBtn = document.getElementById('save-key-btn');
    const keyStatus = document.getElementById('key-status');
    const modelSelect = document.getElementById('model-select');
    const chatHistory = document.getElementById('chat-history');
    const chatForm = document.getElementById('chat-form');
    const userInput = document.getElementById('user-input');
    const sendBtn = document.getElementById('send-btn');
    const newChatBtn = document.getElementById('new-chat-btn');

    let apiKey = localStorage.getItem('gemini_api_key') || '';
    let conversationHistory = [];

    if (apiKey) {
        apiKeyInput.value = apiKey;
        keyStatus.textContent = '✅ এপিআই কি সংরক্ষিত আছে';
        keyStatus.style.color = '#10b981';
    }

    const savedModel = localStorage.getItem('gemini_model');
    if (savedModel && modelSelect) {
        modelSelect.value = savedModel;
    }

    if (modelSelect) {
        modelSelect.addEventListener('change', () => {
            localStorage.setItem('gemini_model', modelSelect.value);
        });
    }

    // Save API key to localStorage
    saveKeyBtn.addEventListener('click', () => {
        const val = apiKeyInput.value.trim();
        if (val) {
            apiKey = val;
            localStorage.setItem('gemini_api_key', apiKey);
            keyStatus.textContent = '✅ এপিআই কি সংরক্ষিত হয়েছে!';
            keyStatus.style.color = '#10b981';
        } else {
            localStorage.removeItem('gemini_api_key');
            apiKey = '';
            keyStatus.textContent = '❌ কোনো এপিআই কি দেয়া হয়নি';
            keyStatus.style.color = '#ef4444';
        }
    });

    // Handle Enter key submit (Shift+Enter for newline)
    userInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            chatForm.dispatchEvent(new Event('submit'));
        }
    });

    // Clear chat
    newChatBtn.addEventListener('click', () => {
        conversationHistory = [];
        chatHistory.innerHTML = `
            <div class="message system-msg">
                <div class="msg-avatar"><i class="fa-solid fa-robot"></i></div>
                <div class="msg-content">
                    <p>নতুন চ্যাট শুরু হয়েছে! আপনার প্রশ্ন লিখুন।</p>
                </div>
            </div>
        `;
    });

    // Handle message submit
    chatForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const text = userInput.value.trim();
        if (!text) return;

        if (!apiKey) {
            alert('অনুগ্রহ করে বামপাশের বক্সে আপনার Gemini API Key দিয়ে সেভ করুন!');
            return;
        }

        // Add user message to UI
        appendMessage('user', text);
        userInput.value = '';

        // Add to history
        conversationHistory.push({
            role: 'user',
            parts: [{ text: text }]
        });

        // Show typing indicator
        const typingElem = showTypingIndicator();
        sendBtn.disabled = true;

        try {
            const selectedModel = modelSelect ? modelSelect.value : 'gemini-3.5-flash-lite';
            const responseText = await fetchWithFallback(conversationHistory, apiKey, selectedModel);
            typingElem.remove();

            // Append Agent Response
            appendMessage('agent', responseText);

            // Save assistant reply to conversation history
            conversationHistory.push({
                role: 'model',
                parts: [{ text: responseText }]
            });
        } catch (error) {
            typingElem.remove();
            appendMessage('agent', `❌ **Error:** ${error.message}`);
        } finally {
            sendBtn.disabled = false;
        }
    });

    function appendMessage(sender, text) {
        const msgDiv = document.createElement('div');
        msgDiv.classList.add('message', sender === 'user' ? 'user-msg' : 'agent-msg');

        const avatar = document.createElement('div');
        avatar.classList.add('msg-avatar');
        avatar.innerHTML = sender === 'user'
            ? '<i class="fa-solid fa-user"></i>'
            : '<i class="fa-solid fa-robot"></i>';

        const content = document.createElement('div');
        content.classList.add('msg-content');

        if (sender === 'agent' && window.marked) {
            content.innerHTML = marked.parse(text);
        } else {
            const p = document.createElement('p');
            p.textContent = text;
            content.appendChild(p);
        }

        msgDiv.appendChild(avatar);
        msgDiv.appendChild(content);

        chatHistory.appendChild(msgDiv);
        chatHistory.scrollTop = chatHistory.scrollHeight;
    }

    function showTypingIndicator() {
        const msgDiv = document.createElement('div');
        msgDiv.classList.add('message', 'agent-msg');
        msgDiv.innerHTML = `
            <div class="msg-avatar"><i class="fa-solid fa-robot"></i></div>
            <div class="msg-content">
                <div class="typing-dots">
                    <span></span><span></span><span></span>
                </div>
            </div>
        `;
        chatHistory.appendChild(msgDiv);
        chatHistory.scrollTop = chatHistory.scrollHeight;
        return msgDiv;
    }

    async function fetchWithFallback(contents, key, primaryModel) {
        const fallbackModels = [
            primaryModel,
            'gemini-3.5-flash-lite',
            'gemini-2.0-flash',
            'gemini-1.5-flash',
            'gemini-1.5-flash-8b',
            'gemini-1.5-pro'
        ];

        // Unique candidate models list
        const modelsToTry = [...new Set(fallbackModels)];
        let lastError = null;

        for (const model of modelsToTry) {
            try {
                const res = await callGeminiAPI(contents, key, model);
                if (modelSelect && modelSelect.value !== model) {
                    modelSelect.value = model;
                    localStorage.setItem('gemini_model', model);
                }
                return res;
            } catch (err) {
                lastError = err;
                // If model unavailable, not found or unsupported, continue to next model
                if (err.message.includes('not found') || err.message.includes('no longer available') || err.message.includes('404') || err.message.includes('not supported')) {
                    console.warn(`Model ${model} failed (${err.message}), trying next fallback...`);
                    continue;
                } else {
                    // For invalid API key or network error, stop early
                    throw err;
                }
            }
        }

        throw lastError || new Error('কোনো মডেল কাজ করেনি');
    }

    async function callGeminiAPI(contents, key, modelName) {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${key}`;

        const payload = {
            contents: contents
        };

        // Add systemInstruction only for supported models
        if (!modelName.endsWith('-pro') && modelName !== 'gemini-pro') {
            payload.systemInstruction = {
                parts: [{ text: "You are a helpful, friendly, and expert AI Agent. Respond in clear Bengali or English based on the user's input." }]
            };
        }

        const response = await fetch(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(payload)
        });

        if (!response.ok) {
            const errData = await response.json();
            throw new Error(errData.error?.message || `API error (${response.status})`);
        }

        const data = await response.json();
        const candidate = data.candidates?.[0];
        if (candidate && candidate.content && candidate.content.parts?.[0]) {
            return candidate.content.parts[0].text;
        } else {
            throw new Error('কোনো উত্তর পাওয়া যায়নি');
        }
    }
});
