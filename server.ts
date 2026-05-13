import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import axios from "axios";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '50mb' }));

  const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      }
    }
  });

  // AI Auto Edit Endpoint
  app.post("/api/ai/auto-edit", async (req, res) => {
    try {
      let { imageData } = req.body;
      if (!imageData) {
        return res.status(400).json({ error: "Image data is required" });
      }

      let base64Data = "";
      let mimeType = "image/jpeg";

      if (imageData.startsWith("http")) {
        console.log(`Fetching image from URL: ${imageData}`);
        const imageResponse = await axios.get(imageData, { responseType: 'arraybuffer' });
        base64Data = Buffer.from(imageResponse.data, 'binary').toString('base64');
        mimeType = String(imageResponse.headers['content-type'] || 'image/jpeg');
      } else {
        // Extract mime type if present
        const matches = imageData.match(/^data:([^;]+);base64,/);
        if (matches) {
          mimeType = matches[1];
        }
        // Remove the prefix
        base64Data = imageData.split(',')[1] || imageData;
      }

      if (!base64Data) {
        throw new Error("Failed to extract image data");
      }

      console.log(`Processing AI auto-edit request. MimeType: ${mimeType}, Data Length: ${base64Data.length}`);

      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: {
          parts: [
            { text: "You are a world-class digital colorist and photo editor. Analyze this image carefully. Your goal is a balanced, commercial-grade look with perfect exposure. \n\nIMPORTANT GUIDELINES:\n1. EXPOSURE: If the image is dark or under-exposed, you MUST increase exposure (values 110-150). 100 is neutral. NEVER crush blacks unless it's a specific artistic choice. Prefer a brighter, well-lit look.\n2. CONTRAST: Normalize flat images. If the image is 'log' or flat, increase contrast (110-140).\n3. SHADOWS & HIGHLIGHTS: Use these to balance the dynamic range. Lift shadows if the image is too dark in the corners or subject.\n4. COLOR: Apply a high-end cinematic grade. Subtle temperature and tint shifts are good.\n5. CROP: Decide if the image would look better as a square profile photo or artistic thumbnail.\n\nADJUSTMENT RANGES:\n- exposure (0-200, 100=neutral)\n- contrast (0-200, 100=neutral)\n- highlights (-100 to 100, 0=neutral)\n- shadows (-100 to 100, 0=neutral)\n- saturation (0-200, 100=neutral)\n- temperature (-100 to 100, 0=neutral)\n- tint (-100 to 100, 0=neutral)\n- vibrance (-100 to 100, 0=neutral)\n- clarity (-20 to 20, 0=neutral)\n- vignette (0-100, 0=neutral)\n\nReturn EXACTLY a JSON object." },
            { inlineData: { data: base64Data, mimeType } }
          ]
        },
        config: {
          systemInstruction: "You are a professional colorist and photo editor. Your task is to provide optimal editing parameters in JSON format based on image analysis.",
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              exposure: { type: Type.NUMBER },
              contrast: { type: Type.NUMBER },
              highlights: { type: Type.NUMBER },
              shadows: { type: Type.NUMBER },
              saturation: { type: Type.NUMBER },
              temperature: { type: Type.NUMBER },
              tint: { type: Type.NUMBER },
              vibrance: { type: Type.NUMBER },
              clarity: { type: Type.NUMBER },
              vignette: { type: Type.NUMBER },
              cropToSquare: { type: Type.BOOLEAN }
            },
            required: ["exposure", "contrast", "highlights", "shadows", "saturation", "temperature", "tint", "vibrance", "clarity", "vignette", "cropToSquare"]
          }
        }
      });

      const responseText = response.text || "";
      console.log("AI Response received (length):", responseText.length);
      
      if (!responseText.trim()) {
        throw new Error("AI returned an empty response.");
      }

      const cleanJson = responseText.replace(/```json|```/g, "").trim();
      try {
        const result = JSON.parse(cleanJson);
        res.json(result);
      } catch (parseError) {
        console.error("JSON Parse Error. Raw response:", responseText);
        throw new Error("AI returned invalid JSON format.");
      }
    } catch (error) {
      console.error("AI Error:", error);
      res.status(500).json({ 
        error: "Failed to process image with AI", 
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
