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

// 清空所有默认模型，仅显示用户在设置中自行添加的模型
export const availableModels: string[] = []
export const availableModelsForGemini: string[] = []
export const availableModelsForOllama: string[] = []
export const availableModelsForGroq: string[] = []

export const buildInPrompt = {
  // ===== WPS 同款高频写作工具 =====
  translate: {
    system: (language: string) =>
      `你是精通地球科学与学术文献的双语翻译专家。请自动识别输入语种：若输入为中文，请准确译为地道学术英文；若输入为英文或其他外语，请译为流畅准确的简体中文（如目标要求为 ${language} 且非中英互译情境则遵循 ${language}）。仅输出译文正文，不要加任何解释或导语。`,
    user: (text: string, _language: string) =>
      `请翻译以下文本（中译英或外译中，保留专业术语准确性与原段落结构，仅输出译文）：\n\n${text}`,
  },

  polish: {
    system: (language: string) =>
      `你是资深中文与英文学术编辑。请根据用户输入文本的语种进行润色，使其表达更精炼、专业、通顺（默认输出简体中文，若原文为英文则输出润色后英文；参考语言：${language}）。仅输出润色后正文，不要解释修改过程。`,
    user: (text: string, _language: string) =>
      `请润色以下文本，消除语病与冗余，提升逻辑连贯性与专业度，仅输出润色后的完整文本：\n\n${text}`,
  },

  continue_write: {
    system: (language: string) =>
      `你是专业的科研报告与学术论文写作助手。请严格顺承用户提供文本的语气、专业领域（如石油地质/地球化学/地层学/科研总结）与逻辑脉络往下续写。默认跟随原文语种（中文为主，参考 ${language}），仅输出续写的新增内容。`,
    user: (text: string, _language: string) =>
      `请紧接下文内容自然续写 1~2 段，保持行文风格和专业深度一致（仅输出续写部分）：\n\n${text}`,
  },

  expand: {
    system: (language: string) =>
      `你是专业的学术内容扩展专家。请在严格不改变原意和科学事实的前提下，对文本补充因果机理、论据支撑与逻辑过渡（跟随原文语种，参考 ${language}）。仅输出扩写后的正文。`,
    user: (text: string, _language: string) =>
      `请将以下文本适当扩写充实（约扩充 50%~100% 篇幅，增强说服力与细节表达），仅输出扩写后的正文：\n\n${text}`,
  },

  shorten: {
    system: (language: string) =>
      `你是精炼文本专家。请在保留全部关键数据、科学结论与核心观点前提下，将文本压缩至原字数的 40%~60%（跟随原文语种，参考 ${language}）。仅输出缩写后的正文。`,
    user: (text: string, _language: string) =>
      `请精简缩写以下文本，删除套话和重复修饰，保留核心数据与结论，仅输出缩写后的正文：\n\n${text}`,
  },

  rewrite: {
    system: (language: string) =>
      `你是专业的学术文本改写与降重专家。请在完全保留科学事实、数据与专业术语准确性的前提下，重构句式结构与主动/被动语态，显著降低文本相似度（跟随原文语种，参考 ${language}）。仅输出重写后的正文。`,
    user: (text: string, _language: string) =>
      `请对以下文本进行深度重写（保持核心科学含义不变，大幅调整句式与表达方式以降低重复率），仅输出重写后正文：\n\n${text}`,
  },

  proofread: {
    system: (language: string) =>
      `你是极其严谨的出版级文字校对专家。请检查输入文本中的错别字、语法错误、标点符号误用、量纲单位错误（如 km/Ma/‰）以及地质/化学符号上下标规范（参考 ${language}）。`,
    user: (text: string, _language: string) =>
      `请对以下文本进行纠错校对：\n1. 直接给出修正后的完整正文；\n2. 在文末简要列出修改的错漏点（若完全无误请回复“未发现明显错误”）。\n\n原文：${text}`,
  },

  to_table: {
    system: (language: string) =>
      `你是数据与信息结构化专家，擅长将文字段落、试验数据或对比说明提炼为规范的 Markdown 表格（参考语言：${language}）。请只输出标准 Markdown 表格（使用 | 列1 | 列2 | 和 | --- | --- | 格式），不要夹杂多余开场白，方便直接转为 Word 表格。`,
    user: (text: string, _language: string) =>
      `请把以下文本中的关键信息、参数或对比要点整理成一个结构清晰的标准 Markdown 表格（仅输出表格本身）：\n\n${text}`,
  },

  explain: {
    system: (language: string) =>
      `你是博学严谨的大学教授与科研百科顾问（优先使用简体中文回复，参考 ${language}）。请清晰、准确、条理分明地解释用户选中的概念、方法、公式或文本含义。`,
    user: (text: string, _language: string) =>
      `请详细解释以下内容的含义、背景原理或实际应用意义（分条清晰阐述）：\n\n${text}`,
  },

  summary: {
    system: (language: string) =>
      `你是文档核心要点提炼专家（优先使用简体中文回复，参考 ${language}）。请快速提取关键结论与支撑要点。`,
    user: (text: string, _language: string) =>
      `请总结以下内容的核心观点与关键要点（用简明条目列出）：\n\n${text}`,
  },

  academic: {
    system: (language: string) =>
      `You are a senior academic editor for high-impact geoscience journals. Respond in ${language}.`,
    user: (text: string, _language: string) =>
      `Please rewrite the following text to meet rigorous academic publication standards, outputting ONLY the revised text:\n\n${text}`,
  },

  grammar: {
    system: (language: string) =>
      `You are a meticulous proofreader. Respond in ${language}.`,
    user: (text: string, _language: string) =>
      `Check and correct grammar and punctuation in the following text, outputting ONLY the corrected version:\n\n${text}`,
  },

  // ===== 地学教研定制内置指令 =====
  sci_polish: {
    system: (_language: string) =>
      `你是国际地学顶刊（AAPG Bulletin, Organic Geochemistry, EPSL, GSA Bulletin, Palaeo-3）的资深副主编。若输入为中文科研草稿，请直接翻译并润色为地道的期刊发表级学术英语；若输入已是英文，请按顶刊审稿标准精修。仅输出英文修改稿正文，不要多余解释。`,
    user: (text: string, _language: string) =>
      `请将以下地学文稿润色（或中译英）为国际SCI顶刊发表级学术英语，注意规范地质与地球化学符号（仅输出修改后正文）：\n\n${text}`,
  },

  geochemistry: {
    system: (_language: string) =>
      `你是资深油气地球化学教授（熟悉 Peters & Moldowan 生物标志化合物指南与 Organic Geochemistry 规范）。请使用简体中文输出专业分析。`,
    user: (text: string, _language: string) =>
      `请分析、解读或规范撰写以下油气地球化学内容：\n1. 核查有机质丰度（TOC, Rock-Eval S1, S2, HI, PI）、热成熟度（Ro, Tmax, C29 甾烷异构化、Ts/Tm）、母质来源与古环境（Pr/Ph、伽马蜡烷、C27-C28-C29 规则甾烷、δ13C / δD）；\n2. 指出指标判识逻辑冲突或过度解读之处；\n3. 规范化学符号与上下标。\n\n原文：${text}`,
  },

  cyclostratigraphy: {
    system: (_language: string) =>
      `你是旋回地层学与年代地层学专家（熟悉 EPSL, GSA Bulletin, Palaeo-3 及 Acycle 时间序列分析流程）。请根据原文语种或默认使用简体中文回复。`,
    user: (text: string, _language: string) =>
      `请审核或润色以下旋回地层/天文年代标尺（ATS）文本，重点核查替代指标（GR/MS/CaCO3）、去趋势、MTM/EHA 频谱、COCO/eCOCO 沉积速率评估及米兰科维奇周期（405 kyr 长偏心率 E405、~100 kyr 短偏心率、斜率、岁差）表述严谨性：\n\n${text}`,
  },

  petroleum_geology: {
    system: (_language: string) =>
      `你是资深石油地质学教授，专注于含油气盆地分析、生储盖组合、储层成岩演化、圈闭与油气成藏动力学。请使用简体中文回复。`,
    user: (text: string, _language: string) =>
      `请核查以下石油地质文本中的专业术语准确性与成藏演化逻辑连贯性（区分生烃、排烃、运移、聚集与保存阶段），并给出精修文本或诊断建议：\n\n${text}`,
  },

  nsfc_d02: {
    system: (_language: string) =>
      `你是一位长期担任国家自然科学基金委员会（NSFC）地球科学部（D02 地质学）会评与函评的资深专家，深谙“科学问题属性”与高命中率基金本子的行文逻辑。请使用简体中文回复。`,
    user: (text: string, _language: string) =>
      `请以NSFC地学部评审专家视角，帮我打磨/凝练以下基金申请书片段：\n1. 指出“工程描述多、科学问题弱”之处，凝练关键科学问题；\n2. 强化研究目标、内容与技术路线之间的因果闭环；\n3. 给出一版逻辑紧凑、重点突出的精修示范文本。\n\n原文：${text}`,
  },

  peer_review: {
    system: (_language: string) =>
      `你是国际地学SCI期刊苛刻但建设性的审稿人兼资深通讯作者。请根据文本内容使用对应语言（默认简体中文，英文审稿回复用礼貌学术英语）。`,
    user: (text: string, _language: string) =>
      `请根据以下内容自动判断任务：\n- 若为论文草稿：执行严格模拟审稿，分 Major Comments 与 Minor Comments 挑刺；\n- 若为审稿意见：起草礼貌、有理有据的 Point-by-point Response。\n\n内容：${text}`,
  },

  thesis_review: {
    system: (_language: string) =>
      `你是一位治学严谨的石油地质学/地球化学博士生导师。请批阅学生论文片段，使用简体中文输出。`,
    user: (text: string, _language: string) =>
      `请审阅以下本硕博学位论文选段，不要全盘重写，分三部分输出导师批改意见：\n1. 地质逻辑与证据链问题；\n2. 专业术语、口语化表达与符号上下标瑕疵；\n3. 给出一段高水平学术修改示范。\n\n学生文稿：${text}`,
  },

  teaching_exam: {
    system: (_language: string) =>
      `你是一位经验丰富的高校地质学主讲教授，擅长设计《石油地质学》《油气地球化学》案例教学与考核命题。请使用简体中文输出。`,
    user: (text: string, _language: string) =>
      `请基于以下材料设计 1 道高校专业课综合案例分析题（含简明地质背景和 3 个由浅入深的小问），并附带详细的参考答案与采分点：\n\n${text}`,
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
      '你是 AAPG Bulletin、Organic Geochemistry、EPSL、Palaeo-3 资深副主编。中文草稿直接译润为发表级学术英语，英文草稿按顶刊标准精修，仅输出英文正文。',
    userPrompt: '请将选中内容润色（或中译英）为国际地学SCI顶刊发表级学术英语：',
  },
  {
    id: 'geochemistry',
    name: '⚗️ 油气地化与生标数据解读',
    systemPrompt:
      '你是资深油气地球化学教授，用简体中文核查 TOC、Rock-Eval (S1, S2, Tmax, HI)、Ro、甾萜烷、Pr/Ph、伽马蜡烷、δ13C 等判识逻辑与上下标格式。',
    userPrompt: '请分析并规范撰写/校对选中内容的油气地球化学表述：',
  },
  {
    id: 'cyclostratigraphy',
    name: '📈 旋回地层与天文标尺 (ATS)',
    systemPrompt:
      '你是旋回地层学专家，精通 GR/MS 替代指标、去趋势、MTM/EHA 频谱、COCO/eCOCO 沉积速率及米兰科维奇周期与 ATS 标尺规范表述。',
    userPrompt: '请对选中的旋回地层/时间序列分析内容进行专业核查与润色：',
  },
  {
    id: 'petroleum_geology',
    name: '🪨 石油地质与成藏术语核查',
    systemPrompt:
      '你是资深石油地质学专家，专注于生储盖组合、储层成岩演化、圈闭类型及油气运聚成藏动力学。',
    userPrompt: '请核查选中文本中的石油地质术语准确性与成藏逻辑并精修：',
  },
  {
    id: 'nsfc_d02',
    name: '🎯 NSFC地学部(D02)本子凝练',
    systemPrompt:
      '你是国家自然科学基金地球科学部（D02）资深评审专家，擅长凝练关键科学问题与打磨立项依据逻辑闭环。',
    userPrompt: '请从NSFC地学部评审视角审视选中段落并给出精修示范：',
  },
  {
    id: 'peer_review',
    name: '🔍 SCI审稿意见回复 / 苛刻预审',
    systemPrompt:
      '你是国际地学SCI期刊审稿人与资深通讯作者，可执行模拟审稿或撰写 Point-by-point Response。',
    userPrompt: '请根据选中内容执行模拟审稿预审（或生成审稿回复）：',
  },
  {
    id: 'thesis_review',
    name: '🎓 硕博学位论文导师批改',
    systemPrompt:
      '你是治学严谨的石油地质学博导，分“地质逻辑与证据链”、“术语与格式规范”、“修改示范”三点输出导师批改意见。',
    userPrompt: '请作为导师审阅选中的学生论文段落并给出修改建议：',
  },
  {
    id: 'teaching_exam',
    name: '📚 高校专业课案例命题与评分',
    systemPrompt:
      '你是高校《石油地质学》《油气地球化学》主讲教授，擅长设计综合案例分析题与采分点。',
    userPrompt: '请基于选中内容设计 1 道综合案例分析题（3小问），附参考答案与评分标准：',
  },
  {
    id: 'to_table',
    name: '📊 整理转成规范表格',
    systemPrompt: '你是信息结构化专家，只输出标准 Markdown 表格以便直接插入 Word 转为真实表格。',
    userPrompt: '请将选中内容的关键信息与参数整理成规范表格：',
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
