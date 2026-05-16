const http = require("http");
const fs = require("fs");
const path = require("path");
const { URL } = require("url");

const root = __dirname;
const port = Number(process.env.PORT || 4174);

loadEnvFile(".env");
loadEnvFile(".env.local");

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml"
};

const fallbackSongs = [
  {
    id: "jfKfPfyJRdk",
    title: "Lofi Girl - beats to relax/study to",
    description: "Direct fallback video. Add YOUTUBE_API_KEY for live top results.",
    channel: "YouTube",
    thumbnail: "https://i.ytimg.com/vi/jfKfPfyJRdk/hqdefault.jpg",
    url: "https://www.youtube.com/watch?v=jfKfPfyJRdk"
  },
  {
    id: "5qap5aO4i9A",
    title: "Lofi hip hop radio",
    description: "Direct fallback video. Add YOUTUBE_API_KEY for live top results.",
    channel: "YouTube",
    thumbnail: "https://i.ytimg.com/vi/5qap5aO4i9A/hqdefault.jpg",
    url: "https://www.youtube.com/watch?v=5qap5aO4i9A"
  },
  {
    id: "DWcJFNfaw9c",
    title: "Rainy night jazz",
    description: "Direct fallback video. Add YOUTUBE_API_KEY for live top results.",
    channel: "YouTube",
    thumbnail: "https://i.ytimg.com/vi/DWcJFNfaw9c/hqdefault.jpg",
    url: "https://www.youtube.com/watch?v=DWcJFNfaw9c"
  }
];

function loadEnvFile(filename) {
  const filePath = path.join(root, filename);
  if (!fs.existsSync(filePath)) return;

  const lines = fs.readFileSync(filePath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const index = trimmed.indexOf("=");
    if (index === -1) continue;
    const key = trimmed.slice(0, index).trim();
    const value = trimmed.slice(index + 1).trim().replace(/^["']|["']$/g, "");
    if (key && !process.env[key]) process.env[key] = value;
  }
}

function sendJson(res, status, body) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  });
  res.end(JSON.stringify(body));
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > 1_000_000) {
        reject(new Error("Request body is too large."));
        req.destroy();
      }
    });
    req.on("end", () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error("Invalid JSON body."));
      }
    });
    req.on("error", reject);
  });
}

function serveStatic(req, res) {
  const requestUrl = new URL(req.url, `http://${req.headers.host}`);
  const pathname = decodeURIComponent(requestUrl.pathname);
  const relativePath = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
  const filePath = path.resolve(root, relativePath);

  if (!filePath.startsWith(root)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }

  fs.readFile(filePath, (error, data) => {
    if (error) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { "Content-Type": mimeTypes[ext] || "application/octet-stream" });
    res.end(data);
  });
}

function fallbackAnalysis(diary) {
  const lower = String(diary || "").toLowerCase();
  const mood = lower.includes("focus") || lower.includes("work")
    ? "Clear focus"
    : lower.includes("lonely") || lower.includes("sad")
      ? "Blue afterglow"
      : lower.includes("happy") || lower.includes("bright")
        ? "Light spark"
        : "Quiet night";

  return {
    title: mood,
    match: mood === "Quiet night" ? "Rainy Neon Drive" : `${mood} playlist`,
    scores: {
      calm: mood === "Light spark" ? 48 : 78,
      melancholy: mood === "Blue afterglow" ? 86 : 42,
      energy: mood === "Light spark" ? 78 : 34
    },
    keywords: mood === "Clear focus"
      ? ["focus", "flow", "minimal", "steady beat"]
      : mood === "Light spark"
        ? ["hopeful", "fresh", "warm pop", "new start"]
        : ["rain", "night", "soft synth", "city lights"],
    colors: mood === "Light spark" ? ["#ffe082", "#ff4f9a", "#69f0ae"] : ["#69ddff", "#8d62ff", "#ff4f9a"],
    youtubeQuery: mood === "Clear focus" ? "deep focus electronic no vocals" : `${mood} music playlist`
  };
}

async function analyzeWithOpenAI(diary) {
  if (!process.env.OPENAI_API_KEY) {
    return { source: "fallback", analysis: fallbackAnalysis(diary) };
  }

  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${process.env.OPENAI_API_KEY}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: process.env.OPENAI_MODEL || "gpt-5.4-mini",
      instructions: "You analyze diary entries for a music diary app. Return compact JSON only.",
      input: `Analyze this diary and recommend a YouTube music search query:\n\n${diary}`,
      text: {
        format: {
          type: "json_schema",
          name: "mood_analysis",
          strict: true,
          schema: {
            type: "object",
            additionalProperties: false,
            required: ["title", "match", "scores", "keywords", "colors", "youtubeQuery"],
            properties: {
              title: { type: "string" },
              match: { type: "string" },
              scores: {
                type: "object",
                additionalProperties: false,
                required: ["calm", "melancholy", "energy"],
                properties: {
                  calm: { type: "number" },
                  melancholy: { type: "number" },
                  energy: { type: "number" }
                }
              },
              keywords: {
                type: "array",
                items: { type: "string" }
              },
              colors: {
                type: "array",
                items: { type: "string" }
              },
              youtubeQuery: { type: "string" }
            }
          }
        }
      }
    })
  });

  const body = await response.json();
  if (!response.ok) {
    throw new Error(body.error?.message || "OpenAI request failed.");
  }

  const text = body.output_text || body.output?.flatMap((item) => item.content || []).find((item) => item.type === "output_text")?.text;
  if (!text) throw new Error("OpenAI returned no text.");
  return { source: "openai", analysis: JSON.parse(text) };
}

async function searchYouTube(query) {
  if (!process.env.YOUTUBE_API_KEY) {
    return { source: "fallback", songs: fallbackSongs };
  }

  const params = new URLSearchParams({
    part: "snippet",
    type: "video",
    videoCategoryId: "10",
    maxResults: "6",
    q: query || "mood music playlist",
    key: process.env.YOUTUBE_API_KEY
  });

  let response;
  let body;
  try {
    response = await fetch(`https://www.googleapis.com/youtube/v3/search?${params}`);
    body = await response.json();
  } catch (error) {
    return {
      source: "fallback",
      warning: error.message || "YouTube request failed.",
      songs: fallbackSongs
    };
  }
  if (!response.ok) {
    return {
      source: "fallback",
      warning: body.error?.message || "YouTube request failed.",
      songs: fallbackSongs
    };
  }

  const songs = (body.items || []).map((item) => ({
    id: item.id.videoId,
    title: item.snippet.title,
    description: item.snippet.channelTitle,
    channel: item.snippet.channelTitle,
    thumbnail: item.snippet.thumbnails?.high?.url || item.snippet.thumbnails?.medium?.url || item.snippet.thumbnails?.default?.url,
    url: `https://www.youtube.com/watch?v=${item.id.videoId}`
  }));

  return { source: "youtube", songs: songs.length ? songs : fallbackSongs };
}

const server = http.createServer(async (req, res) => {
  try {
    if (req.method === "POST" && req.url === "/api/analyze") {
      const { diary } = await readJson(req);
      if (!diary || String(diary).trim().length < 3) {
        sendJson(res, 400, { error: "Write a little more diary text first." });
        return;
      }
      sendJson(res, 200, await analyzeWithOpenAI(String(diary).slice(0, 4000)));
      return;
    }

    if (req.method === "POST" && req.url === "/api/recommend") {
      const { query, keywords, mood } = await readJson(req);
      const searchQuery = query || [mood, ...(keywords || []), "music playlist"].filter(Boolean).join(" ");
      sendJson(res, 200, await searchYouTube(searchQuery));
      return;
    }

    if (req.method === "GET") {
      serveStatic(req, res);
      return;
    }

    sendJson(res, 405, { error: "Method not allowed." });
  } catch (error) {
    sendJson(res, 500, { error: error.message || "Server error." });
  }
});

server.listen(port, () => {
  console.log(`MoodTune is running at http://localhost:${port}`);
});
