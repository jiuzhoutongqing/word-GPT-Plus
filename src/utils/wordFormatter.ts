import type { Ref } from 'vue'

class WordFormatter {
  private static escapeHtml(str: string): string {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
  }

  // 行内 Markdown 转 HTML（保留真加粗/斜体/代码，并清掉残留星号）
  private static formatInlineHtml(rawText: string): string {
    let text = rawText.trim()

    // 兼容 Gemini 常见的 "***标题**: 内容" 或 "**标题**:" 粘连残留
    text = text.replace(/^\*{3}([^*\n]+?)\*{2}([:：]?)/, '**$1**$2')

    // 先提取行内代码 `code`
    const codePlaceholders: string[] = []
    text = text.replace(/`([^`\n]+)`/g, (_m, code: string) => {
      const idx = codePlaceholders.length
      codePlaceholders.push(
        `<code style="font-family:Consolas,monospace;background:#f3f4f6;color:#c7254e;padding:1pt 3pt;">${this.escapeHtml(code)}</code>`,
      )
      return `@@CODE_TOKEN_${idx}@@`
    })

    // HTML 转义（保护 < > 等地化大小于号不被当成标签）
    let html = this.escapeHtml(text)

    // 还原已转义的常见地化上下标标签（若模型或文本中显式输出了 <sub>/<sup>）
    html = html
      .replace(/&lt;sub&gt;(.*?)&lt;\/sub&gt;/gi, '<sub>$1</sub>')
      .replace(/&lt;sup&gt;(.*?)&lt;\/sup&gt;/gi, '<sup>$1</sup>')

    // 加粗斜体 ***...***
    html = html.replace(/\*\*\*([^\n*]+?)\*\*\*/g, '<strong><em>$1</em></strong>')
    // 加粗 **...**
    html = html.replace(/\*\*([^\n*]+?)\*\*/g, '<strong>$1</strong>')
    // 斜体 *...*（避免误伤数学乘号）
    html = html.replace(/(^|[^\w*])\*([^\s*][^*\n]*?[^\s*]|[^\s*])\*(?!\*)/g, '$1<em>$2</em>')

    // 兜底清除未闭合的孤立 ** 或 *** 或行首残留 #
    html = html.replace(/\*{2,}/g, '').replace(/^#{1,6}\s*/, '')

    // 还原行内代码占位符
    codePlaceholders.forEach((snippet, idx) => {
      html = html.replace(`@@CODE_TOKEN_${idx}@@`, snippet)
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

  // 将完整 Markdown 转为 Word 兼容 HTML（支持标题、列表、表格、加粗、引用、代码块）
  private static markdownToWordHtml(markdown: string): string {
    const cleaned = markdown
      .replace(/<think>[\s\S]*?<\/think>/g, '')
      .replace(/\r\n/g, '\n')
      .replace(/\r/g, '\n')
      .trim()

    const lines = cleaned.split('\n')
    const blocks: string[] = []
    let i = 0

    while (i < lines.length) {
      const line = lines[i] ?? ''
      const trimmed = line.trim()

      // 空行跳过
      if (!trimmed) {
        i++
        continue
      }

      // 分割线 --- / *** 跳过，避免多余符号
      if (/^([-*_]){3,}$/.test(trimmed)) {
        i++
        continue
      }

      // 1. 代码块 ```...```
      if (trimmed.startsWith('```')) {
        const codeLines: string[] = []
        i++
        while (i < lines.length && !(lines[i] ?? '').trim().startsWith('```')) {
          codeLines.push(lines[i] ?? '')
          i++
        }
        i++ // 跳过结束 ```
        blocks.push(
          `<pre style="font-family:Consolas,monospace;font-size:9.5pt;background:#f5f7fa;border:1px solid #d1d5db;padding:6pt;margin:4pt 0;white-space:pre-wrap;">${this.escapeHtml(codeLines.join('\n'))}</pre>`,
        )
        continue
      }

      // 2. Markdown 表格（转换成带框线的真 Word 表格）
      if (line.includes('|') && i + 1 < lines.length && this.isTableSeparator(lines[i + 1] ?? '')) {
        const headers = this.splitTableRow(line)
        i += 2 // 跳过表头和分隔线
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

      // 3. 标题 # ~ ######
      const headingMatch = trimmed.match(/^(#{1,6})\s+(.+)$/)
      if (headingMatch?.[1] && headingMatch[2]) {
        const level = Math.min(headingMatch[1].length, 6)
        let titleText = headingMatch[2].trim()
        // 去掉标题整体外层的 **...**
        titleText = titleText.replace(/^\*\*(.+)\*\*$/, '$1')
        blocks.push(`<h${level}>${this.formatInlineHtml(titleText)}</h${level}>`)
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

      // 5. 无序列表（包含 "* **标题**:" 或 "- 内容" 或 "***标题**:" 粘连）
      const bulletMatch =
        line.match(/^\s*[-*+]\s+(.+)$/) || line.match(/^\s*\*(\*\*[^*\n]+?\*\*.*)$/)
      if (bulletMatch?.[1]) {
        const items: string[] = []
        while (i < lines.length) {
          const cur = lines[i] ?? ''
          const m = cur.match(/^\s*[-*+]\s+(.+)$/) || cur.match(/^\s*\*(\*\*[^*\n]+?\*\*.*)$/)
          if (!m?.[1]) break
          items.push(`<li>${this.formatInlineHtml(m[1])}</li>`)
          i++
        }
        blocks.push(`<ul style="margin:3pt 0;padding-left:18pt;">${items.join('')}</ul>`)
        continue
      }

      // 6. 有序列表 1. 2. 3.
      const orderedMatch = line.match(/^\s*\d+[.)]\s+(.+)$/)
      if (orderedMatch?.[1]) {
        const items: string[] = []
        while (i < lines.length) {
          const cur = lines[i] ?? ''
          const m = cur.match(/^\s*\d+[.)]\s+(.+)$/)
          if (!m?.[1]) break
          items.push(`<li>${this.formatInlineHtml(m[1])}</li>`)
          i++
        }
        blocks.push(`<ol style="margin:3pt 0;padding-left:18pt;">${items.join('')}</ol>`)
        continue
      }

      // 7. 普通正文段落
      blocks.push(`<p style="margin:2pt 0;">${this.formatInlineHtml(trimmed)}</p>`)
      i++
    }

    return blocks.join('')
  }

  // 纯文本清洗器（未勾选格式化或降级时使用，彻底清除 # 和 *）
  static stripMarkdown(text: string): string {
    return text
      .replace(/<think>[\s\S]*?<\/think>/g, '')
      .replace(/\r\n/g, '\n')
      .replace(/```[\w]*\n?/g, '')
      .replace(/^#{1,6}\s+/gm, '')
      .replace(/^\s*[-*+]\s+/gm, '• ')
      .replace(/^\s*>\s?/gm, '')
      .replace(/^\s*([-*_]){3,}\s*$/gm, '')
      .replace(/\*{1,3}([^*\n]+?)\*{1,3}/g, '$1')
      .replace(/\*{1,3}/g, '')
      .replace(/`([^`\n]+)`/g, '$1')
      .replace(/\n{3,}/g, '\n\n')
      .trim()
  }

  static async insertFormattedResult(result: string, insertType: Ref<insertTypes>): Promise<void> {
    if (!result || typeof result !== 'string' || insertType.value === 'NoAction') return

    const html = this.markdownToWordHtml(result)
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
