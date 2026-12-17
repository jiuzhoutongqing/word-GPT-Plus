import type { Ref } from 'vue'

class WordFormatter {
  private static escapeHtml(str: string): string {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
  }

  // 把类似 $g_4-g_3$、$\delta^{13}\text{C}$ 的行内公式转为 Word 原生上下标（不影响 $88 等金额）
  private static convertLatexInlineToTokens(
    text: string,
    tokens: string[],
  ): string {
    return text.replace(/\$([A-Za-z\\][^\n$]{0,60})\$/g, (_m, expr: string) => {
      let clean = this.escapeHtml(expr.trim())
      clean = clean
        .replace(/\\text\{([^}]*)\}/g, '$1')
        .replace(/\\mathrm\{([^}]*)\}/g, '$1')
        .replace(/\\delta/g, 'δ')
        .replace(/\\Delta/g, 'Δ')
        .replace(/\\alpha/g, 'α')
        .replace(/\\beta/g, 'β')
        .replace(/\\gamma/g, 'γ')
        .replace(/\\times/g, '×')
        .replace(/\\pm/g, '±')
        .replace(/\\approx/g, '≈')
        .replace(/\\leq?/g, '≤')
        .replace(/\\geq?/g, '≥')
        .replace(/\\sim/g, '~')
        .replace(/_\{([^}]+)\}/g, '<sub>$1</sub>')
        .replace(/_([A-Za-z0-9+-]+)/g, '<sub>$1</sub>')
        .replace(/\^\{([^}]+)\}/g, '<sup>$1</sup>')
        .replace(/\^([A-Za-z0-9+-]+)/g, '<sup>$1</sup>')
        .replace(/[{}]/g, '')

      const idx = tokens.length
      tokens.push(clean)
      return `@@RAW_HTML_TOKEN_${idx}@@`
    })
  }

  // 行内 Markdown 转 HTML（保留真加粗/斜体/代码/地学上下标，彻底清掉残留星号与井号）
  private static formatInlineHtml(rawText: string): string {
    let text = rawText.trim()

    // 兼容 Gemini 常见的 "***标题**: 内容" 粘连残留
    text = text.replace(/^\*{3}([^*\n]+?)\*{2}([:：]?)/, '**$1**$2')

    const tokens: string[] = []

    // 先提取行内代码 `code`
    text = text.replace(/`([^`\n]+)`/g, (_m, code: string) => {
      const idx = tokens.length
      tokens.push(
        `<code style="font-family:Consolas,monospace;background:#f3f4f6;color:#c7254e;padding:1pt 3pt;">${this.escapeHtml(code)}</code>`,
      )
      return `@@RAW_HTML_TOKEN_${idx}@@`
    })

    // 转换类似 $g_4-g_3$ 的地学上下标
    text = this.convertLatexInlineToTokens(text, tokens)

    // HTML 转义
    let html = this.escapeHtml(text)

    // 还原显式输出的 <sub>/<sup>
    html = html
      .replace(/&lt;sub&gt;(.*?)&lt;\/sub&gt;/gi, '<sub>$1</sub>')
      .replace(/&lt;sup&gt;(.*?)&lt;\/sup&gt;/gi, '<sup>$1</sup>')

    // 加粗斜体 ***...***
    html = html.replace(/\*\*\*([^\n*]+?)\*\*\*/g, '<strong><em>$1</em></strong>')
    // 加粗 **...**
    html = html.replace(/\*\*([^\n*]+?)\*\*/g, '<strong>$1</strong>')
    // 斜体 *...*
    html = html.replace(/(^|[^\w*])\*([^\s*][^*\n]*?[^\s*]|[^\s*])\*(?!\*)/g, '$1<em>$2</em>')

    // 兜底清除未闭合的孤立 ** 或 *** 或行首残留 #
    html = html.replace(/\*{2,}/g, '').replace(/^#{1,6}\s*/, '')

    // 还原代码与上下标占位符
    tokens.forEach((snippet, idx) => {
      html = html.replace(`@@RAW_HTML_TOKEN_${idx}@@`, snippet)
    })

    return html
  }

  private static isTableSeparator(line: string): boolean {
    const trimmed = line.trim()
    return /^\|?(\s*:?-{2,}:?\s*\|)+\s*:?-{2,}:?\s*\|?$/.test(trimmed)
  }

  private static splitTableRow(line: string): string[] {
    let trimmed = line.trim()
    if (trimmed.startsWith('|')) trimmed = trimmed.slice(1)
    if (trimmed.endsWith('|')) trimmed = trimmed.slice(0, -1)
    return trimmed.split('|').map(cell => cell.trim())
  }

  // 查找下一条非空行
  private static peekNextNonEmptyLine(lines: string[], fromIndex: number): string {
    for (let j = fromIndex; j < lines.length; j++) {
      const t = (lines[j] ?? '').trim()
      if (t) return t
    }
    return ''
  }

  // 核心：统一将 Markdown 转为标准分级 HTML（供聊天框预览与 Word 插入共用，保证标题层级完全一致）
  private static markdownToHtml(markdown: string, forWord: boolean): string {
    const cleaned = markdown
      .replace(/<think>[\s\S]*?<\/think>/g, '')
      .replace(/\r\n/g, '\n')
      .replace(/\r/g, '\n')
      .trim()

    if (!cleaned) return ''

    const lines = cleaned.split('\n')

    // 自动检测最小标题级别（例如 AI 只输出 ###，则自动映射为一级标题 H1/标题1，避免直接跳到 标题3）
    let minHeadingLevel = 7
    for (const line of lines) {
      const m = line.trim().match(/^(#{1,6})\s+.+$/)
      if (m?.[1]) {
        minHeadingLevel = Math.min(minHeadingLevel, m[1].length)
      }
    }
    const headingOffset = minHeadingLevel <= 6 ? minHeadingLevel - 1 : 0

    const blocks: string[] = []
    let i = 0

    while (i < lines.length) {
      const line = lines[i] ?? ''
      const trimmed = line.trim()

      if (!trimmed) {
        i++
        continue
      }

      if (/^([-*_]){3,}$/.test(trimmed)) {
        i++
        continue
      }

      // 1. 代码块
      if (trimmed.startsWith('```')) {
        const codeLines: string[] = []
        i++
        while (i < lines.length && !(lines[i] ?? '').trim().startsWith('```')) {
          codeLines.push(lines[i] ?? '')
          i++
        }
        i++
        blocks.push(
          `<pre style="font-family:Consolas,monospace;font-size:9.5pt;background:#f5f7fa;border:1px solid #d1d5db;padding:6pt;margin:4pt 0;white-space:pre-wrap;">${this.escapeHtml(codeLines.join('\n'))}</pre>`,
        )
        continue
      }

      // 2. Markdown 表格 -> 真表格
      if (line.includes('|') && i + 1 < lines.length && this.isTableSeparator(lines[i + 1] ?? '')) {
        const headers = this.splitTableRow(line)
        i += 2
        const rows: string[][] = []
        while (i < lines.length) {
          const rowLine = lines[i] ?? ''
          if (!rowLine.trim() || !rowLine.includes('|')) break
          rows.push(this.splitTableRow(rowLine))
          i++
        }

        const thStyle =
          'border:1px solid #666666;background-color:#eef2f6;padding:4pt 6pt;font-weight:bold;text-align:left;'
        const tdStyle = 'border:1px solid #888888;padding:4pt 6pt;text-align:left;'

        let tableHtml = '<table style="border-collapse:collapse;width:100%;margin:6pt 0;"><thead><tr>'
        headers.forEach(h => {
          tableHtml += `<th style="${thStyle}">${this.formatInlineHtml(h)}</th>`
        })
        tableHtml += '</tr></thead><tbody>'

        rows.forEach(row => {
          tableHtml += '<tr>'
          for (let col = 0; col < headers.length; col++) {
            tableHtml += `<td style="${tdStyle}">${this.formatInlineHtml(row[col] ?? '')}</td>`
          }
          tableHtml += '</tr>'
        })
        tableHtml += '</tbody></table>'
        blocks.push(tableHtml)
        continue
      }

      // 3. 标题（已统一归一化级别，聊天框与 Word 完全一致）
      const headingMatch = trimmed.match(/^(#{1,6})\s+(.+)$/)
      if (headingMatch?.[1] && headingMatch[2]) {
        const normalizedLevel = Math.max(1, Math.min(6, headingMatch[1].length - headingOffset))
        let titleText = headingMatch[2].trim()
        titleText = titleText.replace(/^\*\*(.+)\*\*$/, '$1')
        blocks.push(`<h${normalizedLevel}>${this.formatInlineHtml(titleText)}</h${normalizedLevel}>`)
        i++
        continue
      }

      // 4. 引用 >
      if (trimmed.startsWith('>')) {
        const quoteLines: string[] = []
        while (i < lines.length && (lines[i] ?? '').trim().startsWith('>')) {
          quoteLines.push(this.formatInlineHtml((lines[i] ?? '').trim().replace(/^>\s*/, '')))
          i++
        }
        blocks.push(
          `<blockquote style="border-left:3pt solid #64748b;padding-left:8pt;color:#475569;margin:4pt 0;">${quoteLines.join('<br/>')}</blockquote>`,
        )
        continue
      }

      // 5. 无序列表
      const bulletMatch =
        line.match(/^\s*[-*+]\s+(.+)$/) || line.match(/^\s*\*(\*\*[^*\n]+?\*\*.*)$/)
      if (bulletMatch?.[1]) {
        const items: string[] = []
        while (i < lines.length) {
          const cur = lines[i] ?? ''
          if (!cur.trim()) {
            const nextNonEmpty = this.peekNextNonEmptyLine(lines, i + 1)
            if (/^([-*+]\s+|\*\*\*[^*\n]+?\*\*)/.test(nextNonEmpty)) {
              i++
              continue
            }
            break
          }
          const m = cur.match(/^\s*[-*+]\s+(.+)$/) || cur.match(/^\s*\*(\*\*[^*\n]+?\*\*.*)$/)
          if (!m?.[1]) break
          items.push(`<li>${this.formatInlineHtml(m[1])}</li>`)
          i++
        }
        blocks.push(`<ul style="margin:3pt 0;padding-left:18pt;">${items.join('')}</ul>`)
        continue
      }

      // 6. 有序条目 1. 2. 3.
      const orderedMatch = line.match(/^\s*(\d+)[.)]\s+(.+)$/)
      if (orderedMatch?.[1] && orderedMatch[2]) {
        // 判断下一条非空行是不是紧接的另一个编号条目（连续列表才用 <ol>；若中间夹了正文说明，则保留原编号 1./2./3. 防 Word 重置成 1.）
        const nextNonEmpty = this.peekNextNonEmptyLine(lines, i + 1)
        const isContiguousList = /^\d+[.)]\s+/.test(nextNonEmpty)

        if (isContiguousList) {
          const items: string[] = []
          while (i < lines.length) {
            const cur = lines[i] ?? ''
            if (!cur.trim()) {
              const peek = this.peekNextNonEmptyLine(lines, i + 1)
              if (/^\d+[.)]\s+/.test(peek)) {
                i++
                continue
              }
              break
            }
            const m = cur.match(/^\s*\d+[.)]\s+(.+)$/)
            if (!m?.[1]) break
            items.push(`<li>${this.formatInlineHtml(m[1])}</li>`)
            i++
          }
          blocks.push(`<ol style="margin:3pt 0;padding-left:18pt;">${items.join('')}</ol>`)
        } else {
          // 独立编号小标题（如 "2. **轨道驱动下...**"）：保留准确编号 2. / 3.，不被 Word 重置成 1.
          const num = orderedMatch[1]
          const body = orderedMatch[2].trim()
          const isAllBold = /^\*\*[^*]+\*\*$/.test(body)
          const marginStyle = forWord ? 'margin:6pt 0 2pt 0;' : 'margin:6px 0 2px 0;'
          if (isAllBold) {
            const cleanBody = body.replace(/^\*\*|\*\*$/g, '')
            blocks.push(`<p style="${marginStyle}"><strong>${num}. ${this.formatInlineHtml(cleanBody)}</strong></p>`)
          } else {
            blocks.push(`<p style="${marginStyle}"><strong>${num}.</strong> ${this.formatInlineHtml(body)}</p>`)
          }
          i++
        }
        continue
      }

      // 7. 普通正文段落
      blocks.push(`<p style="${forWord ? 'margin:2pt 0;' : 'margin:3px 0;'}">${this.formatInlineHtml(trimmed)}</p>`)
      i++
    }

    return blocks.join('')
  }

  // 供聊天界面预览调用
  static toDisplayHtml(markdown: string): string {
    return this.markdownToHtml(markdown, false)
  }

  // 纯文本清洗器（未勾选格式化或复制时使用）
  static stripMarkdown(text: string): string {
    return text
      .replace(/<think>[\s\S]*?<\/think>/g, '')
      .replace(/\r\n/g, '\n')
      .replace(/```[\w]*\n?/g, '')
      .replace(/^#{1,6}\s+/gm, '')
      .replace(/^\s*[-*+]\s+/gm, '• ')
      .replace(/^\s*>\s?/gm, '')
      .replace(/^\s*([-*_]){3,}\s*$/gm, '')
      .replace(/\$([A-Za-z\\][^\n$]{0,60})\$/g, (_m, expr: string) => expr.replace(/[{}]/g, ''))
      .replace(/\*{1,3}([^*\n]+?)\*{1,3}/g, '$1')
      .replace(/\*{1,3}/g, '')
      .replace(/`([^`\n]+)`/g, '$1')
      .replace(/\n{3,}/g, '\n\n')
      .trim()
  }

  static async insertFormattedResult(result: string, insertType: Ref<insertTypes>): Promise<void> {
    if (!result || typeof result !== 'string' || insertType.value === 'NoAction') return

    const html = this.markdownToHtml(result, true)
    if (!html) return

    await Word.run(async context => {
      const range = context.document.getSelection()

      switch (insertType.value) {
        case 'replace':
          range.insertHtml(html, 'Replace')
          break
        case 'append':
          range.insertHtml(html, 'End')
          break
        case 'newLine':
          range.insertHtml(html, 'After')
          break
      }

      await context.sync()
    })
  }

  static async insertPlainResult(result: string, insertType: Ref<insertTypes>): Promise<void> {
    const clean = this.stripMarkdown(result)
    const paragraph = clean.replace(/\n+/g, '\n').split('\n')

    switch (insertType.value) {
      case 'replace':
        await Word.run(async context => {
          const range = context.document.getSelection()
          range.insertText(paragraph[0] ?? '', 'Replace')
          for (const text of paragraph.slice(1).reverse()) {
            range.insertParagraph(text, 'After')
          }
          await context.sync()
        })
        break
      case 'append':
        await Word.run(async context => {
          const range = context.document.getSelection()
          range.insertText(paragraph[0] ?? '', 'End')
          for (const text of paragraph.slice(1).reverse()) {
            range.insertParagraph(text, 'After')
          }
          await context.sync()
        })
        break
      case 'newLine':
        await Word.run(async context => {
          const range = context.document.getSelection()
          for (const text of paragraph.slice().reverse()) {
            range.insertParagraph(text, 'After')
          }
          await context.sync()
        })
        break
      case 'NoAction':
        break
    }
  }
}

export { WordFormatter }
