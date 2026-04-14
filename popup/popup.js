/**
 * AI Mail Assistant - Popup Script with Streaming Support
 */

// DOM Elements
const elements = {
  btnTranslate: document.getElementById('btnTranslate'),
  btnSummarize: document.getElementById('btnSummarize'),
  btnSummarizeCN: document.getElementById('btnSummarizeCN'),
  btnCodeReview: document.getElementById('btnCodeReview'),
  btnDiffReview: document.getElementById('btnDiffReview'),
  languageSection: document.getElementById('languageSection'),
  targetLang: document.getElementById('targetLang'),
  btnConfirmTranslate: document.getElementById('btnConfirmTranslate'),
  loadingIndicator: document.getElementById('loadingIndicator'),
  resultContainer: document.getElementById('resultContainer'),
  resultTitle: document.getElementById('resultTitle'),
  resultContent: document.getElementById('resultContent'),
  reasoningSection: document.getElementById('reasoningSection'),
  reasoningContent: document.getElementById('reasoningContent'),
  btnCopy: document.getElementById('btnCopy'),
  errorContainer: document.getElementById('errorContainer'),
  errorMessage: document.getElementById('errorMessage'),
  btnOpenSettings: document.getElementById('btnOpenSettings'),
  btnSettings: document.getElementById('btnSettings')
};

// Action titles
const ACTION_TITLES = {
  translate: 'Translation',
  summarize: 'Summary',
  summarizeCN: 'Summary (中文)',
  codeReview: 'Code Review',
  diffReview: 'Diff Review'
};

let currentAction = null;
let currentPort = null;
let reasoningText = '';
let rawContent = ''; // Store raw markdown text for copying

// Show/hide sections
function showSection(section) {
  elements.languageSection.classList.add('hidden');
  elements.loadingIndicator.classList.add('hidden');
  elements.resultContainer.classList.add('hidden');
  elements.errorContainer.classList.add('hidden');

  if (section) {
    section.classList.remove('hidden');
  }
}

// Show loading
function showLoading() {
  showSection(elements.loadingIndicator);
}

// Show streaming result (starts empty, fills as tokens arrive)
function showStreamingResult(title) {
  elements.resultTitle.textContent = title;
  elements.resultContent.innerHTML = '';
  rawContent = '';
  reasoningText = '';
  if (elements.reasoningSection) {
    elements.reasoningSection.classList.add('hidden');
    elements.reasoningContent.textContent = '';
  }
  showSection(elements.resultContainer);
}

// Show existing result with markdown rendering
function showResult(title, content) {
  elements.resultTitle.textContent = title;
  rawContent = content;
  // Render markdown
  if (typeof parseMarkdown === 'function') {
    elements.resultContent.innerHTML = parseMarkdown(content);
  } else {
    elements.resultContent.textContent = content;
  }
  if (elements.reasoningSection) {
    elements.reasoningSection.classList.add('hidden');
  }
  showSection(elements.resultContainer);
}

// Show error
function showError(message) {
  elements.errorMessage.textContent = message;
  showSection(elements.errorContainer);
}

// Append reasoning (thinking process)
function appendReasoning(content) {
  if (elements.reasoningSection && elements.reasoningContent) {
    reasoningText += content;
    elements.reasoningContent.textContent = reasoningText;
    elements.reasoningSection.classList.remove('hidden');
    elements.reasoningSection.scrollTop = elements.reasoningSection.scrollHeight;
  }
}

// Update result with new token - render markdown
function appendToken(token, fullContent) {
  rawContent = fullContent;
  // Render markdown
  if (typeof parseMarkdown === 'function') {
    elements.resultContent.innerHTML = parseMarkdown(fullContent);
  } else {
    elements.resultContent.textContent = fullContent;
  }
  // Auto scroll to bottom
  elements.resultContent.scrollTop = elements.resultContent.scrollHeight;
}

// Copy result to clipboard (copy raw markdown text)
async function copyToClipboard() {
  try {
    await navigator.clipboard.writeText(rawContent);
    elements.btnCopy.innerHTML = '&#10003;';
    elements.btnCopy.classList.add('copied');
    setTimeout(() => {
      elements.btnCopy.innerHTML = '&#128203;';
      elements.btnCopy.classList.remove('copied');
    }, 2000);
  } catch (error) {
    console.error('Failed to copy:', error);
  }
}

// Restore last result from storage
async function restoreLastResult() {
  try {
    const response = await browser.runtime.sendMessage({ type: 'GET_LAST_RESULT' });
    if (response.success && response.lastResult) {
      const { action, content, status } = response.lastResult;

      if (status === 'completed' && content) {
        // Show the restored result with markdown
        showResult(ACTION_TITLES[action] || 'Result', content);
        console.log('Restored last result:', action);
      } else if (status === 'streaming' && content) {
        // Show partial result that was interrupted
        showResult(ACTION_TITLES[action] || 'Result (partial)', content);
        console.log('Restored partial result:', action);
      }
    }
  } catch (error) {
    console.error('Error restoring last result:', error);
  }
}

// Send action with streaming
function sendActionStream(action, targetLang = null) {
  // Clear previous result when starting new action
  browser.runtime.sendMessage({ type: 'CLEAR_LAST_RESULT' });

  // Show loading first
  showLoading();

  // Connect to background script for streaming
  currentPort = browser.runtime.connect({ name: 'stream' });

  let receivedFirstToken = false;

  // Listen for streaming messages
  currentPort.onMessage.addListener((message) => {
    switch (message.type) {
      case 'reasoning':
        // Model is thinking - show reasoning process
        if (!receivedFirstToken) {
          showStreamingResult(ACTION_TITLES[action] || 'Result');
          receivedFirstToken = true;
        }
        appendReasoning(message.content);
        break;
      case 'token':
        if (!receivedFirstToken) {
          // First token received, switch to result display
          receivedFirstToken = true;
          showStreamingResult(ACTION_TITLES[action] || 'Result');
        }
        appendToken(message.token, message.fullContent);
        break;
      case 'done':
        console.log('Stream completed');
        // Hide reasoning section when done
        if (elements.reasoningSection) {
          elements.reasoningSection.classList.add('hidden');
        }
        // If no content was received, show a message
        if (!receivedFirstToken) {
          showResult(ACTION_TITLES[action] || 'Result', '(No response received)');
        }
        currentPort = null;
        break;
      case 'error':
        showError(message.error);
        currentPort = null;
        break;
    }
  });

  // Handle disconnect
  currentPort.onDisconnect.addListener(() => {
    if (currentPort) {
      console.log('Stream disconnected unexpectedly');
      // If disconnected without receiving anything, show error
      if (!receivedFirstToken) {
        showError('Connection lost. Please try again.');
      }
      currentPort = null;
    }
  });

  // Start the stream
  currentPort.postMessage({
    type: 'START_STREAM',
    action: action,
    targetLang: targetLang
  });
}

// Event Listeners
elements.btnTranslate.addEventListener('click', () => {
  currentAction = 'translate';
  elements.languageSection.classList.remove('hidden');
  elements.loadingIndicator.classList.add('hidden');
  elements.resultContainer.classList.add('hidden');
  elements.errorContainer.classList.add('hidden');
});

elements.btnConfirmTranslate.addEventListener('click', () => {
  const targetLang = elements.targetLang.value;
  sendActionStream('translate', targetLang);
});

elements.btnSummarize.addEventListener('click', () => {
  sendActionStream('summarize');
});

elements.btnSummarizeCN.addEventListener('click', () => {
  sendActionStream('summarizeCN');
});

elements.btnCodeReview.addEventListener('click', () => {
  sendActionStream('codeReview');
});

elements.btnDiffReview.addEventListener('click', () => {
  sendActionStream('diffReview');
});

elements.btnCopy.addEventListener('click', copyToClipboard);

elements.btnOpenSettings.addEventListener('click', () => {
  browser.runtime.openOptionsPage();
});

elements.btnSettings.addEventListener('click', () => {
  browser.runtime.openOptionsPage();
});

// Check if API is configured on popup open
async function checkConfiguration() {
  try {
    const config = await browser.storage.local.get(['apiKey']);
    if (!config.apiKey) {
      showError('API Key not configured. Please open Settings to configure your API.');
      return false;
    }
    return true;
  } catch (error) {
    console.error('Error checking configuration:', error);
    return false;
  }
}

// Initialize
document.addEventListener('DOMContentLoaded', async () => {
  const configured = await checkConfiguration();
  if (configured) {
    // Try to restore last result
    await restoreLastResult();
  }
});
