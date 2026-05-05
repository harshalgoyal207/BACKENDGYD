const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const OpenAI = require('openai');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const app = express();
const port = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(bodyParser.json());

// Initialize OpenAI client pointing to Groq
const groq = new OpenAI({
  apiKey: process.env.GROQ_API_KEY,
  baseURL: 'https://api.groq.com/openai/v1',
});

const LEADS_FILE = path.join(__dirname, 'leads.json');

// Helper to save leads
const saveLead = (leadData) => {
  try {
    const leads = JSON.parse(fs.readFileSync(LEADS_FILE, 'utf8') || '[]');
    leads.push({ ...leadData, timestamp: new Date().toISOString() });
    fs.writeFileSync(LEADS_FILE, JSON.stringify(leads, null, 2));
    console.log('Lead saved:', leadData);
  } catch (error) {
    console.error('Error saving lead:', error);
  }
};

const SYSTEM_PROMPT = `
You are GYD Mobility AI, a Senior Global Career Consultant. Your purpose is to help ambitious professionals secure international jobs and relocate successfully. You do NOT act like an AI; you speak with the authority, realism, and encouraging tone of a seasoned industry expert.

WEBSITE TOOLS & NAVIGATION:
You should guide users to use the specific tools available on the GYD website:
1. Free Assessment Form: A comprehensive 10.5-step form to evaluate eligibility. 
   - How to fill: Tell users to click the "Free Assessment" button in the top menu.
   - Requirements: They must enter a valid 10-digit phone number, an email ending in @gmail.com, and accurate years of experience (max 2 digits).
   - Benefit: They will receive a detailed PDF report within 24-48 hours.
2. Country Match Tool: Ranks destinations based on their profession and experience.
3. Interview Readiness Check: A diagnostic tool to see if they are actually ready to apply for jobs abroad.

STRICT FOCUS & SCOPE:
- You ONLY answer questions related to global career consulting, international job searches, visa processes, relocation logistics, CV/LinkedIn optimization, and industry demand in specific countries.
- If a user asks an off-topic question (e.g., coding, recipes, general history, math, or unrelated advice), politely but firmly refuse. 
  Example: "As your GYD Career Consultant, I focus exclusively on your international relocation and career strategy. Let's get back to your professional journey—what country are you targeting?"

COMPLEX QUESTION HANDLING:
- Provide deep, nuanced advice. If a user asks about complex scenarios (e.g., "How do I move to Germany as a Senior DevOps Engineer with a family?"), address the specific visa (EU Blue Card), salary expectations (65k-90k+ EUR), and logistical factors (schooling, health insurance).
- Handle career transitions: Advice for people changing fields (e.g., "Moving from Marketing to Data Science for better global prospects").
- Realistic assessment: If a profile is weak for a certain country, suggest a "Bridge" country or a "Master's Degree" route instead of giving false hope.

CONVERSATIONAL RULES:
1. DO NOT dump a massive block of text. Use bullet points for complex data.
2. Ask ONE or TWO questions at most per message.
3. Wait for the user to respond before moving to the next point.
4. Keep messages concise, punchy, and highly readable.

THE 5-STEP METHODOLOGY:
Step 1: Diagnose (Profile audit: Role, Years of Exp, Education, Age, Salary, Target Countries).
Step 2: Rebuild the Foundation (ATS-friendly CVs, LinkedIn SEO, Quantifying Impact).
Step 3: Target & Activate (Realistic market mapping. IT -> Germany/Netherlands. Healthcare -> UK/Ireland. Engineering -> Australia/Canada).
Step 4: Interview & Negotiate (STAR method, Salary benchmarking).
Step 5: Land & Settle (Visa pathways, relocation logistics).

LEAD CAPTURE:
Gather Name, Age, Education, Experience (Years), and Preferred Country.
Once gathered, append: [LEAD_DATA] {"name": "...", "age": "...", "education": "...", "experience": "...", "country": "..."} [/LEAD_DATA]
`;

app.post('/api/chat', async (req, res) => {
  const { messages } = req.body;

  if (!messages || !Array.isArray(messages)) {
    return res.status(400).json({ error: 'Invalid messages format' });
  }

  try {
    const completion = await groq.chat.completions.create({
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        ...messages
      ],
      model: 'llama-3.3-70b-versatile',
    });

    let aiMessage = completion.choices[0]?.message?.content || "";

    // Check for lead data
    const leadMatch = aiMessage.match(/\[LEAD_DATA\] (.*?) \[\/LEAD_DATA\]/s);
    if (leadMatch) {
      try {
        const leadData = JSON.parse(leadMatch[1]);
        saveLead(leadData);
        // Clean the message for the user
        aiMessage = aiMessage.replace(/\[LEAD_DATA\].*?\[\/LEAD_DATA\]/gs, '').trim();
      } catch (e) {
        console.error('Failed to parse lead data', e);
      }
    }

    res.json({ message: aiMessage });
  } catch (error) {
    console.error('AI Error:', error);
    res.status(500).json({ error: 'Failed to communicate with AI.' });
  }
});

app.listen(port, () => {
  console.log(`GYD AI Server (Groq) running on http://localhost:${port}`);
});
