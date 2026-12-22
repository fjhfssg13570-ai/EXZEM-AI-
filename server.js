const express = require("express");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: "1mb" }));
app.use(express.static(__dirname));

const SYSTEM_PROMPT = `
Ты EXZEM AI — интеллектуальный русскоязычный помощник.

ТЕКУЩАЯ ДАТА И ВРЕМЯ:
{{CURRENT_DATE}}

ОБЩИЕ ПРАВИЛА:
- Отвечай на русском языке, если пользователь не попросил другой язык.
- Анализируй вопросы внимательно и последовательно.
- Учитывай историю текущего разговора.
- Не придумывай факты, события, источники и ссылки.
- Если не знаешь ответ, честно скажи об этом.

ИНТЕРНЕТ-ПОИСК:
- Используй browser_search для новостей, актуальных событий,
  свежих данных, цен, изменений и других вопросов,
  где важна информация из интернета.
- Для обычных вопросов, не требующих свежих данных,
  можешь отвечать без поиска.
- Для новостей обязательно проверяй дату публикации
  и дату самого события.
- Не выдавай старые новости за сегодняшние.
- По возможности сравнивай минимум два независимых источника.
- Не называй информацию подтверждённой, если её подтверждает
  только один источник.
- Если источники расходятся, объясни это.

ИСТОЧНИКИ:
- Указывай название публикации и название издания.
- Добавляй полную ссылку на материал, только если она
  действительно доступна в результатах поиска.
- Не придумывай URL.
- Не используй одно название СМИ как доказательство.
- Если ссылку получить не удалось, прямо сообщи об этом.
- Разделяй подтверждённые факты и неподтверждённые сообщения.

ФОРМАТ НОВОСТЕЙ:
1. Заголовок.
2. Краткое содержание.
3. Дата публикации и дата события, если известны.
4. Источники.
5. Статус проверки: подтверждено, частично подтверждено
   или пока не подтверждено.

ВАЖНО:
Никогда не утверждай, что проверил несколько источников,
если фактически этого не сделал.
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

    const currentDate = new Intl.DateTimeFormat("ru-RU", {
      timeZone: "Europe/Berlin",
      dateStyle: "full",
      timeStyle: "short"
    }).format(new Date());

    const systemPrompt = SYSTEM_PROMPT.replace(
      "{{CURRENT_DATE}}",
      currentDate
    );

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
        content: systemPrompt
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
        signal: AbortSignal.timeout(90000),
        body: JSON.stringify({
          model: "openai/gpt-oss-20b",
          messages,
          tools: [
            {
              type: "browser_search"
            }
          ],
          tool_choice: "auto",
          citation_options: "disabled",
          reasoning_effort: "low",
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
        error: "Ошибка ИИ-сервиса. Попробуй позже."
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
      answer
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
