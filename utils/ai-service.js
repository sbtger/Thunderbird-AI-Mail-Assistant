/**
 * AI Service Module
 * Handles communication with OpenAI-compatible APIs
 */

const DEFAULT_API_ENDPOINT = 'https://api.openai.com/v1/chat/completions';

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

class AIService {
  constructor() {
    this.config = null;
  }

  async init() {
    this.config = await this.loadConfig();
  }

  async loadConfig() {
    const result = await browser.storage.local.get([
      'apiEndpoint',
      'apiKey',
      'model',
      'targetLanguage',
      'prompts'
    ]);

    return {
      apiEndpoint: result.apiEndpoint || DEFAULT_API_ENDPOINT,
      apiKey: result.apiKey || '',
      model: result.model || 'gpt-3.5-turbo',
      targetLanguage: result.targetLanguage || 'Chinese',
      prompts: {
        translate: result.prompts?.translate || DEFAULT_PROMPTS.translate,
        summarize: result.prompts?.summarize || DEFAULT_PROMPTS.summarize,
        codeReview: result.prompts?.codeReview || DEFAULT_PROMPTS.codeReview,
        diffReview: result.prompts?.diffReview || DEFAULT_PROMPTS.diffReview
      }
    };
  }

  async saveConfig(newConfig) {
    await browser.storage.local.set(newConfig);
    this.config = await this.loadConfig();
  }

  getDefaultPrompts() {
    return DEFAULT_PROMPTS;
  }

  formatPrompt(promptType, content, variables = {}) {
    let prompt = this.config.prompts[promptType] || DEFAULT_PROMPTS[promptType];

    // Replace variables
    const allVariables = {
      content,
      target_lang: this.config.targetLanguage,
      ...variables
    };

    for (const [key, value] of Object.entries(allVariables)) {
      prompt = prompt.replace(new RegExp(`\\{${key}\\}`, 'g'), value);
    }

    return prompt;
  }

  async callAPI(prompt, options = {}) {
    if (!this.config.apiKey) {
      throw new Error('API Key is not configured. Please go to extension options and set your API key.');
    }

    const model = options.model || this.config.model;
    const maxTokens = options.maxTokens || 4096;

    const response = await fetch(this.config.apiEndpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.config.apiKey}`
      },
      body: JSON.stringify({
        model: model,
        messages: [
          {
            role: 'user',
            content: prompt
          }
        ],
        max_tokens: maxTokens,
        temperature: 0.7
      })
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error?.message || `API request failed with status ${response.status}`);
    }

    const data = await response.json();
    return data.choices[0]?.message?.content || '';
  }

  async translate(content, targetLang = null) {
    const variables = targetLang ? { target_lang: targetLang } : {};
    const prompt = this.formatPrompt('translate', content, variables);
    return await this.callAPI(prompt);
  }

  async summarize(content) {
    const prompt = this.formatPrompt('summarize', content);
    return await this.callAPI(prompt);
  }

  async codeReview(content) {
    const prompt = this.formatPrompt('codeReview', content);
    return await this.callAPI(prompt, { maxTokens: 4096 });
  }

  async diffReview(content) {
    const prompt = this.formatPrompt('diffReview', content);
    return await this.callAPI(prompt, { maxTokens: 4096 });
  }

  async testConnection() {
    try {
      const response = await this.callAPI('Hello, this is a test.', { maxTokens: 10 });
      return { success: true, message: 'Connection successful!' };
    } catch (error) {
      return { success: false, message: error.message };
    }
  }
}

// Export singleton instance
const aiService = new AIService();
