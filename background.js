/**
 * AI Mail Assistant - Background Script
 * Handles message processing and AI API communication with streaming support
 */

// Default prompts
const DEFAULT_PROMPTS = {
  translate: `Translate the following email content to {target_lang}. Keep the formatting and structure of the original email. Only output the translated content, no explanations.

Email content:
{content}`,
  summarize: `Please summarize the following email content concisely. Include:
1. Main topic/subject
2. Key points (bullet points)
3. Any action items or requests
4. Important dates or deadlines if mentioned

Email content:
{content}`,
  summarizeCN: `请用中文总结以下邮件内容。请包含：
1. 主题概要
2. 关键要点（列表形式）
3. 需要采取的行动或请求
4. 重要日期或截止时间（如有）

邮件内容：
{content}`,
  codeReview: `Analyze the code snippets in the following email content. For each code block:
1. Identify the programming language
2. Review for potential bugs or issues
3. Suggest improvements or optimizations
4. Note any security concerns

Email content:
{content}`,
  diffReview: `Review the following code diff/changes from a version control notification email:
1. Summarize what changes were made
2. Identify potential issues or bugs in the changes
3. Suggest improvements
4. Note any security concerns
5. Rate the overall quality of changes (1-5)

Email content:
{content}`
};

// Configuration cache
let config = null;

// Active streaming connections
const activeStreams = new Map();

/**
 * Load configuration from storage
 */
async function loadConfig() {
  const result = await browser.storage.local.get([
    'apiEndpoint',
    'apiKey',
    'model',
    'targetLanguage',
    'prompts'
  ]);

  config = {
    apiEndpoint: result.apiEndpoint || 'https://api.openai.com/v1',
    apiKey: result.apiKey || '',
    model: result.model || 'gpt-3.5-turbo',
    targetLanguage: result.targetLanguage || 'Chinese',
    prompts: {
      translate: result.prompts?.translate || DEFAULT_PROMPTS.translate,
      summarize: result.prompts?.summarize || DEFAULT_PROMPTS.summarize,
      summarizeCN: result.prompts?.summarizeCN || DEFAULT_PROMPTS.summarizeCN,
      codeReview: result.prompts?.codeReview || DEFAULT_PROMPTS.codeReview,
      diffReview: result.prompts?.diffReview || DEFAULT_PROMPTS.diffReview
    }
  };

  return config;
}

/**
 * Get current displayed message content
 */
async function getCurrentMessageContent() {
  try {
    const tabs = await browser.tabs.query({ active: true, currentWindow: true });
    if (!tabs || tabs.length === 0) {
      throw new Error('No active tab found');
    }

    const tab = tabs[0];
    const messages = await browser.messageDisplay.getDisplayedMessages(tab.id);

    if (!messages || messages.length === 0) {
      throw new Error('No message is currently displayed');
    }

    const message = messages[0];
    const fullMessage = await browser.messages.getFull(message.id, {
      decodeContent: true,
      decodeHeaders: true,
      decrypt: true
    });

    let content = extractTextFromMessage(fullMessage);
    const header = `Subject: ${message.subject}\nFrom: ${message.author}\nDate: ${message.date}\n\n`;
    content = header + content;

    return content;
  } catch (error) {
    console.error('Error getting message content:', error);
    throw error;
  }
}

/**
 * Extract text content from a MessagePart
 */
function extractTextFromMessage(messagePart) {
  let text = '';

  if (messagePart.contentType === 'text/plain' && messagePart.body) {
    text += messagePart.body + '\n';
  } else if (messagePart.contentType === 'text/html' && messagePart.body) {
    const stripped = messagePart.body
      .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
      .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/g, ' ')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&amp;/g, '&')
      .replace(/\s+/g, ' ')
      .trim();
    text += stripped + '\n';
  }

  if (messagePart.parts && Array.isArray(messagePart.parts)) {
    for (const part of messagePart.parts) {
      text += extractTextFromMessage(part);
    }
  }

  return text;
}

/**
 * Format prompt with variables
 */
function formatPrompt(promptType, content, variables = {}) {
  let prompt = config.prompts[promptType] || DEFAULT_PROMPTS[promptType];

  const allVariables = {
    content,
    target_lang: config.targetLanguage,
    ...variables
  };

  for (const [key, value] of Object.entries(allVariables)) {
    prompt = prompt.replace(new RegExp(`\\{${key}\\}`, 'g'), value);
  }

  return prompt;
}

/**
 * Normalize API endpoint URL
 */
function normalizeEndpoint(url) {
  url = url.trim();
  url = url.replace(/\/+$/, '');
  if (!url.endsWith('/chat/completions')) {
    url = url + '/chat/completions';
  }
  return url;
}

/**
 * Parse SSE line
 */
function parseSSELine(line) {
  if (line.startsWith('data: ')) {
    const data = line.slice(6);
    if (data === '[DONE]') {
      return { done: true };
    }
    try {
      return JSON.parse(data);
    } catch (e) {
      return null;
    }
  }
  return null;
}

/**
 * Call AI API with streaming
 */
async function callAIAPIStream(prompt, port, action, options = {}) {
  if (!config.apiKey) {
    console.error('API Key not configured');
    port.postMessage({ type: 'error', error: 'API Key is not configured.' });
    return;
  }

  const model = options.model || config.model;
  const maxTokens = options.maxTokens || 4096;
  const fullEndpoint = normalizeEndpoint(config.apiEndpoint);

  console.log('Calling AI API (streaming):', fullEndpoint);
  console.log('Model:', model);
  console.log('Prompt length:', prompt.length);

  try {
    const response = await fetch(fullEndpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${config.apiKey}`
      },
      body: JSON.stringify({
        model: model,
        messages: [{ role: 'user', content: prompt }],
        max_tokens: maxTokens,
        temperature: 0.7,
        stream: true
      })
    });

    console.log('Response status:', response.status);

    if (!response.ok) {
      const errorText = await response.text();
      console.error('API error response:', errorText);
      let errorMessage = `HTTP ${response.status}`;
      try {
        const errorData = JSON.parse(errorText);
        errorMessage = errorData.error?.message || errorData.message || errorMessage;
      } catch (e) {
        // Keep the HTTP status as error message
      }
      throw new Error(errorMessage);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let fullContent = '';

    // Save partial results during streaming
    const savePartialResult = async (content) => {
      try {
        await browser.storage.local.set({
          lastResult: {
            action: action,
            content: content,
            timestamp: Date.now(),
            status: 'streaming'
          }
        });
      } catch (e) {
        console.error('Error saving partial result:', e);
      }
    };

    console.log('Starting to read stream...');

    while (true) {
      const { done, value } = await reader.read();
      if (done) {
        console.log('Stream read complete');
        break;
      }

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;

        const parsed = parseSSELine(trimmed);
        if (!parsed) continue;

        if (parsed.done) {
          console.log('Received [DONE] signal');
          // Save final result
          await savePartialResult(fullContent);
          await browser.storage.local.set({
            lastResult: {
              action: action,
              content: fullContent,
              timestamp: Date.now(),
              status: 'completed'
            }
          });
          port.postMessage({ type: 'done', fullContent });
          return;
        }

        if (parsed.choices && parsed.choices[0]) {
          const delta = parsed.choices[0].delta;

          // Handle reasoning content (thinking process)
          if (delta && delta.reasoning_content) {
            port.postMessage({
              type: 'reasoning',
              content: delta.reasoning_content
            });
          }

          // Handle actual content
          if (delta && delta.content) {
            fullContent += delta.content;
            // Save partial result every 100 characters
            if (fullContent.length % 100 === 0) {
              await savePartialResult(fullContent);
            }
            port.postMessage({
              type: 'token',
              token: delta.content,
              fullContent
            });
          }
        }
      }
    }

    // Save final result if stream ended without [DONE]
    console.log('Stream ended, total content length:', fullContent.length);
    await browser.storage.local.set({
      lastResult: {
        action: action,
        content: fullContent,
        timestamp: Date.now(),
        status: 'completed'
      }
    });
    port.postMessage({ type: 'done', fullContent });

  } catch (error) {
    console.error('Streaming error:', error);
    port.postMessage({ type: 'error', error: error.message });
  }
}

/**
 * Process email with streaming
 */
async function processEmailStream(action, port, targetLang = null) {
  console.log('processEmailStream called with action:', action);

  if (!config) {
    console.log('Loading config...');
    await loadConfig();
  }

  try {
    console.log('Getting message content...');
    const content = await getCurrentMessageContent();
    console.log('Message content length:', content.length);

    let prompt;
    const variables = targetLang ? { target_lang: targetLang } : {};

    switch (action) {
      case 'translate':
        prompt = formatPrompt('translate', content, variables);
        break;
      case 'summarize':
        prompt = formatPrompt('summarize', content);
        break;
      case 'summarizeCN':
        prompt = formatPrompt('summarizeCN', content);
        break;
      case 'codeReview':
        prompt = formatPrompt('codeReview', content);
        break;
      case 'diffReview':
        prompt = formatPrompt('diffReview', content);
        break;
      default:
        throw new Error(`Unknown action: ${action}`);
    }

    console.log('Prompt ready, calling API...');
    await callAIAPIStream(prompt, port, action, { maxTokens: 4096 });

  } catch (error) {
    console.error('processEmailStream error:', error);
    port.postMessage({ type: 'error', error: error.message });
  }
}

// Handle connections from popup for streaming
browser.runtime.onConnect.addListener((port) => {
  if (port.name === 'stream') {
    port.onMessage.addListener((message) => {
      if (message.type === 'START_STREAM') {
        processEmailStream(message.action, port, message.targetLang);
      }
    });

    port.onDisconnect.addListener(() => {
      console.log('Stream port disconnected');
    });
  }
});

// Also support non-streaming for backward compatibility
browser.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'GET_CONFIG') {
    loadConfig().then(() => {
      sendResponse({
        success: true,
        model: config.model,
        targetLanguage: config.targetLanguage
      });
    });
    return true;
  }

  if (message.type === 'GET_LAST_RESULT') {
    browser.storage.local.get(['lastResult']).then((result) => {
      sendResponse({
        success: true,
        lastResult: result.lastResult || null
      });
    });
    return true;
  }

  if (message.type === 'CLEAR_LAST_RESULT') {
    browser.storage.local.remove(['lastResult']).then(() => {
      sendResponse({ success: true });
    });
    return true;
  }
});

// Initialize
loadConfig().catch(console.error);

browser.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === 'local') {
    loadConfig().catch(console.error);
  }
});

console.log('AI Mail Assistant background script loaded (with streaming)');
