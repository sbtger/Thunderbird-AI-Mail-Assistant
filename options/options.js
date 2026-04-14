/**
 * AI Mail Assistant - Options Page Script
 */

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

// DOM Elements
const elements = {
  apiEndpoint: document.getElementById('apiEndpoint'),
  apiKey: document.getElementById('apiKey'),
  toggleApiKey: document.getElementById('toggleApiKey'),
  model: document.getElementById('model'),
  targetLanguage: document.getElementById('targetLanguage'),
  testConnection: document.getElementById('testConnection'),
  connectionResult: document.getElementById('connectionResult'),
  promptTranslate: document.getElementById('promptTranslate'),
  promptSummarize: document.getElementById('promptSummarize'),
  promptSummarizeCN: document.getElementById('promptSummarizeCN'),
  promptCodeReview: document.getElementById('promptCodeReview'),
  promptDiffReview: document.getElementById('promptDiffReview'),
  saveSettings: document.getElementById('saveSettings'),
  resetSettings: document.getElementById('resetSettings'),
  saveResult: document.getElementById('saveResult')
};

// Load saved settings
async function loadSettings() {
  try {
    const config = await browser.storage.local.get([
      'apiEndpoint',
      'apiKey',
      'model',
      'targetLanguage',
      'prompts'
    ]);

    elements.apiEndpoint.value = config.apiEndpoint || 'https://api.openai.com/v1';
    elements.apiKey.value = config.apiKey || '';
    elements.model.value = config.model || 'gpt-3.5-turbo';
    elements.targetLanguage.value = config.targetLanguage || 'Chinese';

    // Load prompts
    const prompts = config.prompts || {};
    elements.promptTranslate.value = prompts.translate || DEFAULT_PROMPTS.translate;
    elements.promptSummarize.value = prompts.summarize || DEFAULT_PROMPTS.summarize;
    elements.promptSummarizeCN.value = prompts.summarizeCN || DEFAULT_PROMPTS.summarizeCN;
    elements.promptCodeReview.value = prompts.codeReview || DEFAULT_PROMPTS.codeReview;
    elements.promptDiffReview.value = prompts.diffReview || DEFAULT_PROMPTS.diffReview;
  } catch (error) {
    console.error('Error loading settings:', error);
  }
}

// Save settings
async function saveSettings() {
  try {
    const config = {
      apiEndpoint: elements.apiEndpoint.value.trim(),
      apiKey: elements.apiKey.value.trim(),
      model: elements.model.value.trim(),
      targetLanguage: elements.targetLanguage.value,
      prompts: {
        translate: elements.promptTranslate.value,
        summarize: elements.promptSummarize.value,
        summarizeCN: elements.promptSummarizeCN.value,
        codeReview: elements.promptCodeReview.value,
        diffReview: elements.promptDiffReview.value
      }
    };

    await browser.storage.local.set(config);

    showResult(elements.saveResult, 'Settings saved successfully!', 'success');
    setTimeout(() => {
      elements.saveResult.classList.add('hidden');
    }, 3000);
  } catch (error) {
    console.error('Error saving settings:', error);
    showResult(elements.saveResult, 'Error saving settings: ' + error.message, 'error');
  }
}

// Reset all settings to defaults
async function resetSettings() {
  if (!confirm('Are you sure you want to reset all settings to defaults? This cannot be undone.')) {
    return;
  }

  try {
    await browser.storage.local.clear();
    await loadSettings();
    showResult(elements.saveResult, 'Settings reset to defaults!', 'success');
    setTimeout(() => {
      elements.saveResult.classList.add('hidden');
    }, 3000);
  } catch (error) {
    console.error('Error resetting settings:', error);
    showResult(elements.saveResult, 'Error resetting settings: ' + error.message, 'error');
  }
}

// Normalize API endpoint URL
function normalizeEndpoint(url) {
  url = url.trim();
  // Remove trailing slash
  url = url.replace(/\/+$/, '');
  // If URL doesn't end with /chat/completions, append it
  if (!url.endsWith('/chat/completions')) {
    url = url + '/chat/completions';
  }
  return url;
}

// Test API connection
async function testConnection() {
  const apiEndpoint = elements.apiEndpoint.value.trim();
  const apiKey = elements.apiKey.value.trim();
  const model = elements.model.value.trim();

  if (!apiEndpoint || !apiKey) {
    showResult(elements.connectionResult, 'Please fill in API Endpoint and API Key.', 'error');
    return;
  }

  elements.testConnection.disabled = true;
  elements.testConnection.textContent = 'Testing...';
  showResult(elements.connectionResult, 'Testing connection...', 'success');

  try {
    const fullEndpoint = normalizeEndpoint(apiEndpoint);
    console.log('Testing endpoint:', fullEndpoint);

    const response = await fetch(fullEndpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: model || 'qwen-plus',
        messages: [{ role: 'user', content: 'Hello' }],
        max_tokens: 5
      })
    });

    if (response.ok) {
      showResult(elements.connectionResult, 'Connection successful! API is working.', 'success');
    } else {
      const errorData = await response.json().catch(() => ({}));
      const errorMsg = errorData.error?.message || errorData.message || `HTTP ${response.status}`;
      showResult(elements.connectionResult, `Connection failed: ${errorMsg}`, 'error');
    }
  } catch (error) {
    console.error('Connection test error:', error);
    showResult(elements.connectionResult, `Connection failed: ${error.message}`, 'error');
  } finally {
    elements.testConnection.disabled = false;
    elements.testConnection.textContent = 'Test Connection';
  }
}

// Toggle API key visibility
function toggleApiKeyVisibility() {
  const apiKeyInput = elements.apiKey;
  const toggleBtn = elements.toggleApiKey;

  if (apiKeyInput.type === 'password') {
    apiKeyInput.type = 'text';
    toggleBtn.innerHTML = '<span class="eye-icon">&#128064;</span>';
  } else {
    apiKeyInput.type = 'password';
    toggleBtn.innerHTML = '<span class="eye-icon">&#128065;</span>';
  }
}

// Reset individual prompt to default
function resetPromptToDefault(targetElement, promptType) {
  const textarea = document.getElementById(targetElement);
  if (textarea && DEFAULT_PROMPTS[promptType]) {
    textarea.value = DEFAULT_PROMPTS[promptType];
  }
}

// Show result message
function showResult(element, message, type) {
  element.textContent = message;
  element.className = `${element.classList[0]} ${type}`;
  element.classList.remove('hidden');
}

// Event Listeners
document.addEventListener('DOMContentLoaded', loadSettings);
elements.saveSettings.addEventListener('click', saveSettings);
elements.resetSettings.addEventListener('click', resetSettings);
elements.testConnection.addEventListener('click', testConnection);
elements.toggleApiKey.addEventListener('click', toggleApiKeyVisibility);

// Reset prompt buttons
document.querySelectorAll('.btn-reset').forEach(btn => {
  btn.addEventListener('click', () => {
    const target = btn.dataset.target;
    const type = btn.dataset.type;
    resetPromptToDefault(target, type);
  });
});
