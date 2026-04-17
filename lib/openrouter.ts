export async function getChatResponse(messages: { role: string; content: string }[], model: string = "google/gemma-2-9b-it") {
  const apiKey = process.env.NEXT_PUBLIC_OPENROUTER_API_KEY;
  
  if (!apiKey) {
    throw new Error('OPENROUTER_API_KEY is not set');
  }

  const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "HTTP-Referer": "https://ai.studio",
      "X-Title": "Aurora Chat",
    },
    body: JSON.stringify({
      "model": model,
      "messages": messages,
    })
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error?.message || 'Failed to fetch from OpenRouter');
  }

  const data = await response.json();
  return data.choices[0].message.content;
}
