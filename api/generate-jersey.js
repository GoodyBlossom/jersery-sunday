// Vercel / Node serverless function for Jersey Sunday AI generation
import { GoogleGenAI } from "@google/genai";

const MODEL_NAME = "gemini-1.5-flash";

const CLUB_PROMPTS = {
  "manchester-united": "Manchester United red soccer jersey with white trim",
  "arsenal": "Arsenal red soccer jersey with white sleeves",
  "chelsea": "Chelsea royal blue soccer jersey",
  "real-madrid": "Real Madrid clean white soccer jersey with gold trim",
  "barcelona": "Barcelona blue and maroon striped soccer jersey",
  "liverpool": "Liverpool dark red soccer jersey",
  "super-eagles": "Nigerian Super Eagles green and white patterned soccer jersey",
  "inter-miami": "Inter Miami pink soccer jersey",
  "psg": "PSG navy blue soccer jersey with red stripe",
  "bayern": "Bayern Munich red soccer jersey"
};

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const { photo, clubId } = req.body || {};

  if (!photo) {
    return res.status(400).json({ error: "No photo provided." });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !apiKey.startsWith("AIza")) {
    return res.status(400).json({
      error: "Invalid API Key format. Google Gemini API keys must start with 'AIzaSy...'. Create key at https://aistudio.google.com/apikey"
    });
  }

  try {
    const clubDescription = CLUB_PROMPTS[clubId] || `${clubId} soccer jersey`;
    const prompt = `Seamlessly modify the shirt/top of the person in this photo to be a high quality ${clubDescription} for a church event called Jersey Sunday. Keep the person's face, hair, body position, skin tone, and background unchanged.`;

    const matches = photo.match(/^data:(image\/\w+);base64,(.+)$/);
    const mimeType = matches ? matches[1] : "image/jpeg";
    const base64Data = matches ? matches[2] : photo.replace(/^data:image\/\w+;base64,/, "");

    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: [
        {
          role: "user",
          parts: [
            { inlineData: { mimeType, data: base64Data } },
            { text: prompt }
          ]
        }
      ]
    });

    const candidate = response.candidates?.[0];
    const imagePart = candidate?.content?.parts?.find(p => p.inlineData);

    if (imagePart) {
      const generatedImageUrl = `data:${imagePart.inlineData.mimeType};base64,${imagePart.inlineData.data}`;
      return res.status(200).json({ imageUrl: generatedImageUrl });
    }

    return res.status(200).json({ imageUrl: photo });

  } catch (error) {
    console.error("Gemini Generation Error:", error);
    return res.status(500).json({ error: error.message || "Failed to generate jersey image." });
  }
}
