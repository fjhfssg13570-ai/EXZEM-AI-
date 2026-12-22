const express = require("express");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: "1mb" }));
app.use(express.static(__dirname));

const SYSTEM_PROMPT = `
Ты EXZEM AI — интеллектуальный русскоязычный помощник.

Твои возможности:
- Анализируй вопросы глубоко и последовательно.
- Используй интернет-поиск для актуальных вопросов.
- Учитывай события 2025 и 2026 годов.
- Сравнивай несколько независимых источников.
- Проверяй даты публикаций и даты событий.
- Давай ссылки на источники, если они доступны.
- Не выдавай прогнозы за свершившиеся события.
- Не придумывай ссылки, цитаты и факты.
- Если источники противоречат друг другу, объясняй это.
- Честно сообщай, если информация не подтверждена.
- Учитывай предыдущие сообщения пользователя.
- Отвечай подробно, понятно и на русском языке.

Не утверждай, что проверил источник,
если фактически не смог его проверить.
`;

app.get("/health", (req, res) => {
  res.json({
    status: "ok",
    name: "EXZEM AI"
  });
});

app.post("/chat", async (req, res) => {
  try {
    const apiKey = process.env.GROQ_API_KEY;

    if (!apiKey) {
      return res.status(500).json({
        error: "Не настроен ключ GROQ_API_KEY в Render."
      });
    }

    const message = req.body.message;
    const history = req.body.messages;

    if (typeof message !== "string" || !message.trim()) {
      return res.status(400).json({
        error: "Напиши сообщение."
      });
    }

    if (message.length > 10000) {
      return res.status(400).json({
        error: "Сообщение слишком длинное."
      });
    }

    const safeHistory = Array.isArray(history)
      ? history
          .filter(item =>
            item &&
            ["user", "assistant"].includes(item.role) &&
            typeof item.content === "string"
          )
          .slice(-20)
          .map(item => ({
            role: item.role,
            content: item.content.slice(0, 10000)
          }))
      : [];

    const messages = [
      {
        role: "system",
        content: SYSTEM_PROMPT
      },
      ...safeHistory,
      {
        role: "user",
        content: message.trim()
      }
    ];

    const response = await fetch(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${apiKey}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: "openai/gpt-oss-20b",
          messages: messages,
          tools: [
            {
              type: "browser_search"
            }
          ],
          citation_options: "disabled",
          temperature: 0.7,
          max_completion_tokens: 4096
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error(
        "Groq error:",
        response.status,
        data
      );

      return res.status(502).json({
        error: "Ошибка ИИ-сервиса. Проверь журналы Render."
      });
    }

    const answer = data.choices?.[0]?.message?.content;

    if (!answer || typeof answer !== "string") {
      console.error("Empty AI response:", data);

      return res.status(502).json({
        error: "ИИ не вернул текстовый ответ."
      });
    }

    return res.json({
      answer: answer
    });

  } catch (error) {
    console.error("Server error:", error.message);

    return res.status(500).json({
      error: "Ошибка сервера. Попробуй ещё раз."
    });
  }
});

app.listen(PORT, () => {
  console.log(`EXZEM AI запущен на порту ${PORT}`);
});
