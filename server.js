import express from 'express';
import dotenv from 'dotenv';
import Groq from 'groq-sdk';

dotenv.config();

const app = express();
app.use(express.json());
app.use(express.static('public'));

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

app.get('/meteo', async (req, res) => {
  const city = req.query.city || 'Roma';
  const oggi = new Date();

  try {
    const risposta = await groq.chat.completions.create({
      model: 'llama-3.3-70b-versatile',
      max_tokens: 8000, // ← aumentato: 7gg × 24h è tanto testo
      messages: [{
        role: 'system',
        content: 'Rispondi SOLO con JSON valido, senza testo prima o dopo, senza blocchi markdown.'
      }, {
        role: 'user',
        content: `Dammi previsioni meteo realistiche per ${city} per i prossimi 7 giorni a partire da oggi ${oggi.toLocaleDateString('it-IT')}.

Rispondi con questo JSON esatto (niente altro):
{
  "citta": "nome città",
  "giorni": [
    {
      "data": "Lunedì 2 Giugno",
      "condizione": "soleggiato|nuvoloso|pioggia|temporale|neve|nebbia|parzialmente nuvoloso",
      "temp_min": numero,
      "temp_max": numero,
      "umidita": numero,
      "vento": numero,
      "ore": [
        { "ora": "00:00", "temp": numero, "condizione": "...", "pioggia": numero },
        { "ora": "03:00", "temp": numero, "condizione": "...", "pioggia": numero },
        { "ora": "06:00", "temp": numero, "condizione": "...", "pioggia": numero },
        { "ora": "09:00", "temp": numero, "condizione": "...", "pioggia": numero },
        { "ora": "12:00", "temp": numero, "condizione": "...", "pioggia": numero },
        { "ora": "15:00", "temp": numero, "condizione": "...", "pioggia": numero },
        { "ora": "18:00", "temp": numero, "condizione": "...", "pioggia": numero },
        { "ora": "21:00", "temp": numero, "condizione": "...", "pioggia": numero }
      ]
    }
  ]
}`
      }]
    });

    const testo = risposta.choices[0].message.content.trim();

    // Log per debug (puoi rimuoverlo dopo)
    const finishReason = risposta.choices[0].finish_reason;
    if (finishReason !== 'stop') {
      console.warn(`⚠️ Risposta troncata! finish_reason: ${finishReason}`);
    }

    // Pulizia markdown residui
    const clean = testo.replace(/^```json\s*|^```\s*|```\s*$/gm, '').trim();

    // Estrai solo la parte JSON (dal primo { all'ultimo })
    const jsonStart = clean.indexOf('{');
    const jsonEnd = clean.lastIndexOf('}');
    if (jsonStart === -1 || jsonEnd === -1) {
      throw new Error('Nessun JSON trovato nella risposta');
    }
    const jsonStr = clean.slice(jsonStart, jsonEnd + 1);

    const dati = JSON.parse(jsonStr);
    res.json(dati);

  } catch (err) {
    console.error('Errore:', err.message);
    res.status(500).json({ error: 'Errore: ' + err.message });
  }
});

app.listen(3000, () => console.log('Server attivo su http://localhost:3000'));s