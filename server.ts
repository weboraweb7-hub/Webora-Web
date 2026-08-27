import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

// Derive __filename and __dirname safely for ESM
const __filename = typeof fileURLToPath === 'function' ? fileURLToPath(import.meta.url) : '';
const __dirname = __filename ? path.dirname(__filename) : process.cwd();

interface Lead {
  fullName: string;
  businessName: string;
  whatsappNumber: string;
  email: string;
  businessCategory: string;
  currentWebsite?: string;
  businessDescription: string;
  websiteType: string;
  approximateBudget: string;
  additionalRequirements?: string;
  createdAt: string;
}

const memoryLeads: Lead[] = [];

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // Health check endpoint
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', agency: 'Webora Web', time: new Date().toISOString() });
  });

  // Get all captured leads
  app.get('/api/leads', (req, res) => {
    res.json({ status: 'success', count: memoryLeads.length, leads: memoryLeads });
  });

  // Submit new lead
  app.post('/api/leads', async (req, res) => {
    try {
      const {
        fullName,
        businessName,
        whatsappNumber,
        email,
        businessCategory,
        currentWebsite,
        businessDescription,
        websiteType,
        approximateBudget,
        additionalRequirements,
      } = req.body;

      if (!fullName || !businessName || !whatsappNumber || !email) {
        return res.status(400).json({ error: 'Missing required lead fields' });
      }

      const newLead: Lead = {
        fullName,
        businessName,
        whatsappNumber,
        email,
        businessCategory: businessCategory || 'General Business',
        currentWebsite: currentWebsite || 'None',
        businessDescription: businessDescription || '',
        websiteType: websiteType || 'Business Website',
        approximateBudget: approximateBudget || 'Standard',
        additionalRequirements: additionalRequirements || '',
        createdAt: new Date().toISOString(),
      };

      memoryLeads.unshift(newLead);

      // Forward to Google Sheets Webhook if configured in environment
      const webhookUrl = process.env.GOOGLE_SHEETS_WEBHOOK_URL;
      if (webhookUrl && webhookUrl.startsWith('http')) {
        try {
          await fetch(webhookUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(newLead),
          });
        } catch (webhookErr) {
          console.warn('Webhook forwarding warning:', webhookErr);
        }
      }

      return res.status(201).json({
        status: 'success',
        message: 'Lead captured successfully by Webora Web',
        lead: newLead,
      });
    } catch (err) {
      console.error('Error processing lead:', err);
      return res.status(500).json({ error: 'Internal Server Error' });
    }
  });

  // Vite middleware for development vs static asset serving in production
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Webora Web agency server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Webora Web server:', err);
});
