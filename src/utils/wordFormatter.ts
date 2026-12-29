import type { Ref } from 'vue'

interface DocSegment {
  type: 'md' | 'image'
  text?: string
  mimeType?: string
  base64?: string
}

const DATA_IMAGE_GLOBAL_RE =
  /!\[([^\]]*)\]\(data:(image\/(?:png|jpeg|jpg|webp|gif));base64,([A-Za-z0-9+/=\s]+)\)/gi

class WordFormatter {
  private static stripThoughts(text: string): string {
    return text
      .replace(/<(think|thought)(?:\s[^>]*)?>[\s\S]*?<\/\s*\1\s*>/gi, '')
      .replace(/<(think|thought)(?:\s[^>]*)?>[\s\S]*$/gi, '')
      .replace(/\n*\|\>\n*/g, '\n\n')
  }

  private static normalizeImageLines(text: string): string {
    return text.replace(
      DATA_IMAGE_GLOBAL_RE,
      (_m, alt: string, mime: string, b64: string) =>
        `\n\n![${alt}](data:${mime.toLowerCase()};base64,${b64.replace(/\s+/g, '')})\n\n`,
    )
  }

  private static escapeHtml(str: string): string {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
  }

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

  private static formatInlineHtml(rawText: string): string {
    let text = rawText.trim()

    text = text.replace(/^\*{3}([^*\n]+?)\*{2}([:：]?)/, '**$1**$2')

    const tokens: string[] = []

    text = text.replace(/`([^`\n]+)`/g, (_m, code: string) => {
      const idx = tokens.length
      tokens.push(
        `<code style="font-family:Consolas,monospace;background:#f3f4f6;color:#c7254e;padding:1pt 3pt;">${this.escapeHtml(code)}</code>`,
      )
      return `@@RAW_HTML_TOKEN_${idx}@@`
    })

    text = this.convertLatexInlineToTokens(text, tokens)

    let html = this.escapeHtml(text)

    html = html
      .replace(/&lt;sub&gt;(.*?)&lt;\/sub&gt;/gi, '<sub>$1</sub>')
      .replace(/&lt;sup&gt;(.*?)&lt;\/sup&gt;/gi, '<sup>$1</sup>')

    html = html.replace(/\*\*\*([^\n*]+?)\*\*\*/g, '<strong><em>$1</em></strong>')
    html = html.replace(/\*\*([^\n*]+?)\*\*/g, '<strong>$1</strong>')
    html = html.replace(/(^|[^\w*])\*([^\s*][^*\n]*?[^\s*]|[^\s*])\*(?!\*)/g, '$1<em>$2</em>')

    html = html.replace(/\*{2,}/g, '').replace(/^#{1,6}\s*/, '')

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

  private static peekNextNonEmptyLine(lines: string[], fromIndex: number): string {
    for (let j = fromIndex; j < lines.length; j++) {
      const t = (lines[j] ?? '').trim()
      if (t) return t
    }
    return ''
  }

  private static markdownToHtml(markdown: string, forWord: boolean): string {
    const cleaned = this.normalizeImageLines(this.stripThoughts(markdown))
      .replace(/\r\n/g, '\n')
      .replace(/\r/g, '\n')
      .trim()

    if (!cleaned) return ''

    const lines = cleaned.split('\n')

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
    let chartIndex = 0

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

      // 独立 Data-URI 图表行（聊天框直显高清图 + 下载链接；插入 Word 时由原生图片 API 单独处理）
      const imgMatch = trimmed.match(
        /^!\[([^\]]*)\]\(data:(image\/(?:png|jpeg|jpg|webp|gif));base64,([A-Za-z0-9+/=]+)\)$/i,
      )
      if (imgMatch?.[2] && imgMatch?.[3]) {
        if (!forWord) {
          chartIndex++
          const alt = this.escapeHtml(imgMatch[1] || `chart-${chartIndex}`)
          const mime = imgMatch[2].toLowerCase()
          const ext = mime.includes('jpeg') || mime.includes('jpg') ? 'jpg' : 'png'
          const b64 = imgMatch[3]
          blocks.push(
            `<div style="margin:6px 0;text-align:center;">` +
              `<img src="data:${mime};base64,${b64}" alt="${alt}" style="max-width:100%;height:auto;border-radius:6px;border:1px solid #cbd5e1;background:#ffffff;" />` +
              `<div style="margin-top:3px;"><a href="data:${mime};base64,${b64}" download="geology-chart-${chartIndex}.${ext}" style="font-size:11px;color:#2563eb;text-decoration:none;">下载高清图表 #${chartIndex} (${ext.toUpperCase()})</a></div>` +
              `</div>`,
          )
        }
        i++
        continue
      }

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

      const headingMatch = trimmed.match(/^(#{1,6})\s+(.+)$/)
      if (headingMatch?.[1] && headingMatch[2]) {
        const normalizedLevel = Math.max(1, Math.min(6, headingMatch[1].length - headingOffset))
        let titleText = headingMatch[2].trim()
        titleText = titleText.replace(/^\*\*(.+)\*\*$/, '$1')
        blocks.push(`<h${normalizedLevel}>${this.formatInlineHtml(titleText)}</h${normalizedLevel}>`)
        i++
        continue
      }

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

      const orderedMatch = line.match(/^\s*(\d+)[.)]\s+(.+)$/)
      if (orderedMatch?.[1] && orderedMatch[2]) {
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

      blocks.push(`<p style="${forWord ? 'margin:2pt 0;' : 'margin:3px 0;'}">${this.formatInlineHtml(trimmed)}</p>`)
      i++
    }

    return blocks.join('')
  }

  private static splitSegmentsForWord(markdown: string): DocSegment[] {
    const cleaned = this.normalizeImageLines(this.stripThoughts(markdown))
      .replace(/\r\n/g, '\n')
      .replace(/\r/g, '\n')

    const segments: DocSegment[] = []
    const re = new RegExp(DATA_IMAGE_GLOBAL_RE.source, 'gi')
    let lastIndex = 0
    let match: RegExpExecArray | null

    while ((match = re.exec(cleaned)) !== null) {
      if (match.index > lastIndex) {
        const mdPart = cleaned.slice(lastIndex, match.index).trim()
        if (mdPart) segments.push({ type: 'md', text: mdPart })
      }
      const mimeType = (match[2] || 'image/png').toLowerCase()
      const base64 = (match[3] || '').replace(/\s+/g, '')
      if (base64) {
        segments.push({ type: 'image', mimeType, base64 })
      }
      lastIndex = match.index + match[0].length
    }

    if (lastIndex < cleaned.length) {
      const tail = cleaned.slice(lastIndex).trim()
      if (tail) segments.push({ type: 'md', text: tail })
    }

    return segments
  }

  static toDisplayHtml(markdown: string): string {
    return this.markdownToHtml(markdown, false)
  }

  // 保护代码块里的 # 注释和 * 乘号，并清理巨型 base64 图片为 [图表]
  static stripMarkdown(text: string): string {
    const codeBlocks: string[] = []
    let work = this.stripThoughts(text)
      .replace(DATA_IMAGE_GLOBAL_RE, '[图表]')
      .replace(/\r\n/g, '\n')

    work = work.replace(/```[\w]*\n?([\s\S]*?)```/g, (_m, code: string) => {
      const idx = codeBlocks.length
      codeBlocks.push(code.trimEnd())
      return `@@PLAIN_CODE_BLOCK_${idx}@@`
    })

    work = work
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

    codeBlocks.forEach((code, idx) => {
      work = work.replace(`@@PLAIN_CODE_BLOCK_${idx}@@`, code)
    })

    return work
  }

  static async insertFormattedResult(result: string, insertType: Ref<insertTypes>): Promise<void> {
    if (!result || typeof result !== 'string' || insertType.value === 'NoAction') return

    const segments = this.splitSegmentsForWord(result)
    if (segments.length === 0) return

    await Word.run(async context => {
      let anchorRange = context.document.getSelection()
      let isFirst = true

      for (const seg of segments) {
        if (seg.type === 'md' && seg.text) {
          const html = this.markdownToHtml(seg.text, true)
          if (!html) continue
          if (isFirst && insertType.value === 'replace') {
            anchorRange = anchorRange.insertHtml(html, 'Replace')
          } else {
            anchorRange = anchorRange.insertHtml(html, 'After')
          }
          isFirst = false
        } else if (seg.type === 'image' && seg.base64) {
          // Word insertInlinePictureFromBase64 支持 png/jpeg/gif/bmp
          if (seg.mimeType && !/^image\/(png|jpeg|jpg|gif)$/i.test(seg.mimeType)) {
            continue
          }
          let imgPara: Word.Paragraph
          if (isFirst && insertType.value === 'replace') {
            anchorRange.clear()
            imgPara = anchorRange.insertParagraph('', 'End')
          } else {
            imgPara = anchorRange.insertParagraph('', 'After')
          }
          imgPara.alignment = 'Centered'
          const pic = imgPara.insertInlinePictureFromBase64(seg.base64, 'Start')
          pic.lockAspectRatio = true
          anchorRange = imgPara.getRange('End')
          isFirst = false
        }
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
          for (const text of paragraph.slice().reverse()) {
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
