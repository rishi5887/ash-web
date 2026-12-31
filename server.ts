import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

const ai = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  : null;

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const VALID_CATEGORIES = ['garbage', 'pothole', 'water_leakage', 'damaged_equipment', 'unknown'] as const;

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, aiConfigured: Boolean(ai) });
  });

  app.post('/api/analyze-image', async (req, res) => {
    try {
      const { imageBase64, mimeType, title, description } = req.body ?? {};

      if (typeof imageBase64 !== 'string' || !imageBase64.trim()) {
        res.status(400).json({ error: 'A valid image payload is required.' });
        return;
      }

      if (imageBase64.length > 500_000) {
        res.status(400).json({ error: 'Compressed image exceeds maximum allowed size.' });
        return;
      }

      const normalizedMime =
        typeof mimeType === 'string' && ALLOWED_MIME_TYPES.has(mimeType) ? mimeType : 'image/jpeg';

      // Strip data URL prefix if included
      const rawBase64 = imageBase64.includes(',')
        ? imageBase64.slice(imageBase64.indexOf(',') + 1)
        : imageBase64;

      if (!/^[A-Za-z0-9+/=\s]+$/.test(rawBase64)) {
        res.status(400).json({ error: 'Invalid base64 image encoding.' });
        return;
      }

      if (!ai) {
        res.status(503).json({
          error: 'AI image analysis is not configured. Please choose the category manually.',
          code: 'AI_NOT_CONFIGURED',
        });
        return;
      }

      const safeTitle = typeof title === 'string' ? title.slice(0, 140) : '';
      const safeDescription = typeof description === 'string' ? description.slice(0, 600) : '';

      const promptText = [
        'Inspect this campus maintenance photo for VTU Regional Campus Kalaburagi.',
        'Classify it into one category: garbage, pothole, water_leakage, damaged_equipment, or unknown.',
        'Determine if it shows a genuine campus maintenance or civic infrastructure issue.',
        safeTitle ? `Reporter title: ${safeTitle}` : '',
        safeDescription ? `Reporter description: ${safeDescription}` : '',
      ]
        .filter(Boolean)
        .join('\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        store: false,
        system_instruction:
          'You are a campus maintenance triage assistant. Output strictly concise, factual JSON matching the provided schema. Keep visualDescription and reasoning under 180 characters each.',
        input: [
          {
            type: 'image',
            mime_type: normalizedMime,
            data: rawBase64.replace(/\s+/g, ''),
          },
          {
            type: 'text',
            text: promptText,
          },
        ],
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              predictedCategory: {
                type: 'string',
                enum: ['garbage', 'pothole', 'water_leakage', 'damaged_equipment', 'unknown'],
              },
              confidence: {
                type: 'number',
                description: 'Confidence score between 0 and 1.',
              },
              visualDescription: {
                type: 'string',
                description: 'Brief factual summary of what is visible in the photo.',
              },
              isRelevantCampusIssue: {
                type: 'boolean',
                description: 'True if the photo depicts a relevant campus maintenance issue.',
              },
              reasoning: {
                type: 'string',
                description: 'Short rationale for the predicted category.',
              },
            },
            required: [
              'predictedCategory',
              'confidence',
              'visualDescription',
              'isRelevantCampusIssue',
              'reasoning',
            ],
          },
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: 'The analysis service returned an empty response.' });
        return;
      }

      const parsed = JSON.parse(rawText) as Record<string, unknown>;
      const rawCategory = String(parsed.predictedCategory ?? 'unknown');
      const predictedCategory = VALID_CATEGORIES.includes(
        rawCategory as (typeof VALID_CATEGORIES)[number]
      )
        ? rawCategory
        : 'unknown';

      const confidenceNum = Number(parsed.confidence);
      const confidence = Number.isFinite(confidenceNum)
        ? Math.max(0, Math.min(1, Number(confidenceNum.toFixed(2))))
        : 0.5;

      res.json({
        predictedCategory,
        confidence,
        visualDescription: String(parsed.visualDescription ?? '').slice(0, 580),
        isRelevantCampusIssue: Boolean(parsed.isRelevantCampusIssue),
        reasoning: String(parsed.reasoning ?? '').slice(0, 580),
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unexpected server error';
      const status =
        message.includes('429') || message.toLowerCase().includes('quota')
          ? 429
          : message.includes('403') || message.toLowerCase().includes('api_key')
            ? 403
            : 500;
      console.error('[analyze-image] Error:', message);
      res.status(status).json({
        error:
          status === 429
            ? 'AI analysis quota reached. You can continue submitting your report manually.'
            : 'Unable to analyze this image right now. Please select the category manually.',
      });
    }
  });

  if (isProduction) {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'API route not found.' });
        return;
      }
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(500).send('Application build not found.');
      }
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CampusEye server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
