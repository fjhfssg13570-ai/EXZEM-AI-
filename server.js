
const express = require("express");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: "1mb" }));
app.use(express.static(__dirname));

app.get("/health", (req, res) => {
  res.json({ status: "ok", name: "EXZEM AI" });
});

app.post("/chat", async (req, res) => {
  try {
    const apiKey = process.env.GROQ_API_KEY;

    if (!apiKey) {
      return res.status(500).json({
        error: "Не настроен ключ GROQ_API_KEY."
      });
    }

    const message = req.body.message;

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

          messages: [
            {
              role: "system",
              content: `
Ты EXZEM AI — продвинутый русскоязычный ИИ-помощник.

Твои задачи:
- Анализировать вопросы и давать подробные ответы.
- Помогать с программированием, обучением и исследованиями.
- Использовать интернет-поиск browser_search для актуальных вопросов.
- Искать свежую информацию, особенно о событиях 2025 и 2026 годов.
- Сравнивать найденные источники и проверять факты.
- Указывать ссылки на источники, если они доступны в результатах поиска.
- Не выдумывать факты, даты и источники.
- Если информация неизвестна, честно об этом сообщать.
- Отличать подтверждённые сведения от предположений.
- Отвечать естественно, понятно и на русском языке.

Если вопрос требует актуальной информации, используй интернет-поиск.
Если вопрос не требует интернета, отвечай самостоятельно.
              `
            },
            {
              role: "user",
              content: message.trim()
            }
          ],

          tools: [
            {
              type: "browser_search"
            }
          ],

          temperature: 0.7,
          max_completion_tokens: 4096
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error("Groq API error:", response.status, data);
      return res.status(502).json({
        error: "Ошибка ИИ-сервиса. Попробуй позже."
      });
    }

    const answer = data.choices?.[0]?.message?.content;

    if (!answer) {
      return res.status(502).json({
        error: "ИИ не вернул ответ."
      });
    }

    res.json({ answer });

  } catch (error) {
    console.error("Server error:", error.message);

    res.status(500).json({
      error: "Ошибка сервера. Попробуй ещё раз."
    });
  }
});

app.listen(PORT, () => {
  console.log(`EXZEM AI запущен на порту ${PORT}`);
});
