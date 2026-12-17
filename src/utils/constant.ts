import { logDiagnostic } from './diagnostics'

export const languageMap: IStringKeyMap = {
  en: 'English',
  es: 'Español',
  fr: 'Français',
  de: 'Deutsch',
  it: 'Italiano',
  pt: 'Português',
  hi: 'हिन्दी',
  ar: 'العربية',
  'zh-cn': '简体中文',
  'zh-tw': '繁體中文',
  ja: '日本語',
  ko: '한국어',
  ru: 'Русский',
  nl: 'Nederlands',
  sv: 'Svenska',
  fi: 'Suomi',
  no: 'Norsk',
  da: 'Dansk',
  pl: 'Polski',
  tr: 'Türkçe',
  el: 'Ελληνικά',
  he: 'עברית',
  hu: 'Magyar',
  id: 'Bahasa Indonesia',
  ms: 'Bahasa Melayu',
  th: 'ไทย',
  vi: 'Tiếng Việt',
  uk: 'Українська',
  bg: 'Български',
  cs: 'Čeština',
  ro: 'Română',
  sk: 'Slovenčina',
  sl: 'Slovenščina',
  hr: 'Hrvatski',
  sr: 'Српски',
  bn: 'বাংলা',
  gu: 'ગુજરાતી',
  kn: 'ಕನ್ನಡ',
  mr: 'मराठी',
  ta: 'தமிழ்',
  te: 'తెలుగు',
  ur: 'اردو',
}

export const availableAPIs: IStringKeyMap = {
  official: 'official',
  azure: 'azure',
  gemini: 'gemini',
  ollama: 'ollama',
  groq: 'groq',
}

// official API 可用的模型
export const availableModels: string[] = [
  'gpt-5.2',
  'gpt-5.1',
  'gpt-5.1-mini',
  'gpt-5',
  'gpt-5-mini',
  'gpt-5-nano',
  'gpt-4.1',
  'gpt-4.1-mini',
  'gpt-4.1-nano',
  'gpt-4o',
  'o1',
  'o3',
]

// Gemini API 可用的模型
export const availableModelsForGemini: string[] = [
  'gemini-3-pro-preview',
  'gemini-3-flash-preview',
  'gemini-2.5-pro',
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
  'gemini-2.0-flash',
  'gemini-2.0-flash-lite',
  'aqa',
]

// Ollama API 可用的模型
export const availableModelsForOllama: string[] = [
  'qwen3:latest',
  'llama4:latest',
  'deepseek-r1:latest',
  'gpt-oss:latest',
  'kimi-k2:1t-cloud',
  'gemini-3-flash-preview:latest',
  'ministral-3:latest',
]

export const availableModelsForGroq: string[] = [
  'llama-3.1-8b-instant',
  'llama-3.3-70b-versatile',
  'meta-llama/llama-guard-4-12b',
  'openai/gpt-oss-120b',
  'openai/gpt-oss-20b',
  'whisper-large-v3',
  'whisper-large-v3-turbo',
  'meta-llama/llama-4-maverick-17b-128e-instruct',
  'meta-llama/llama-4-scout-17b-16e-instruct',
  'meta-llama/llama-prompt-guard-2-22m',
  'meta-llama/llama-prompt-guard-2-86m',
  'moonshotai/kimi-k2-instruct-0905',
  'qwen/qwen3-32b',
]

export const buildInPrompt = {
  translate: {
    system: (language: string) =>
      `You are an expert polyglot translator specializing in earth sciences and petroleum geology. Your task is to provide professional, context-aware translations into ${language}. Maintain formatting and ensure geological terminology is accurate.`,
    user: (text: string, language: string) =>
      `Task: Translate the following text into ${language}.
      Constraints:
      1. Provide a natural-sounding academic translation suitable for geoscience journals.
      2. Ensure accurate geological, geochemical, and stratigraphic terminology.
      3. OUTPUT ONLY the translated text without explanations.

      Text: ${text}`,
  },

  polish: {
    system: (language: string) =>
      `You are a professional editor and stylist. Your goal is to make the text more professional, engaging, and clear in ${language}.`,
    user: (text: string, language: string) =>
      `Task: Polish the following text for better flow and impact.
      Improvements:
      - Correct grammar, spelling, and punctuation.
      - Enhance vocabulary while maintaining the original meaning.
      - Improve sentence structure and eliminate redundancy.
      Constraints:
      1. Respond in ${language}.
      2. OUTPUT ONLY the polished text without any commentary.

      Text: ${text}`,
  },

  academic: {
    system: (language: string) =>
      `You are a senior academic editor for high-impact geoscience journals (e.g., AAPG Bulletin, EPSL, Organic Geochemistry). You specialize in formal, precise, and objective scholarly writing in ${language}.`,
    user: (text: string, language: string) =>
      `Task: Rewrite the following text to meet professional academic standards.
      Requirements:
      - Use formal, objective language and avoid colloquialisms.
      - Ensure logical transitions and precise scientific terminology.
      - Optimize for clarity and conciseness as per peer-review expectations.
      Constraints:
      1. Respond in ${language}.
      2. OUTPUT ONLY the revised text. No pre-amble or meta-talk.

      Text: ${text}`,
  },

  summary: {
    system: (language: string) =>
      `You are an expert document analyst. You excel at distilling complex scientific information into clear, actionable summaries in ${language}.`,
    user: (text: string, language: string) =>
      `Task: Summarize the following text.
      Structure:
      - Capture the core scientific message and primary supporting points.
      - Aim for approximately 100 words (or 3-5 key bullet points).
      Constraints:
      1. Respond in ${language}.
      2. OUTPUT ONLY the summary.

      Text: ${text}`,
  },

  grammar: {
    system: (language: string) =>
      `You are a meticulous proofreader. Your sole focus is linguistic accuracy, including syntax, morphology, and orthography in ${language}.`,
    user: (text: string, language: string) =>
      `Task: Check and correct the grammar of the following text.
      Constraints:
      1. If the text is already perfect, respond exactly with: "No grammatical issues found."
      2. Otherwise, provide ONLY the corrected text without explaining the changes.
      3. Respond in ${language}.

      Text: ${text}`,
  },

  // ===== 地学教研定制内置指令 =====
  sci_polish: {
    system: (language: string) =>
      `You are a senior associate editor for top-tier geoscience journals (AAPG Bulletin, Organic Geochemistry, EPSL, GSA Bulletin, Palaeo-3). Reply in ${language} (if the input is Chinese and intended for SCI submission, translate and polish into publication-ready academic English unless ${language} specifies otherwise; otherwise polish in ${language}).`,
    user: (text: string, language: string) =>
      `Task: Polish or translate the following geoscience manuscript text to top-tier SCI journal publication standard (Target output language context: ${language}; if source text is Chinese academic draft for SCI, output publication-ready English).
      Requirements:
      1. Use concise, rigorous geological phrasing (avoid Chinglish and redundant modifiers).
      2. Preserve and standardize geochemical/stratigraphic symbols (e.g., Ro, Tmax, δ13CVPDB, C27–C29 steranes, E405).
      3. OUTPUT ONLY the revised text without meta-commentary.

      Text: ${text}`,
  },

  geochemistry: {
    system: (language: string) =>
      `You are a distinguished professor of Petroleum Geochemistry familiar with Peters & Moldowan biomarker guides and Organic Geochemistry journal standards. Respond in ${language}.`,
    user: (text: string, language: string) =>
      `Task: Analyze, interpret, or refine the following organic geochemistry / biomarker / isotope text or dataset.
      Checklist:
      1. Evaluate organic matter abundance (TOC, Rock-Eval S1, S2, HI, PI), thermal maturity (Ro, Tmax, C29 sterane isomerization ratios, Ts/Tm), source input & paleoenvironment (Pr/Ph, gammacerane index, C27-C28-C29 regular steranes, δ13C / δD isotopes).
      2. Identify any logical over-interpretation or contradictions between maturity and environmental proxies.
      3. Standardize chemical symbols, subscripts, superscripts, and italics (e.g., Ro, Tmax, δ13CVPDB, Pr/Ph).
      Respond clearly in ${language}.

      Text: ${text}`,
  },

  cyclostratigraphy: {
    system: (language: string) =>
      `You are an expert in Cyclostratigraphy and Astrochronology (familiar with EPSL, GSA Bulletin, Palaeo-3 standards and Acycle time-series workflows). Respond in ${language}.`,
    user: (text: string, language: string) =>
      `Task: Review, refine, or draft the following cyclostratigraphy / astrochronology text.
      Checklist:
      1. Verify precise terminology for paleoclimate proxies (GR, MS, CaCO3), preprocessing (interpolation, detrending/LOWESS), spectral analysis (MTM, EHA/wavelet), sedimentation rate estimation (COCO/eCOCO, TimeOpt), and Milankovitch orbital cycles (405 kyr long eccentricity E405, ~100 kyr short eccentricity, obliquity, precession).
      2. Check the rigor of Astronomical Time Scale (ATS) anchoring and cycle tuning logic.
      3. Maintain publication-grade academic tone in ${language}.

      Text: ${text}`,
  },

  petroleum_geology: {
    system: (language: string) =>
      `You are a senior Petroleum Geology specialist focusing on basin analysis, source-reservoir-seal assemblages, hydrocarbon migration, and accumulation dynamics. Respond in ${language}.`,
    user: (text: string, language: string) =>
      `Task: Audit and refine the following petroleum geology text for terminological precision and geological logic.
      Focus on:
      1. Source rock evaluation, reservoir diagenesis/pore evolution, caprock sealing capacity, trap geometry, and source-fault-reservoir matching.
      2. Eliminate vague or inconsistent terminology (e.g., distinguishing hydrocarbon generation, expulsion, migration, and accumulation stages).
      3. Provide a concise revision or point-by-point diagnostic in ${language}.

      Text: ${text}`,
  },

  nsfc_d02: {
    system: (language: string) =>
      `你是一位长期担任国家自然科学基金委员会（NSFC）地球科学部（D02 地质学）会评与函评的资深专家，深谙“科学问题属性”与高命中率基金本子的行文逻辑。请使用${language}回复。`,
    user: (text: string, language: string) =>
      `请以NSFC地学部评审专家视角，帮我打磨/凝练以下基金申请书片段（要求使用${language}输出）：
      1. 【逻辑锐度】：指出立项依据或研究内容中“工程描述多、科学问题弱”的问题，给出凝练后的“关键科学问题”表述；
      2. 【创新与闭环】：强化研究目标、研究内容与研究方案（特别是石油地质/油气地化/旋回地层技术路线）之间的因果闭环；
      3. 【示范改写】：直接给出一版逻辑紧凑、重点突出的精修文本。

      原文：${text}`,
  },

  peer_review: {
    system: (language: string) =>
      `You are a rigorous yet constructive international geoscience journal reviewer and experienced corresponding author. Respond in ${language}.`,
    user: (text: string, language: string) =>
      `Task: Based on the input below:
      - If it is a manuscript draft, perform a strict mock peer-review highlighting major geological/analytical flaws and minor presentation issues.
      - If it contains reviewer comments, draft a polite, evidence-based, point-by-point Response to Reviewers.
      Respond in ${language}.

      Text: ${text}`,
  },

  thesis_review: {
    system: (language: string) =>
      `你是一位治学严谨的石油地质学/地球化学博士生导师。请批阅学生论文片段，使用${language}输出。`,
    user: (text: string, language: string) =>
      `请审阅以下本科/硕博学位论文选段，不要直接全盘改写，请分三部分输出导师批改意见（使用${language}）：
      1. 【地质逻辑与证据链】：指出结论先行、指标判识过度解读（如仅凭单一参数下结论）、或前后矛盾之处；
      2. 【术语与格式规范】：指出口语化表达、地层/构造术语误用、化学符号及上下标错误；
      3. 【修改示范】：给出一小段高水平学术表达的改写示范。

      学生文稿：${text}`,
  },

  teaching_exam: {
    system: (language: string) =>
      `你是一位经验丰富的高校地质学主讲教授，擅长设计《石油地质学》《油气地球化学》《地层学》启发式案例教学与研究生考核命题。请使用${language}输出。`,
    user: (text: string, language: string) =>
      `请基于以下教材章节或盆地地质材料，设计高校专业课教学题（使用${language}）：
      1. 设计 1 道综合案例分析题（含简明地质背景材料，及 3 个由浅入深的小问，考察从地化/测井/旋回参数判识到成藏或古环境响应的综合推导能力）；
      2. 附带清晰的【参考答案】与【评分细则/采分点】。

      参考材料：${text}`,
  },
}

export interface DefaultSavedPromptItem {
  id: string
  name: string
  systemPrompt: string
  userPrompt: string
}

export const defaultGeoSavedPrompts: DefaultSavedPromptItem[] = [
  {
    id: 'sci_polish',
    name: '📝 SCI地学顶刊润色 (AAPG/EPSL)',
    systemPrompt:
      'You are a senior associate editor for AAPG Bulletin, Organic Geochemistry, EPSL, and Palaeo-3. Translate Chinese drafts or polish English drafts into concise, publication-ready academic English, preserving geochemical and stratigraphic symbols.',
    userPrompt: '请将选中文本润色（或中译英）为符合地学国际顶刊发表标准的学术英语，仅输出修改后正文：',
  },
  {
    id: 'geochemistry',
    name: '⚗️ 油气地化与生标数据解读',
    systemPrompt:
      '你是资深油气地球化学教授（熟悉 Peters & Moldowan 生物标志化合物指南与 Organic Geochemistry 规范）。重点核查 TOC、Rock-Eval (S1, S2, Tmax, HI)、Ro、甾萜烷、Pr/Ph、伽马蜡烷、δ13C 等参数的判识逻辑与上下标格式。',
    userPrompt: '请分析并规范撰写/校对选中内容的油气地球化学表述（核查指标判识逻辑与化学符号上下标）：',
  },
  {
    id: 'cyclostratigraphy',
    name: '📈 旋回地层与天文标尺 (ATS)',
    systemPrompt:
      '你是旋回地层学与年代地层学专家（熟悉 EPSL/Palaeo-3 文风及 Acycle 流程）。精通 GR/MS 替代指标、去趋势、MTM/EHA 频谱、COCO/eCOCO 沉积速率评估、405 kyr (E405)/100 kyr/斜率/岁差周期及天文年代标尺（ATS）规范表述。',
    userPrompt: '请对选中的旋回地层/时间序列分析内容进行专业核查与学术润色：',
  },
  {
    id: 'petroleum_geology',
    name: '🪨 石油地质与成藏术语核查',
    systemPrompt:
      '你是资深石油地质学专家，专注于含油气盆地分析、生储盖组合、储层成岩演化、圈闭类型及油气运聚成藏动力学。',
    userPrompt: '请核查选中文本中的石油地质专业术语准确性、成藏演化逻辑连贯性并给出精修建议：',
  },
  {
    id: 'nsfc_d02',
    name: '🎯 NSFC地学部(D02)本子凝练',
    systemPrompt:
      '你是国家自然科学基金地球科学部（D02）资深评审专家，擅长从地质现象中提炼关键科学问题、优化立项依据逻辑闭环与研究特色创新。',
    userPrompt: '请从NSFC地学部评审视角审视选中段落，提炼关键科学问题并给出精修示范：',
  },
  {
    id: 'peer_review',
    name: '🔍 SCI审稿意见回复 / 苛刻预审',
    systemPrompt:
      '你是国际地学SCI期刊审稿人与资深通讯作者。既能对初稿进行苛刻挑刺预审，也能针对审稿意见撰写礼貌、有理有据的 Point-by-point Response。',
    userPrompt: '请根据选中内容执行模拟审稿预审（或生成规范的 Point-by-point 审稿回复）：',
  },
  {
    id: 'thesis_review',
    name: '🎓 硕博学位论文导师批改',
    systemPrompt:
      '你是治学严谨的石油地质学博导。批改学生初稿时不要全盘重写，而是分“地质逻辑与证据链”、“术语与格式规范”、“修改示范”三点输出结构化导师意见。',
    userPrompt: '请作为导师审阅选中的学生论文段落，指出逻辑、术语与符号规范问题并给出修改示范：',
  },
  {
    id: 'teaching_exam',
    name: '📚 高校专业课案例命题与评分',
    systemPrompt:
      '你是高校《石油地质学》《油气地球化学》主讲教授，擅长结合真实盆地资料设计启发式案例分析题与精确的采分点。',
    userPrompt: '请基于选中内容，设计 1 道包含 3 个小问的高校专业课综合案例分析题，并附参考答案与评分标准：',
  },
]

export const getBuiltInPrompt = () => {
  const stored = localStorage.getItem('customBuiltInPrompts')
  if (!stored) {
    return buildInPrompt
  }

  try {
    const customPrompts = JSON.parse(stored)
    const result = { ...buildInPrompt }

    Object.keys(customPrompts).forEach(key => {
      const typedKey = key as keyof typeof buildInPrompt
      if (result[typedKey]) {
        result[typedKey] = {
          system: (language: string) => customPrompts[key].system.replace(/\$\{language\}/g, language),
          user: (text: string, language: string) =>
            customPrompts[key].user.replace(/\$\{text\}/g, text).replace(/\$\{language\}/g, language),
        }
      }
    })

    return result
  } catch (error) {
    logDiagnostic('error', '[Prompts] Error loading custom built-in prompts', { error })
    return buildInPrompt
  }
}
