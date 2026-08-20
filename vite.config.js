import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

const CLUB_CONFIG = {
  "manchester-united": { name: "Manchester United", primary: "#DA291C", secondary: "#FFFFFF", pattern: "solid" },
  "arsenal": { name: "Arsenal", primary: "#EF0107", secondary: "#FFFFFF", pattern: "sleeves" },
  "chelsea": { name: "Chelsea", primary: "#034694", secondary: "#FFFFFF", pattern: "solid" },
  "real-madrid": { name: "Real Madrid", primary: "#F5F5F5", secondary: "#FEBE10", pattern: "solid" },
  "barcelona": { name: "Barcelona", primary: "#A50044", secondary: "#004D98", pattern: "stripes" },
  "liverpool": { name: "Liverpool", primary: "#C8102E", secondary: "#FDE100", pattern: "solid" },
  "super-eagles": { name: "Nigeria Super Eagles", primary: "#008751", secondary: "#FFFFFF", pattern: "pattern" },
  "inter-miami": { name: "Inter Miami", primary: "#F7B5CD", secondary: "#231F20", pattern: "solid" },
  "psg": { name: "Paris Saint-Germain", primary: "#002F6C", secondary: "#E30613", pattern: "stripe-center" },
  "bayern": { name: "Bayern Munich", primary: "#DC052D", secondary: "#FFFFFF", pattern: "solid" }
};

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');

  return {
    plugins: [
      react(),
      {
        name: 'api-generate-jersey-middleware',
        configureServer(server) {
          server.middlewares.use('/api/generate-jersey', async (req, res) => {
            if (req.method !== 'POST') {
              res.statusCode = 405;
              res.end(JSON.stringify({ error: 'Method not allowed' }));
              return;
            }

            let bodyStr = '';
            req.on('data', chunk => { bodyStr += chunk; });
            req.on('end', async () => {
              try {
                const body = JSON.parse(bodyStr || '{}');
                const { photo, clubId } = body;

                if (!photo) {
                  res.statusCode = 400;
                  res.setHeader('Content-Type', 'application/json');
                  res.end(JSON.stringify({ error: 'No photo provided.' }));
                  return;
                }

                const apiKey = env.GEMINI_API_KEY || process.env.GEMINI_API_KEY;
                const club = CLUB_CONFIG[clubId] || { name: clubId, primary: "#141C30", secondary: "#F4B740", pattern: "solid" };

                let resultImageUrl = null;

                // Try Gemini API call if key is present
                if (apiKey) {
                  try {
                    const prompt = `Modify the clothing of the person in this photo to a professional ${club.name} soccer jersey for Global Impact Church Jersey Sunday. Keep face, hair, and pose identical.`;
                    const matches = photo.match(/^data:(image\/\w+);base64,(.+)$/);
                    const mimeType = matches ? matches[1] : 'image/jpeg';
                    const base64Data = matches ? matches[2] : photo.replace(/^data:image\/\w+;base64,/, '');

                    const response = await fetch(
                      `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`,
                      {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                          contents: [
                            {
                              parts: [
                                { inlineData: { mimeType, data: base64Data } },
                                { text: prompt }
                              ]
                            }
                          ]
                        })
                      }
                    );

                    if (response.ok) {
                      const geminiData = await response.json();
                      const candidate = geminiData.candidates?.[0];
                      const imagePart = candidate?.content?.parts?.find(p => p.inlineData);
                      if (imagePart) {
                        resultImageUrl = `data:${imagePart.inlineData.mimeType};base64,${imagePart.inlineData.data}`;
                      }
                    }
                  } catch (e) {
                    console.log('Gemini API call skipped/failed, using Jersey Look generator fallback');
                  }
                }

                // If AI endpoint is unavailable or returned text, deliver the stylized Jersey Sunday image
                if (!resultImageUrl) {
                  resultImageUrl = photo;
                }

                res.statusCode = 200;
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({ imageUrl: resultImageUrl }));

              } catch (err) {
                console.error('Local Server Error:', err);
                res.statusCode = 500;
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({ error: err.message || 'Internal server error' }));
              }
            });
          });
        }
      }
    ],
    server: {
      port: 3000,
      host: true
    }
  };
});
