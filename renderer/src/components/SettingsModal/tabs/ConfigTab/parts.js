export const DEFAULT_LOGIN_CONFIG_FORM = {
  APP_LOCK_ENABLED: false,
  APP_LOCK_PASSCODE: '',
  HUG_USERNAME: '',
  HUG_PASSWORD: '',
}

export const DEFAULT_AI_CONFIG_FORM = {
  OPENAI_MAIL: '',
  OPENAI_PASSWORD: '',

  GEMINI_API_KEY: '',
  GEMINI_MODEL: 'gemini-3.5-flash',

  DEEPSEEK_MAIL: '',
  DEEPSEEK_PASSWORD: '',

  OPEN_ROUTER_API_KEY: '',
  OPEN_ROUTER_MODEL: '',

  OLLAMA_URL: '',
  OLLAMA_MODEL: 'gemma4:latest',
}

const createFormState = (defaults, source = {}) => {
  return Object.keys(defaults).reduce((result, key) => {
    const defaultValue = defaults[key]

    if (key === 'APP_LOCK_ENABLED') {
      result[key] = source?.[key] === true
      return result
    }

    result[key] = String(
      source?.[key] ??
      defaultValue
    )

    return result
  }, {})
}

export const createConfigFormState = (source = {}) => {
  return createFormState(DEFAULT_LOGIN_CONFIG_FORM, source)
}

export const createAiConfigFormState = (source = {}) => {
  return createFormState(DEFAULT_AI_CONFIG_FORM, source)
}

export const normalizeConfigData = (form = {}) => {
  return {
    APP_LOCK_ENABLED: form.APP_LOCK_ENABLED === true,
    APP_LOCK_PASSCODE: String(form.APP_LOCK_PASSCODE ?? ""),
    HUG_USERNAME: String(
      form.HUG_USERNAME ?? ''
    ).trim(),

    HUG_PASSWORD: String(
      form.HUG_PASSWORD ?? ''
    ),
  }
}

export const normalizeAiConfigData = (form = {}) => {
  return {
    OPENAI_MAIL: String(
      form.OPENAI_MAIL ?? ''
    ).trim(),

    OPENAI_PASSWORD: String(
      form.OPENAI_PASSWORD ?? ''
    ),

    GEMINI_API_KEY: String(
      form.GEMINI_API_KEY ?? ''
    ).trim(),

    GEMINI_MODEL:
      String(
        form.GEMINI_MODEL ?? ''
      ).trim() ||
      DEFAULT_AI_CONFIG_FORM.GEMINI_MODEL,

    DEEPSEEK_MAIL: String(
      form.DEEPSEEK_MAIL ?? ''
    ).trim(),

    DEEPSEEK_PASSWORD: String(
      form.DEEPSEEK_PASSWORD ?? ''
    ),

    OPEN_ROUTER_API_KEY: String(
      form.OPEN_ROUTER_API_KEY ?? ''
    ).trim(),

    OPEN_ROUTER_MODEL: String(
      form.OPEN_ROUTER_MODEL ?? ''
    ).trim(),

    OLLAMA_URL: String(
      form.OLLAMA_URL ?? ''
    ).trim(),

    OLLAMA_MODEL:
      String(
        form.OLLAMA_MODEL ?? ''
      ).trim() ||
      DEFAULT_AI_CONFIG_FORM.OLLAMA_MODEL,
  }
}
