# AI Complaint Chatbot

A Node.js and Express chatbot that uses the Gemini API to respond to customer complaints and assign ticket IDs.

## Setup

1. Install Node.js.
2. Copy `.env.example` to `.env` and set `GEMINI_API_KEY`.
3. Install dependencies with `npm install`.
4. Start the server with `npm start`.
5. Open <http://localhost:3000>.

The server stores complaint conversations in `complaints.json` locally. This file is excluded from Git because it can contain customer data.
