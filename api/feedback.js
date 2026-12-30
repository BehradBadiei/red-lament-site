// Vercel function: receives the feedback form and sends it to you on Telegram.
// Needs two Environment Variables in Vercel: TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID.
const recent = new Map(); // simple limit; resets whenever Vercel restarts the function

module.exports = async function handler(req, res) {
  const wantsJson = String(req.headers.accept || "").includes("application/json");
  const answer = (code, why) => {
    if (wantsJson) return res.status(code).json(why ? { ok: false, why } : { ok: true });
    res.writeHead(303, { Location: why ? "/#feedback" : "/#sent" });
    res.end();
  };
  if (req.method !== "POST") return answer(405, "method");

  const body = req.body && typeof req.body === "object" ? req.body : {};
  const field = (k, max) => (typeof body[k] === "string" ? body[k].trim().slice(0, max) : "");
  if (field("website", 200)) return answer(200); // spam trap
  const name = field("name", 60);
  const text = field("text", 4000);
  if (!name || !text) return answer(400, "empty");

  const ip = String(req.headers["x-forwarded-for"] || "").split(",")[0];
  const now = Date.now();
  const times = (recent.get(ip) || []).filter((t) => now - t < 3600000);
  if (times.length >= 5) return answer(429, "many");

  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chat = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chat) return answer(500, "setup");
  try {
    const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chat, text: `Red Lament feedback\nFrom: ${name}\n\n${text}`.slice(0, 4096) }),
    });
    if (!r.ok) return answer(502, "store");
  } catch {
    return answer(502, "store");
  }
  recent.set(ip, [...times, now]);
  answer(200);
};
