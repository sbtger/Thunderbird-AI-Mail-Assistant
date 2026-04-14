# AI Mail Assistant - Thunderbird Extension

A Thunderbird extension that provides AI-powered email translation, summarization, and code review capabilities.

## Features

- **Translation**: Translate email content to your preferred language
- **Summarization**: Get concise summaries of long emails
- **Code Review**: Analyze code snippets in emails for bugs and optimization suggestions
- **Diff Review**: Review code changes/diffs from version control notification emails

## Installation

### Method 1: Load as Temporary Add-on (Development)

1. Open Thunderbird
2. Go to `Settings` > `General` > `Config Editor` (or press `Ctrl+Shift+J` / `Cmd+Shift+J`)
3. Open `about:debugging`
4. Click on "This Firefox" (or "This Thunderbird")
5. Click "Load Temporary Add-on"
6. Select the `manifest.json` file from this extension folder

### Method 2: Package and Install

1. Package the extension:
   ```bash
   zip -r ai-mail-assistant.xpi manifest.json background.js options/ popup/ utils/ icons/
   ```
2. In Thunderbird, go to `Add-ons` > `Install Add-on From File`
3. Select the `.xpi` file

## Configuration

1. After installation, click the extension icon in the toolbar
2. Click "Settings" to open the configuration page
3. Enter your API configuration:
   - **API Endpoint**: Your OpenAI-compatible API endpoint (e.g., `https://api.openai.com/v1/chat/completions`)
   - **API Key**: Your API key
   - **Model**: The model to use (e.g., `gpt-4`, `gpt-3.5-turbo`)
   - **Target Language**: Default translation target language
4. Optionally customize the prompt templates for each function

## Usage

1. Open an email in Thunderbird
2. Click the AI Mail Assistant button in the message toolbar
3. Select an action:
   - **Translate**: Translate the email to your configured target language
   - **Summarize**: Get a concise summary of the email
   - **Code Review**: Analyze code snippets in the email
   - **Diff Review**: Review code changes/diffs in the email
4. View the results in the popup
5. Click the copy button to copy the result to clipboard

## Supported AI Services

The extension supports any OpenAI-compatible API:
- OpenAI (GPT-4, GPT-3.5-turbo)
- Azure OpenAI
- Local LLM servers (e.g., Ollama, LM Studio)
- Chinese API providers (DeepSeek, Moonshot, etc.)

## Customizing Prompts

You can customize the prompts used for each function in the Settings page:

- `{content}` - Will be replaced with the email content
- `{target_lang}` - Will be replaced with the target language

## Project Structure

```
thunderbird-plugin/
├── manifest.json           # Extension manifest
├── background.js           # Background script (main logic)
├── options/                # Settings page
│   ├── options.html
│   ├── options.js
│   └── options.css
├── popup/                  # Popup UI
│   ├── popup.html
│   ├── popup.js
│   └── popup.css
├── utils/                  # Utility modules
│   ├── ai-service.js       # AI API wrapper
│   └── storage.js          # Storage manager
└── icons/                  # Extension icons
    ├── icon-16.svg
    ├── icon-32.svg
    ├── icon-48.svg
    └── icon-128.svg
```

## Building

To create a distributable `.xpi` file:

```bash
cd /path/to/thunderbird-plugin
zip -r ai-mail-assistant.xpi manifest.json background.js options/ popup/ utils/ icons/
```

## License

MIT License

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

<img width="1182" height="1746" alt="image" src="https://github.com/user-attachments/assets/db7f55be-acf7-46db-b20d-008081cba4ba" />
