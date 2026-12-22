const express = require("express");
const cors = require("cors");
const OpenAI = require("openai");

const app = express();

app.use(cors());
app.use(express.json());

const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

app.post("/chat", async (req, res) => {
  try {
    const { message } = req.body;

    if (!message || typeof message !== "string") {
      return res.status(400).json({
        error: "Напиши сообщение"
      });
    }

    const response = await client.responses.create({
      model: "gpt-6",
      instructions: "Ты EXZEM AI, полезный русскоязычный помощник. Отвечай понятно, помогай с программированием, анализом и созданием проектов.",
      input: message
    });

    res.json({
      reply: response.output_text
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({
      error: "Ошибка при обращении к искусственному интеллекту"
    });
  }
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log("EXZEM AI запущен");
});
