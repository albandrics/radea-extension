# Radea | رادع

**AI Data Privacy Guardrail — Chrome Extension MVP**

Radea is a browser extension prototype designed to help users avoid accidentally sharing sensitive information in ChatGPT prompts.

## Features

- Pattern-based detection of Saudi national IDs, phone numbers, IBANs, email addresses and common API key formats.
- Pre-send warning with options to redact, proceed or cancel.
- Local event storage using Chrome Storage.
- No backend required.

## Technology

JavaScript, HTML, CSS, Chrome Extension Manifest V3, regular expressions and Chrome Storage API.

## Local setup

1. Download or clone this repository.
2. Open `chrome://extensions` in Chrome and enable Developer mode.
3. Choose Load unpacked and select the repository folder.
4. Test using synthetic data only on ChatGPT.

## Limitations

This is an experimental MVP, not a production security control. Detection is pattern-based and may miss sensitive information or produce false positives. Integration depends on ChatGPT's changing page structure. Logs are local, and centralized policy enforcement and compliance reporting are not implemented. Runtime behavior needs further testing.
