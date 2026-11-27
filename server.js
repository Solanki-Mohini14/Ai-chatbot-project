import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import fs from 'fs';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const app = express();
const port = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static('public'));

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

function generateTicketId() {
  return 'CMP-' + Math.floor(1000 + Math.random() * 9000);
}

const CANDIDATE_MODELS = [
  process.env.GEMINI_MODEL || 'gemini-3.5-flash',
  'gemini-3.5-flash-lite',
  'gemini-3.8-flash'
].filter(Boolean);

async function generateChatReply(contents, systemInstruction) {
  let lastError = null;
  // Try available models in order in case one is experiencing temporary 503 high demand
  for (const model of CANDIDATE_MODELS) {
    try {
      const response = await ai.models.generateContent({
        model: model,
        contents: contents,
        config: {
          systemInstruction: systemInstruction
        }
      });
      if (response && response.text) {
        return { text: response.text, modelUsed: model };
      }
    } catch (err) {
      console.warn(`Model ${model} failed (${err.status || err.message}). Attempting fallback if available...`);
      lastError = err;
    }
  }
  throw lastError || new Error('All model candidates failed to respond.');
}

app.post('/api/chat', async (req, res) => {
  try {
    const { message, ticketId } = req.body;

    if (!message || !message.trim()) {
      return res.status(400).json({ error: 'Please enter your message or complaint.' });
    }

    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({ error: 'GEMINI_API_KEY is not configured in .env file.' });
    }

    const activeTicket = ticketId || generateTicketId();

    const systemInstruction =
      'You are a polite, professional Customer Complaint Support Chatbot. Your job is to: 1. Acknowledge the customer issue empathetically and clearly. 2. Identify the complaint category (Billing, Delivery, Product Quality, Account/Technical, or General Service) and urgency. 3. Ask politely for any missing key details (such as Order ID, date, or brief issue details) if not provided. 4. Always reference the Ticket ID (' +
      activeTicket +
      ') when logging or updating a complaint. 5. Keep responses structured, clear, and easy to read. Always reply in English.';

    const contents = 'Active Ticket ID: ' + activeTicket + '\nCustomer Message: ' + message;

    const { text } = await generateChatReply(contents, systemInstruction);

    const logEntry = {
      ticketId: activeTicket,
      timestamp: new Date().toISOString(),
      message: message,
      reply: text
    };

    let existing = [];
    try {
      if (fs.existsSync('complaints.json')) {
        const raw = fs.readFileSync('complaints.json', 'utf8');
        existing = JSON.parse(raw || '[]');
      }
    } catch (parseErr) {
      console.warn('Failed to parse complaints.json, resetting to empty array:', parseErr.message);
      existing = [];
    }

    existing.push(logEntry);
    fs.writeFileSync('complaints.json', JSON.stringify(existing, null, 2));

    res.json({
      ticketId: activeTicket,
      reply: text
    });
  } catch (error) {
    console.error('Chat error:', error);
    res.status(500).json({
      error: error.message || 'Failed to process complaint. Please try again shortly.'
    });
  }
});

app.get('/api/complaints', (req, res) => {
  if (!fs.existsSync('complaints.json')) {
    return res.json([]);
  }
  const data = JSON.parse(fs.readFileSync('complaints.json', 'utf8') || '[]');
  res.json(data);
});

app.listen(port, () => {
  console.log('Complaint Chatbot Server running at http://localhost:' + port);
});