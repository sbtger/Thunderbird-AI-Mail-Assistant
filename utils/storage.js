/**
 * Storage Manager Module
 * Handles persistent storage for extension configuration
 */

const DEFAULT_CONFIG = {
  apiEndpoint: 'https://api.openai.com/v1/chat/completions',
  apiKey: '',
  model: 'gpt-3.5-turbo',
  targetLanguage: 'Chinese',
  prompts: {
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
  }
};

const StorageManager = {
  async get(keys) {
    const result = await browser.storage.local.get(keys);
    return result;
  },

  async set(data) {
    await browser.storage.local.set(data);
  },

  async remove(keys) {
    await browser.storage.local.remove(keys);
  },

  async clear() {
    await browser.storage.local.clear();
  },

  async getConfig() {
    const result = await browser.storage.local.get(Object.keys(DEFAULT_CONFIG));
    return { ...DEFAULT_CONFIG, ...result };
  },

  async saveConfig(config) {
    const dataToSave = {};
    for (const key of Object.keys(DEFAULT_CONFIG)) {
      if (config[key] !== undefined) {
        dataToSave[key] = config[key];
      }
    }
    await browser.storage.local.set(dataToSave);
  },

  async resetToDefaults() {
    await browser.storage.local.set(DEFAULT_CONFIG);
    return DEFAULT_CONFIG;
  },

  getDefaultConfig() {
    return { ...DEFAULT_CONFIG };
  }
};

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { StorageManager, DEFAULT_CONFIG };
}
