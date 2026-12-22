const http = require("node:http");
const fs = require("node:fs/promises");
const path = require("node:path");

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || "127.0.0.1";
const MAX_BODY_BYTES = 16 * 1024;
const MAX_MESSAGE_LENGTH = 1500;
const STATIC_FILES = {
    "/": ["index.html", "text/html; charset=utf-8"],
    "/index.html": ["index.html", "text/html; charset=utf-8"],
    "/styles.css": ["styles.css", "text/css; charset=utf-8"],
    "/script.js": ["script.js", "text/javascript; charset=utf-8"]
};

function sendJson(response, statusCode, data) {
    response.writeHead(statusCode, {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store"
    });
    response.end(JSON.stringify(data));
}

async function readJsonBody(request) {
    let body = "";

    for await (const chunk of request) {
        body += chunk;

        if (Buffer.byteLength(body, "utf8") > MAX_BODY_BYTES) {
            const error = new Error("Request body is too large.");
            error.statusCode = 413;
            throw error;
        }
    }

    try {
        return JSON.parse(body);
    } catch {
        const error = new Error("Send a valid JSON request.");
        error.statusCode = 400;
        throw error;
    }
}

function getLocalSafetyReply(message) {
    const text = message.toLowerCase();

    if (text.includes("password")) {
        return "Use a long, unique password for every account. Add at least 12-16 characters, a mix of letters, numbers, and symbols, and enable two-factor authentication. Never share a password or reuse it across accounts.";
    }
    if (text.includes("phishing") || text.includes("suspicious link") || text.includes("fake link")) {
        return "Do not open the suspicious link or download its attachment. Check the sender and website address carefully, avoid urgent requests for personal information, and verify the message through an official app or website.";
    }
    if (text.includes("bully") || text.includes("cyberbullying") || text.includes("hurtful")) {
        return "Save screenshots as evidence, block and report the account, and tell a trusted adult or school responsible person. Avoid replying with rude or threatening comments.";
    }
    if (text.includes("scam") || text.includes("prize") || text.includes("money")) {
        return "Be cautious of prizes, gifts, or investment offers that arrive unexpectedly. Do not send money, codes, or personal information. Verify the offer through an official and trusted source.";
    }
    if (text.includes("privacy") || text.includes("personal information")) {
        return "Keep your address, phone number, school, passwords, and private photos confidential. Review social media privacy settings and only share information with people you trust.";
    }
    if (text.includes("hello") || text.includes("hi") || text.includes("help")) {
        return "Hello! I can help with strong passwords, phishing, suspicious links, scams, privacy, and cyberbullying. What online safety issue would you like help with?";
    }
    return "I can help you stay safer online. Try asking about strong passwords, phishing, suspicious links, privacy, cyberbullying, or online scams.";
}

async function handleChat(request, response) {
    let payload;

    try {
        payload = await readJsonBody(request);
    } catch (error) {
        sendJson(response, error.statusCode || 400, { error: error.message });
        return;
    }

    const messages = payload && payload.messages;
    const validMessages = Array.isArray(messages)
        && messages.length > 0
        && messages.length <= 8
        && messages.every(message =>
            message
            && (message.role === "user" || message.role === "assistant")
            && typeof message.content === "string"
            && message.content.trim().length > 0
            && message.content.length <= MAX_MESSAGE_LENGTH
        )
        && messages[messages.length - 1].role === "user";

    if (!validMessages) {
        sendJson(response, 400, { error: "Please send a message of up to 1500 characters." });
        return;
    }

    if (!process.env.GEMINI_API_KEY) {
        const lastMessage = messages[messages.length - 1].content;
        sendJson(response, 200, { reply: getLocalSafetyReply(lastMessage) });
        return;
    }

    try {
        const model = process.env.GEMINI_MODEL || "gemini-3.8-flash";
        const aiResponse = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
            {
            method: "POST",
            headers: {
                "x-goog-api-key": process.env.GEMINI_API_KEY,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                systemInstruction: {
                    parts: [{
                        text: "You are the CyberSafe website's online safety assistant. Give clear, kind, practical advice about cybersecurity and personal online safety. Keep answers concise. Never ask for passwords, verification codes, or sensitive personal information. If a situation may involve immediate danger or a crime, encourage the user to contact a trusted adult or the appropriate local authorities. You are educational and cannot guarantee that a message, link, or website is safe."
                    }]
                },
                contents: messages.map(message => ({
                    role: message.role === "assistant" ? "model" : "user",
                    parts: [{ text: message.content }]
                })),
                generationConfig: {
                    maxOutputTokens: 350
                }
            })
        });

        if (!aiResponse.ok) {
            console.error(`Gemini API returned HTTP ${aiResponse.status}.`);
            if (aiResponse.status === 401 || aiResponse.status === 403) {
                const lastMessage = messages[messages.length - 1].content;
                sendJson(response, 200, { reply: getLocalSafetyReply(lastMessage) });
            } else {
                sendJson(response, 502, {
                    error: `Gemini could not answer (HTTP ${aiResponse.status}). Check the API key, model, and API access, then try again.`
                });
            }
            return;
        }

        const result = await aiResponse.json();
        const parts = result.candidates
            && result.candidates[0]
            && result.candidates[0].content
            && result.candidates[0].content.parts;
        const reply = Array.isArray(parts)
            ? parts
                .filter(part => typeof part.text === "string")
                .map(part => part.text)
                .join("")
            : "";

        if (typeof reply !== "string" || !reply.trim()) {
            console.error("Gemini API response did not contain a text reply.");
            sendJson(response, 502, { error: "Gemini did not return a text reply. Please try again." });
            return;
        }

        sendJson(response, 200, { reply: reply.trim() });
    } catch (error) {
        console.error("Gemini API request failed:", error.message);
        sendJson(response, 502, {
            error: "Could not reach the AI service. Check your connection and try again."
        });
    }
}

async function handleRequest(request, response) {
    const requestUrl = new URL(request.url, `http://${request.headers.host || "localhost"}`);

    if (requestUrl.pathname === "/api/chat") {
        if (request.method !== "POST") {
            response.writeHead(405, { "Allow": "POST" });
            response.end("Method Not Allowed");
            return;
        }

        await handleChat(request, response);
        return;
    }

    const file = STATIC_FILES[requestUrl.pathname];

    if (request.method !== "GET" || !file) {
        response.writeHead(404);
        response.end("Not Found");
        return;
    }

    try {
        const contents = await fs.readFile(path.join(__dirname, file[0]));
        response.writeHead(200, {
            "Content-Type": file[1],
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "no-cache, no-store, must-revalidate"
        });
        response.end(contents);
    } catch (error) {
        console.error(`Could not read ${file[0]}:`, error.message);
        response.writeHead(500);
        response.end("Could not load the website.");
    }
}

http.createServer((request, response) => {
    handleRequest(request, response).catch(error => {
        console.error("Request failed:", error.message);
        if (!response.headersSent) {
            sendJson(response, 500, { error: "An unexpected server error occurred." });
        } else {
            response.destroy();
        }
    });
}).listen(PORT, HOST, () => {
    console.log(`CyberSafe website is running at http://${HOST}:${PORT}`);
});
