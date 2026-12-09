export const en = {
  "panel.openSettings": "Open settings",
  "panel.settings": "Settings",
  "panel.alwaysSite": "Always make {site} readable",
  "panel.alwaysSiteHelp":
    "While this panel is open, pages on this site are summarized as soon as you open them. Chrome will ask for access to this site only.",
  "panel.alwaysSiteDenied":
    "Chrome didn't grant access to {site}, so it wasn't added.",
  "panel.aiNeedsKey":
    "Add your {provider} API key in settings to also get an AI summary. The reading view below works without one.",
  "panel.fullText": "Full text",
  "panel.refresh": "Summarize again",
  "panel.progressLabel": "Reading progress",
  "panel.onPage": "On the page",
  "panel.ruler": "Reading ruler",
  "panel.focusMode": "Focus mode",
  "panel.onPageHelp":
    "Dims the page except the line or paragraph under your mouse. Press Esc on the page to turn it off.",
  "panel.actionItemsHeading": "Things to do",
  "panel.keyTermsHeading": "Key terms",
  "panel.simpler": "Explain more simply",
  "panel.standard": "Back to normal detail",
  "panel.simpleBadge": "Simple version",
  "panel.savedSummary":
    'Saved summary from {date}. "Summarize again" asks the AI for a new one.',
  "panel.openReader": "Open in a separate page",
  "panel.showFullText": "Show",
  "panel.hideFullText": "Hide",
  "reader.source": "Original page",
  "reader.expired":
    "This reading page is no longer available (it is cleared when the browser closes). Open it again from the FocusRead panel.",
  "panel.makeReadable": "Make this page readable",
  "panel.tryAgain": "Try again",
  "panel.loading": "Reading the page…",
  "panel.tldrHeading": "TL;DR",
  "panel.sectionsHeading": "Section by section",
  "panel.keyPoints": "Key points",
  "panel.readingTime": "{minutes} min read",
  "panel.truncated":
    "So far the AI has summarized the first {percent}% of this page.",
  "panel.continue": "Summarize the rest",
  "panel.partHeading": "Part {n} · {from}–{to}% of the text",

  "key.heading": "Add your {provider} API key",
  "key.description":
    "FocusRead uses your own key. You can get a free key at {url}.",
  "key.label": "API key",
  "key.replaceLabel": "New API key",
  "key.saveAndTest": "Save and test key",
  "key.testing": "Testing your key with {provider}…",
  "key.valid": "Your key works and is saved.",
  "key.invalid": "{provider} did not accept this key, so it was not saved.",
  "key.savedUnverified":
    "Key saved, but it could not be checked right now. {reason}",
  "key.saved": "A key is saved for {provider}.",
  "key.none": "No key saved yet.",
  "key.remove": "Remove key",
  "key.removed": "Key removed.",

  "settings.title": "{product} settings",
  "settings.language": "Language",
  "settings.languageAuto": "Same as browser",
  "settings.provider": "AI provider",
  "settings.providerHelp":
    "FocusRead sends page text only to the provider you choose, and only when you ask.",
  "settings.model": "Model",
  "settings.modelDefault": "{model} (default)",
  "settings.modelCustom": "Other model…",
  "settings.modelCustomLabel": "Model id",
  "settings.modelCustomHelp": "Any chat model id from {provider}'s model list.",
  "settings.providerFree": "{provider} (free tier)",
  "settings.loadModels": "Show all models from {provider}",
  "settings.modelsLoading": "Loading models from {provider}…",
  "settings.modelsLoaded":
    "{count} models loaded. Pick one from the list above.",
  "settings.modelChoose": "Choose a model…",
  "settings.modelNeeded":
    "{provider} has no default model in FocusRead. Load the models your key can use, then pick one.",
  "settings.noticeGeminiFreeTier":
    "On Gemini's free tier, Google may use what you send to improve its products. Use a paid key if the pages you read are private.",
  "settings.noticeOpenRouter":
    "OpenRouter passes your text to the company that hosts the model you pick. Hosts of free models may store or use it.",
  "settings.reading": "Reading",
  "settings.font": "Font",
  "settings.fontSans": "Sans-serif",
  "settings.fontSerif": "Serif",
  "settings.fontMono": "Monospace",
  "settings.fontSize": "Text size",
  "settings.lineHeight": "Line spacing",
  "settings.letterSpacing": "Letter spacing",
  "settings.lineWidth": "Line width",
  "settings.chunking": "Split long paragraphs into short chunks",
  "settings.focusEmphasis": "Focus emphasis: bold the start of each word",
  "settings.readingReset": "Reset reading settings",
  "settings.preview": "Preview",
  "settings.previewText":
    "## Short chunks are easier to start\n\nA long wall of text can feel like a mountain. When the same words come in small pieces, it is easier to begin, easier to keep your place, and easier to come back after a distraction. Each chunk holds just one or two ideas. You can change the font, size and spacing until reading feels calm.\n\n- One idea at a time\n\n- Clear headings\n\n- Room to breathe",
  "settings.savedSummaries": "Saved summaries",
  "settings.saveSummaries": "Save summaries on this device",
  "settings.saveSummariesHelp":
    "Revisiting a page then shows its summary instantly, without asking the AI again. Summaries stay in this browser only, up to 50 of them for 30 days.",
  "settings.savedCount": "{count} summaries saved.",
  "settings.clearSaved": "Delete saved summaries",
  "settings.sites": "Always readable sites",
  "settings.sitesHelp":
    "While the FocusRead panel is open, pages on these sites are summarized as soon as you open them.",
  "settings.sitesEmpty":
    'No sites yet. After making a page readable, turn on "Always make this site readable" in the panel.',
  "settings.siteRemove": "Remove {site}",
  "settings.remove": "Remove",
  "settings.shortcuts": "Keyboard shortcuts",
  "settings.shortcutOpenPanel": "Open FocusRead",
  "settings.shortcutNone": "Not set",
  "settings.shortcutsChange": "Change shortcuts in Chrome",
  "settings.contextKnown": "Context window: {tokens} tokens.",
  "settings.contextUnknown":
    "Context window not reported; FocusRead assumes {tokens} tokens to be safe.",
  "settings.inputLength": "Long articles",
  "settings.inputLengthShort": "Short: up to about {words} words (fastest)",
  "settings.inputLengthMedium": "Medium: up to about {words} words",
  "settings.inputLengthLong": "Long: up to about {words} words",
  "settings.inputLengthMax": "Very long: up to about {words} words (slowest)",
  "settings.inputLengthHelp":
    "How much of a long article the AI reads. More text means slower answers and, on paid keys, higher cost. Free tiers can time out with very long text.",
  "settings.inputLimitedByModel":
    "This model can only take about {words} words, so longer articles are cut there.",
  "settings.save": "Save",
  "settings.saved": "Saved.",
  "key.storageNote":
    "Your key is stored only in this browser on this device and is sent only to {provider}. It is not encrypted.",
  "key.permissionDenied":
    "FocusRead needs permission to contact {provider} to use your key.",

  "ask.heading": "Ask this page",
  "ask.label": "Your question",
  "ask.placeholder": "For example: what should I do first?",
  "ask.submit": "Ask",
  "ask.stop": "Stop",
  "ask.thinking": "Looking for the answer…",
  "ask.notFound": "This page doesn't seem to answer that.",
  "ask.source": "Source {n}",
  "ask.privacy":
    "Your question and the matching parts of this page are sent to {provider}.",
  "ask.stopped": "Stopped.",

  "error.no_key": "Add an API key to get started.",
  "error.no_model": "Choose a {provider} model in settings to get started.",
  "error.extension_page":
    "This is already a FocusRead page (or another extension's page). On a FocusRead reading page, use its own buttons to continue.",
  "error.no_content": "No article found on this page.",
  "error.page_unsupported":
    "FocusRead can't read this page. Browser pages and extension stores are off limits. On a normal page, click the FocusRead toolbar button, then try again.",
  "error.invalid_key":
    "Your API key was not accepted. Check it and save it again.",
  "error.rate_limited":
    "Too many requests right now. Wait a moment, then try again.",
  "error.rate_limited_wait":
    "Too many requests. Try again in {seconds} seconds.",
  "error.quota_exceeded":
    "Your {provider} account has run out of free credits or quota.",
  "error.model_unavailable":
    "The AI model FocusRead uses is no longer available at {provider}. Update FocusRead to get a newer model.",
  "error.input_too_long": "This page is too long for the AI model.",
  "error.invalid_output":
    "The AI answer came back in an unexpected format. Try again.",
  "error.refused":
    "The AI declined to summarize this page. Try another page or another model.",
  "error.timeout":
    "{provider} is taking too long to answer. It may be busy; try again in a moment.",
  "error.network":
    "Couldn't reach {provider}. Check your connection, then try again.",
  "error.connection_lost":
    "The connection inside FocusRead was interrupted. Try again.",
  "error.unknown": "Something went wrong. Try again.",
} as const;

export type MessageKey = keyof typeof en;
