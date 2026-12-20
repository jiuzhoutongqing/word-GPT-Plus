<template>
  <CheckPointsPage
    v-if="showCheckpoints"
    :thread-id="threadId"
    :saver="saver"
    :current-checkpoint-id="currentCheckpointId"
    @close="showCheckpoints = false"
    @restore="handleRestore"
    @select-thread="handleSelectThread"
  />
  <div
    v-show="!showCheckpoints"
    class="itemse-center relative flex h-full w-full flex-col justify-center bg-bg-secondary p-1"
  >
    <div class="relative flex h-full w-full flex-col gap-1 rounded-md">
      <!-- Header -->
      <div class="flex justify-between rounded-sm p-1">
        <div class="flex flex-1 items-center gap-2 text-accent">
          <Sparkles :size="18" />
          <span class="text-sm font-semibold text-main" title="Geology v2.7">Geology</span>
        </div>
        <div class="flex items-center gap-1 rounded-md border border-accent/10">
          <CustomButton
            :title="t('newChat')"
            :icon="Plus"
            text=""
            type="secondary"
            class="border-none p-1!"
            :icon-size="18"
            @click="startNewChat"
          />
          <CustomButton
            :title="t('settings')"
            :icon="Settings"
            text=""
            type="secondary"
            class="border-none p-1!"
            :icon-size="18"
            @click="settings"
          />
          <CustomButton
            :title="t('checkPoints')"
            :icon="History"
            text=""
            type="secondary"
            class="border-none p-1!"
            :icon-size="18"
            @click="checkPoints"
          />
        </div>
      </div>

      <!-- 划词实时感知提示条 -->
      <div
        class="flex items-center justify-between gap-2 rounded-md border border-border-secondary bg-surface px-2 py-1 text-xs"
      >
        <span v-if="selectedCharCount > 0" class="truncate font-medium text-accent">
          已划选 {{ selectedCharCount }} 字：“{{ selectedPreview }}”
        </span>
        <span v-else class="truncate text-secondary">
          在文档中划选文字，点击下方按钮一键处理
        </span>
        <button
          class="shrink-0 cursor-pointer border-none bg-transparent p-0 text-xs text-secondary hover:text-accent"
          title="切换展开/收起地学快捷栏"
          @click="showQuickPanel = !showQuickPanel"
        >
          {{ showQuickPanel ? '收起' : '展开' }}
        </button>
      </div>

      <!-- WPS 同款中文功能区 + 地学专库快捷按钮 -->
      <div v-show="showQuickPanel" class="flex flex-col gap-1 rounded-md bg-surface p-1.5 shadow-xs">
        <div class="flex flex-wrap gap-1">
          <button
            v-for="action in commonQuickActions"
            :key="action.key"
            :title="action.tip"
            :disabled="loading"
            class="cursor-pointer rounded border border-border-secondary bg-bg-secondary px-2 py-0.5 text-xs text-main hover:border-accent hover:text-accent disabled:cursor-not-allowed disabled:opacity-50"
            @click="applyQuickAction(action.key)"
          >
            {{ action.label }}
          </button>
        </div>
        <div class="flex flex-wrap items-center gap-1 border-t border-border-secondary pt-1">
          <button
            v-for="action in geoQuickActions"
            :key="action.key"
            :title="action.tip"
            :disabled="loading"
            class="cursor-pointer rounded border border-accent/25 bg-accent/5 px-2 py-0.5 text-xs font-medium text-accent hover:bg-accent/15 disabled:cursor-not-allowed disabled:opacity-50"
            @click="applyQuickAction(action.key)"
          >
            {{ action.label }}
          </button>
        </div>
      </div>

      <!-- 完整模板下拉框 -->
      <div class="flex w-full items-center gap-2 overflow-hidden rounded-md">
        <SingleSelect
          v-model="selectedPromptId"
          :key-list="savedPrompts.map(prompt => prompt.id)"
          :placeholder="t('selectPrompt')"
          title=""
          :fronticon="false"
          class="w-full! flex-1! bg-surface! text-xs!"
          @change="loadSelectedPrompt"
        >
          <template #item="{ item }">
            {{ savedPrompts.find(prompt => prompt.id === item)?.name || item }}
          </template>
        </SingleSelect>
      </div>

      <!-- Chat Messages Container -->
      <div
        ref="messagesContainer"
        class="flex flex-1 flex-col gap-4 overflow-y-auto rounded-md border border-border-secondary bg-surface p-2 shadow-sm"
      >
        <div
          v-if="history.length === 0"
          class="flex h-full flex-col items-center justify-center gap-4 p-8 text-center text-accent"
        >
          <Sparkles :size="32" />
          <p class="font-semibold text-main">
            Geology 科研与教学工作台
          </p>
          <p class="text-xs font-semibold text-secondary">
            在文档中选中段落，使用上方按钮、右键菜单或直接提问
          </p>
        </div>

        <div
          v-for="(msg, index) in displayHistory"
          :key="msg.id || index"
          class="group flex items-end gap-4 [.user]:flex-row-reverse"
          :class="msg instanceof AIMessage ? 'assistant' : 'user'"
        >
          <div
            class="flex min-w-0 flex-1 flex-col gap-1 group-[.assistant]:items-start group-[.assistant]:text-left group-[.user]:items-end group-[.user]:text-left"
          >
            <div
              class="group w-full max-w-[96%] rounded-md border border-border-secondary p-2 text-sm leading-[1.5] wrap-break-word text-main/90 shadow-sm group-[.assistant]:bg-bg-tertiary group-[.assistant]:text-left group-[.user]:w-auto group-[.user]:bg-accent/10 group-[.user]:whitespace-pre-wrap"
            >
              <!-- 等待首字时的简洁思考条（显示当前 Thinking level） -->
              <div
                v-if="isCurrentGenerating(msg, index) && !getMessageText(msg).trim()"
                class="inline-flex max-w-full items-center gap-2 rounded-lg bg-[#f1f3f4] px-2.5 py-1 text-xs font-medium text-slate-600"
              >
                <Loader2 :size="13" class="shrink-0 animate-spin text-accent" />
                <span>正在思考...</span>
                <span
                  v-if="thoughtLevelByIndex[index]"
                  class="rounded bg-white px-1.5 py-0.5 text-[10px] font-normal text-slate-500"
                >
                  {{ thoughtLevelByIndex[index] }}
                </span>
                <span class="text-[11px] font-normal text-slate-500">{{ thinkingSeconds.toFixed(1) }}s</span>
              </div>

              <template v-else>
                <template v-for="(segment, idx) in renderSegments(msg)" :key="idx">
                  <div
                    v-if="segment.type === 'text' && msg instanceof AIMessage"
                    class="geo-chat-md"
                    v-html="WordFormatter.toDisplayHtml(segment.text)"
                  />
                  <span v-else-if="segment.type === 'text'">{{ segment.text.trim() }}</span>

                  <!-- 双层思考结构 + 显示当前 Thinking level + 流式自动中译 -->
                  <details
                    v-else
                    class="thought-outer group/outer mb-2 w-full"
                  >
                    <summary
                      class="thought-summary inline-flex max-w-full cursor-pointer list-none items-center gap-1.5 rounded-lg py-0.5 text-xs font-medium text-slate-600 transition-colors hover:text-slate-900 select-none"
                    >
                      <Loader2
                        v-if="isThoughtStreaming(msg, index, segment)"
                        :size="13"
                        class="shrink-0 animate-spin text-accent"
                      />
                      <Sparkles
                        v-else
                        :size="13"
                        class="shrink-0 text-slate-500"
                      />
                      <span class="min-w-0 truncate">
                        <template v-if="isThoughtStreaming(msg, index, segment)">
                          {{ getThoughtHeadline(getDisplayedThoughtText(index, segment.text), true) }}
                        </template>
                        <template v-else>
                          思考过程
                        </template>
                      </span>
                      <span
                        v-if="thoughtLevelByIndex[index]"
                        class="shrink-0 rounded bg-slate-200/70 px-1.5 py-0.5 text-[10px] font-normal text-slate-600"
                      >
                        {{ thoughtLevelByIndex[index] }}
                      </span>
                      <span
                        v-if="getThoughtBadgeSeconds(msg, index, segment)"
                        class="shrink-0 text-[11px] font-normal text-slate-400"
                      >
                        {{ getThoughtBadgeSeconds(msg, index, segment) }}s
                      </span>
                      <ChevronDown
                        :size="14"
                        class="shrink-0 text-slate-400 transition-transform group-open/outer:rotate-180"
                      />
                    </summary>

                    <!-- 展开态 -->
                    <div class="mt-1.5 ml-1.5 border-l border-slate-200 pl-3">
                      <details open class="group/inner">
                        <summary
                          class="thought-summary mb-1.5 flex max-w-full cursor-pointer list-none items-center justify-between gap-2 text-xs font-medium text-slate-700 select-none"
                        >
                          <div class="flex min-w-0 items-center gap-1.5">
                            <Loader2
                              v-if="isThoughtStreaming(msg, index, segment)"
                              :size="12"
                              class="shrink-0 animate-spin text-accent"
                            />
                            <Sparkles
                              v-else
                              :size="12"
                              class="shrink-0 text-slate-500"
                            />
                            <span class="min-w-0 truncate">
                              {{ getThoughtHeadline(getDisplayedThoughtText(index, segment.text), isThoughtStreaming(msg, index, segment)) }}
                            </span>
                            <Check
                              v-if="!isThoughtStreaming(msg, index, segment)"
                              :size="13"
                              class="shrink-0 text-emerald-600"
                            />
                            <ChevronDown
                              :size="13"
                              class="shrink-0 text-slate-400 transition-transform group-open/inner:rotate-180"
                            />
                          </div>

                          <button
                            v-if="!isThoughtStreaming(msg, index, segment)"
                            type="button"
                            class="shrink-0 cursor-pointer rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-normal text-slate-500 hover:border-accent hover:text-accent"
                            @click.prevent.stop="handleThoughtLangButton(index, segment.text)"
                          >
                            <template v-if="translatingThoughtByIndex[index]">
                              翻译中...
                            </template>
                            <template v-else-if="translatedThoughtsByIndex[index]">
                              {{ showOriginalThoughtByIndex[index] ? '查看中文' : 'EN 原文' }}
                            </template>
                            <template v-else-if="isMostlyEnglish(segment.text)">
                              译为中文
                            </template>
                            <template v-else>
                              中文
                            </template>
                          </button>
                        </summary>
                        <div
                          class="thought-body max-h-[420px] overflow-y-auto rounded-lg bg-[#f3f4f6] px-3 py-2 text-xs leading-relaxed text-slate-600"
                          v-html="formatThoughtBodyHtml(getDisplayedThoughtText(index, segment.text))"
                        />
                      </details>
                      <div class="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                        <span v-if="getThoughtBadgeSeconds(msg, index, segment)">
                          {{ getThoughtBadgeSeconds(msg, index, segment) }}s
                        </span>
                        <span v-if="translatingThoughtByIndex[index]" class="text-accent">
                          正在转为简体中文...
                        </span>
                        <span v-else-if="thoughtTranslateErrorByIndex[index]" class="text-danger">
                          {{ thoughtTranslateErrorByIndex[index] }}
                        </span>
                      </div>
                    </div>
                  </details>
                </template>

                <!-- 流式输出正文时的底部动态状态条 -->
                <div
                  v-if="isCurrentGenerating(msg, index) && getReplyCharCount(msg) > 0"
                  class="mt-1 flex items-center gap-1.5 border-t border-border-secondary/60 pt-1 text-xs text-accent"
                >
                  <Loader2 :size="12" class="animate-spin" />
                  <span>正在输出... {{ thinkingSeconds.toFixed(1) }}s · {{ getReplyCharCount(msg) }} 字</span>
                </div>
              </template>
            </div>

            <!-- 回复操作栏 -->
            <div
              v-if="msg instanceof AIMessage && !isCurrentGenerating(msg, index)"
              class="flex flex-wrap items-center gap-1"
            >
              <CustomButton
                :title="t('replaceSelectedText')"
                text=""
                :icon="FileText"
                type="secondary"
                class="bg-surface! p-1.5! text-secondary!"
                :icon-size="12"
                :disabled="loading"
                @click="insertToDocument(cleanMessageText(msg), 'replace')"
              />
              <CustomButton
                :title="t('appendToSelection')"
                text=""
                :icon="Plus"
                type="secondary"
                class="bg-surface! p-1.5! text-secondary!"
                :icon-size="12"
                :disabled="loading"
                @click="insertToDocument(cleanMessageText(msg), 'append')"
              />
              <CustomButton
                :title="t('copyToClipboard')"
                text=""
                :icon="Copy"
                type="secondary"
                class="bg-surface! p-1.5! text-secondary!"
                :icon-size="12"
                @click="copyToClipboard(cleanMessageText(msg))"
              />
              <CustomButton
                title="再次生成"
                text=""
                :icon="RotateCcw"
                type="secondary"
                class="bg-surface! p-1.5! text-secondary!"
                :icon-size="12"
                :disabled="loading"
                @click="regenerateMessage(msg)"
              />
              <CustomButton
                title="删除此条对话"
                text=""
                :icon="Trash2"
                type="secondary"
                class="bg-surface! p-1.5! text-secondary! hover:text-danger!"
                :icon-size="12"
                :disabled="loading"
                @click="deleteMessage(msg)"
              />
              <span class="ml-1 text-[11px] text-secondary">
                {{ getReplyCharCount(msg) }} 字<template v-if="getReplyDuration(msg)"> · {{ getReplyDuration(msg) }}s</template><template v-if="thoughtLevelByIndex[index]"> · {{ thoughtLevelByIndex[index] }}</template>
              </span>
            </div>
          </div>
        </div>
      </div>

      <!-- Input Area -->
      <div class="flex flex-col gap-1 rounded-md">
        <div class="flex items-center justify-between gap-1 overflow-hidden">
          <div class="flex shrink-0 gap-1 rounded-sm border border-border bg-surface p-0.5">
            <button
              class="cursor-po flex h-7 w-7 items-center justify-center rounded-md border-none text-secondary hover:bg-accent/30 hover:text-white! [.active]:text-accent"
              :class="{ active: mode === 'ask' }"
              title="Ask Mode"
              @click="mode = 'ask'"
            >
              <MessageSquare :size="14" />
            </button>
            <button
              class="cursor-po flex h-7 w-7 items-center justify-center rounded-md border-none text-secondary hover:bg-accent/30 hover:text-white! [.active]:text-accent"
              :class="{ active: mode === 'agent' }"
              title="Agent Mode"
              @click="mode = 'agent'"
            >
              <BotMessageSquare :size="17" />
            </button>
          </div>
          <div class="flex min-w-0 flex-1 gap-1 overflow-hidden">
            <select
              v-model="settingForm.api"
              class="h-7 shrink-0 cursor-pointer rounded-md border border-border bg-surface p-1 text-xs text-secondary hover:border-accent focus:outline-none disabled:cursor-not-allowed disabled:bg-secondary"
            >
              <option v-for="item in settingPreset.api.optionObj" :key="item.value" :value="item.value">
                {{ item.label.replace('official', 'OpenAI') }}
              </option>
            </select>
            <select
              v-if="currentModelOptions && currentModelOptions.length > 0"
              v-model="currentModelSelect"
              class="h-7 max-w-full min-w-0 flex-1 cursor-pointer truncate rounded-md border border-border bg-surface p-1 text-xs text-secondary hover:border-accent focus:outline-none"
            >
              <option v-for="item in currentModelOptions" :key="item" :value="item">
                {{ item }}
              </option>
            </select>
            <!-- 新增：Thinking level 思考级别下拉选项 -->
            <select
              v-if="showThinkingLevelSelect"
              v-model="thinkingLevel"
              title="Thinking level（思考级别）"
              class="h-7 shrink-0 cursor-pointer rounded-md border border-border bg-surface p-1 text-xs text-secondary hover:border-accent focus:outline-none"
            >
              <option v-for="opt in thinkingLevelOptions" :key="opt.value" :value="opt.value">
                {{ opt.label }}
              </option>
            </select>
          </div>
        </div>
        <div
          class="flex min-w-12 items-center gap-2 rounded-md border border-border bg-surface p-2 focus-within:border-accent"
        >
          <textarea
            ref="inputTextarea"
            v-model="userInput"
            class="placeholder::text-secondary block max-h-30 flex-1 resize-none overflow-y-auto border-none bg-transparent py-2 text-xs leading-normal text-main outline-none placeholder:text-xs"
            :placeholder="mode === 'ask' ? $t('askAnything') : $t('directTheAgent')"
            rows="1"
            @keydown.enter.exact.prevent="sendMessage"
            @input="adjustTextareaHeight"
          />
          <button
            v-if="loading"
            class="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-sm border-none bg-danger text-white"
            title="Stop"
            @click="stopGeneration"
          >
            <Square :size="18" />
          </button>
          <button
            v-else
            class="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-sm border-none bg-accent text-white disabled:cursor-not-allowed disabled:bg-accent/50"
            title="Send"
            :disabled="!userInput.trim()"
            @click="sendMessage"
          >
            <Send :size="18" />
          </button>
        </div>
        <div class="flex justify-center gap-3 px-1">
          <label class="flex h-3.5 w-3.5 flex-1 cursor-pointer items-center gap-1 text-xs text-secondary">
            <input v-model="useWordFormatting" type="checkbox" />
            <span>{{ $t('useWordFormattingLabel') }}</span>
          </label>
          <label class="flex h-3.5 w-3.5 flex-1 cursor-pointer items-center gap-1 text-xs text-secondary">
            <input v-model="useSelectedText" type="checkbox" />
            <span>{{ $t('includeSelectionLabel') }}</span>
          </label>
        </div>
      </div>
    </div>
  </div>
</template>

<script lang="ts" setup>
import type { Message } from '@langchain/core/messages'
import { AIMessage, HumanMessage, SystemMessage } from '@langchain/core/messages'
import { ChatGoogleGenerativeAI } from '@langchain/google-genai'
import { ChatOpenAI } from '@langchain/openai'
import {
  BotMessageSquare,
  Check,
  ChevronDown,
  Copy,
  FileText,
  History,
  Loader2,
  MessageSquare,
  Plus,
  RotateCcw,
  Send,
  Settings,
  Sparkles,
  Square,
  Trash2,
} from '@lucide/vue'
import { useStorage } from '@vueuse/core'
import { v4 as uuidv4 } from 'uuid'
import { computed, nextTick, onBeforeMount, onBeforeUnmount, ref, toRaw, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'

import { type CheckpointTuple, IndexedDBSaver } from '@/api/checkpoints'
import { insertFormattedResult, insertResult } from '@/api/common'
import type { ProviderConfig } from '@/api/types'
import { getAgentResponse, getChatResponse } from '@/api/union'
import CustomButton from '@/components/CustomButton.vue'
import SingleSelect from '@/components/SingleSelect.vue'
import CheckPointsPage from '@/pages/checkPointsPage.vue'
import { getActiveTools } from '@/utils/activeTools'
import { messageContentToText, restoreChatMessages } from '@/utils/chatMessages'
import { checkAuth } from '@/utils/common'
import { type buildInPrompt, defaultGeoSavedPrompts, getBuiltInPrompt } from '@/utils/constant'
import { logDiagnostic } from '@/utils/diagnostics'
import { localStorageKey } from '@/utils/enum'
import { message as messageUtil } from '@/utils/message'
import useSettingForm from '@/utils/settingForm'
import { settingPreset } from '@/utils/settingPreset'
import { WordFormatter } from '@/utils/wordFormatter'

const router = useRouter()
const { t } = useI18n()

const settingForm = useSettingForm()

interface SavedPrompt {
  id: string
  name: string
  systemPrompt: string
  userPrompt: string
}

const savedPrompts = ref<SavedPrompt[]>([])
const selectedPromptId = ref<string>('')
const customSystemPrompt = ref<string>('')

const promptSystemMap = new WeakMap<Message, string>()
const replyDurationMap = new WeakMap<Message, string>()
const thoughtDurationByIndex = ref<Record<number, string>>({})
const thoughtLevelByIndex = ref<Record<number, string>>({})

// 思考过程自动中文翻译状态
const translatedThoughtsByIndex = ref<Record<number, string>>({})
const translatingThoughtByIndex = ref<Record<number, boolean>>({})
const showOriginalThoughtByIndex = ref<Record<number, boolean>>({})
const thoughtTranslateErrorByIndex = ref<Record<number, string>>({})

function clearThoughtMeta() {
  thoughtDurationByIndex.value = {}
  thoughtLevelByIndex.value = {}
  translatedThoughtsByIndex.value = {}
  translatingThoughtByIndex.value = {}
  showOriginalThoughtByIndex.value = {}
  thoughtTranslateErrorByIndex.value = {}
}

function clearThoughtMetaAt(idx: number) {
  delete thoughtDurationByIndex.value[idx]
  delete thoughtLevelByIndex.value[idx]
  delete translatedThoughtsByIndex.value[idx]
  delete translatingThoughtByIndex.value[idx]
  delete showOriginalThoughtByIndex.value[idx]
  delete thoughtTranslateErrorByIndex.value[idx]
}

function loadSavedPrompts() {
  const stored = localStorage.getItem('savedPrompts')
  let parsed: SavedPrompt[] = []
  if (stored) {
    try {
      parsed = JSON.parse(stored)
    } catch (error) {
      logDiagnostic('error', '[Prompts] Error loading saved prompts', { error })
      parsed = []
    }
  }

  const existingIds = new Set(parsed.map(p => p.id))
  const missingGeoPrompts = defaultGeoSavedPrompts.filter(p => !existingIds.has(p.id))
  const merged = [...missingGeoPrompts, ...parsed]

  if (missingGeoPrompts.length > 0) {
    localStorage.setItem('savedPrompts', JSON.stringify(merged))
  }
  savedPrompts.value = merged
}

function loadSelectedPrompt() {
  if (!selectedPromptId.value) {
    customSystemPrompt.value = ''
    return
  }

  const prompt = savedPrompts.value.find(p => p.id === selectedPromptId.value)
  if (prompt) {
    customSystemPrompt.value = prompt.systemPrompt
    userInput.value = prompt.userPrompt
    adjustTextareaHeight()

    if (inputTextarea.value) {
      inputTextarea.value.focus()
    }
  }
}

// Chat state
const mode = useStorage(localStorageKey.chatMode, 'ask' as 'ask' | 'agent')
const thinkingLevel = useStorage('geoThinkingLevel', 'auto')
const history = ref<Message[]>([])
const userInput = ref('')
const loading = ref(false)
const messagesContainer = ref<HTMLElement>()
const inputTextarea = ref<HTMLTextAreaElement>()
const abortController = ref<AbortController | null>(null)
const threadId = useStorage(localStorageKey.threadId, uuidv4())
const showCheckpoints = ref(false)
const saver = new IndexedDBSaver()
const currentCheckpointId = ref<string>('')

// 思考/生成实时计时状态
const thinkingSeconds = ref(0)
let thinkingTimer: ReturnType<typeof setInterval> | null = null

function startThinkingTimer() {
  stopThinkingTimer()
  thinkingSeconds.value = 0
  const startMs = Date.now()
  thinkingTimer = setInterval(() => {
    thinkingSeconds.value = (Date.now() - startMs) / 1000
  }, 100)
}

function stopThinkingTimer(targetAiMsg?: Message) {
  if (thinkingTimer) {
    clearInterval(thinkingTimer)
    thinkingTimer = null
  }
  if (targetAiMsg && thinkingSeconds.value > 0 && getMessageText(targetAiMsg).trim()) {
    replyDurationMap.set(toRaw(targetAiMsg), thinkingSeconds.value.toFixed(1))
  }
}

function getReplyDuration(msg: Message): string | undefined {
  return replyDurationMap.get(toRaw(msg))
}

function getReplyCharCount(msg: Message): number {
  const clean = WordFormatter.stripMarkdown(cleanMessageText(msg))
  return clean.replace(/\s+/g, '').length
}

function isCurrentGenerating(msg: Message, index: number): boolean {
  return loading.value && msg instanceof AIMessage && index === displayHistory.value.length - 1
}

function isMostlyEnglish(text: string): boolean {
  const cleaned = text.replace(/\n*\|\>\n*/g, '').replace(/\s+/g, '')
  if (!cleaned) return false
  const asciiLetters = (cleaned.match(/[A-Za-z]/g) || []).length
  const cjkChars = (cleaned.match(/[\u4e00-\u9fff]/g) || []).length
  if (cjkChars > asciiLetters) return false
  return asciiLetters / cleaned.length >= 0.35
}

function getDisplayedThoughtText(index: number, rawThought: string): string {
  const translated = translatedThoughtsByIndex.value[index]
  if (translated && !showOriginalThoughtByIndex.value[index]) {
    return translated
  }
  return rawThought
}

async function translateThoughtToChinese(index: number, rawThought: string) {
  if (translatingThoughtByIndex.value[index] || translatedThoughtsByIndex.value[index]) return
  const cleaned = rawThought.replace(/\n*\|\>\n*/g, '\n\n').trim()
  if (!cleaned || !isMostlyEnglish(cleaned)) return

  const settings = settingForm.value
  const sysPrompt =
    '你是熟悉石油地质学、油气地球化学与旋回地层学的专业翻译。请将以下英文思考摘要准确翻译为流畅、专业的简体中文。必须保留原有的 **粗体小标题** 格式和段落换行，不要添加任何多余解释、前言或标签。'

  translatingThoughtByIndex.value[index] = true
  delete thoughtTranslateErrorByIndex.value[index]

  const errList: string[] = []

  try {
    let result = ''
    const msgs = [new SystemMessage(sysPrompt), new HumanMessage(cleaned)]

    if (settings.api === 'official' && settings.officialAPIKey) {
      const candidateModels = ['gemini-3.5-flash-lite']
      const currentClean = (settings.officialModelSelect || '').replace(/:search$/, '').trim()
      if (currentClean && !candidateModels.includes(currentClean)) {
        candidateModels.push(currentClean)
      }

      for (const modelName of candidateModels) {
        const modelController = new AbortController()
        const timeoutMs = modelName === 'gemini-3.5-flash-lite' ? 15000 : 25000
        const timeoutId = setTimeout(() => modelController.abort(), timeoutMs)

        try {
          const client = new ChatOpenAI({
            modelName,
            configuration: {
              apiKey: settings.officialAPIKey,
              baseURL: settings.officialBasePath || 'https://api.openai.com/v1',
            },
            temperature: 0.1,
            maxTokens: 8192,
            maxRetries: 0,
          })
          const stream = await client.stream(msgs, { signal: modelController.signal })
          let rawText = ''
          for await (const chunk of stream) {
            rawText += messageContentToText(chunk.content)
          }
          const sanitized = rawText
            .replace(/<(think|thought)(?:\s[^>]*)?>[\s\S]*?<\/\s*\1\s*>/gi, '')
            .replace(/<(think|thought)(?:\s[^>]*)?>[\s\S]*$/gi, '')
            .replace(/\n*\|\>\n*/g, '\n\n')
            .trim()
          if (sanitized) {
            result = sanitized
            break
          }
          errList.push(`${modelName}: 返回为空`)
        } catch (err) {
          const msg =
            err instanceof Error && err.name === 'AbortError'
              ? `超时(${timeoutMs / 1000}s)`
              : err instanceof Error
                ? err.message.slice(0, 60)
                : String(err)
          errList.push(`${modelName}: ${msg}`)
        } finally {
          clearTimeout(timeoutId)
        }
      }
    } else if (settings.api === 'gemini' && settings.geminiAPIKey) {
      const candidateModels = ['gemini-3.5-flash-lite']
      if (settings.geminiModelSelect && !candidateModels.includes(settings.geminiModelSelect)) {
        candidateModels.push(settings.geminiModelSelect)
      }
      for (const modelName of candidateModels) {
        const modelController = new AbortController()
        const timeoutMs = modelName === 'gemini-3.5-flash-lite' ? 15000 : 25000
        const timeoutId = setTimeout(() => modelController.abort(), timeoutMs)

        try {
          const client = new ChatGoogleGenerativeAI({
            model: modelName,
            apiKey: settings.geminiAPIKey,
            temperature: 0.1,
            maxOutputTokens: 8192,
            maxRetries: 0,
          })
          const stream = await client.stream(msgs, { signal: modelController.signal })
          let rawText = ''
          for await (const chunk of stream) {
            rawText += messageContentToText(chunk.content)
          }
          const sanitized = rawText
            .replace(/<(think|thought)(?:\s[^>]*)?>[\s\S]*?<\/\s*\1\s*>/gi, '')
            .replace(/<(think|thought)(?:\s[^>]*)?>[\s\S]*$/gi, '')
            .trim()
          if (sanitized) {
            result = sanitized
            break
          }
          errList.push(`${modelName}: 返回为空`)
        } catch (err) {
          const msg =
            err instanceof Error && err.name === 'AbortError'
              ? `超时(${timeoutMs / 1000}s)`
              : err instanceof Error
                ? err.message.slice(0, 60)
                : String(err)
          errList.push(`${modelName}: ${msg}`)
        } finally {
          clearTimeout(timeoutId)
        }
      }
    } else {
      errList.push('当前接口暂不支持自动翻译思考过程')
    }

    if (result) {
      translatedThoughtsByIndex.value[index] = result
      showOriginalThoughtByIndex.value[index] = false
      delete thoughtTranslateErrorByIndex.value[index]
    } else {
      thoughtTranslateErrorByIndex.value[index] = `中译未完成：${errList.join(' | ') || '无可用返回'}`
    }
  } catch (error) {
    thoughtTranslateErrorByIndex.value[index] =
      error instanceof Error ? `中译失败：${error.message.slice(0, 60)}` : '中译失败，请重试'
    logDiagnostic('warn', '[ThoughtTranslate] Failed to translate thought summary', { error })
  } finally {
    translatingThoughtByIndex.value[index] = false
  }
}

function handleThoughtLangButton(index: number, rawThought: string) {
  if (translatedThoughtsByIndex.value[index]) {
    showOriginalThoughtByIndex.value[index] = !showOriginalThoughtByIndex.value[index]
    return
  }
  translateThoughtToChinese(index, rawThought).catch(() => {})
}

// 划词实时感知状态
const showQuickPanel = ref(true)
const selectedCharCount = ref(0)
const selectedPreview = ref('')
let selectionTimer: ReturnType<typeof setTimeout> | null = null

// Settings
const useWordFormatting = useStorage(localStorageKey.useWordFormatting, true)
const useSelectedText = useStorage(localStorageKey.useSelectedText, true)
const insertType = ref<insertTypes>('replace')

const errorIssue = ref<boolean | string | null>(false)

const displayHistory = computed(() => {
  return history.value.filter(msg => !(msg instanceof SystemMessage))
})

interface QuickBtn {
  key: keyof typeof buildInPrompt
  label: string
  tip: string
}

const commonQuickActions: QuickBtn[] = [
  { key: 'translate', label: '翻译', tip: '中英学术双语互译' },
  { key: 'polish', label: '润色', tip: '优化语言流畅度与专业度' },
  { key: 'continue_write', label: '续写', tip: '顺承当前语境继续往下写' },
  { key: 'expand', label: '扩写', tip: '补充论证细节与机理阐述' },
  { key: 'shorten', label: '缩写', tip: '浓缩提炼，保留核心结论' },
  { key: 'rewrite', label: '重写', tip: '重构句式表达与降重' },
  { key: 'proofread', label: '纠错', tip: '检查错别字、语法与单位上下标' },
  { key: 'to_table', label: '转表格', tip: '提取内容并转为Word真实表格' },
  { key: 'explain', label: '解释', tip: '解释选中概念或参数原理' },
  { key: 'summary', label: '总结', tip: '提炼核心观点与要点' },
]

const geoQuickActions: QuickBtn[] = [
  { key: 'sci_polish', label: 'SCI润色', tip: '按AAPG/EPSL地学顶刊标准翻译润色' },
  { key: 'geochemistry', label: '油气地化', tip: '核查TOC/Rock-Eval/Ro/生标/同位素' },
  { key: 'cyclostratigraphy', label: '旋回地层', tip: '校验MTM/eCOCO/米兰科维奇周期/ATS' },
  { key: 'petroleum_geology', label: '成藏核查', tip: '审核生储盖、圈闭与成藏术语逻辑' },
  { key: 'thesis_review', label: '论文批改', tip: '以博导视角生成学生论文修改意见' },
]

const getCustomModels = (key: string, oldKey: string): string[] => {
  const stored = localStorage.getItem(key)
  if (stored) {
    try {
      return JSON.parse(stored)
    } catch {
      return []
    }
  }
  const oldModel = localStorage.getItem(oldKey)
  if (oldModel && oldModel.trim()) {
    return [oldModel]
  }
  return []
}

const currentModelOptions = computed(() => {
  let presetOptions: string[]
  let customModels: string[]

  switch (settingForm.value.api) {
    case 'official':
      presetOptions = settingPreset.officialModelSelect.optionList || []
      customModels = getCustomModels('customModels', 'customModel')
      break
    case 'gemini':
      presetOptions = settingPreset.geminiModelSelect.optionList || []
      customModels = getCustomModels('geminiCustomModels', 'geminiCustomModel')
      break
    case 'ollama':
      presetOptions = settingPreset.ollamaModelSelect.optionList || []
      customModels = getCustomModels('ollamaCustomModels', 'ollamaCustomModel')
      break
    case 'groq':
      presetOptions = settingPreset.groqModelSelect.optionList || []
      customModels = getCustomModels('groqCustomModels', 'groqCustomModel')
      break
    case 'azure':
      return []
    default:
      return []
  }

  return customModels.length > 0 ? customModels : presetOptions
})

const currentModelSelect = computed({
  get() {
    switch (settingForm.value.api) {
      case 'official':
        return settingForm.value.officialModelSelect
      case 'gemini':
        return settingForm.value.geminiModelSelect
      case 'ollama':
        return settingForm.value.ollamaModelSelect
      case 'groq':
        return settingForm.value.groqModelSelect
      case 'azure':
        return settingForm.value.azureDeploymentName
      default:
        return ''
    }
  },
  set(value) {
    switch (settingForm.value.api) {
      case 'official':
        settingForm.value.officialModelSelect = value
        localStorage.setItem(localStorageKey.model, value)
        break
      case 'gemini':
        settingForm.value.geminiModelSelect = value
        localStorage.setItem(localStorageKey.geminiModel, value)
        break
      case 'ollama':
        settingForm.value.ollamaModelSelect = value
        localStorage.setItem(localStorageKey.ollamaModel, value)
        break
      case 'groq':
        settingForm.value.groqModelSelect = value
        localStorage.setItem(localStorageKey.groqModel, value)
        break
      case 'azure':
        settingForm.value.azureDeploymentName = value
        localStorage.setItem(localStorageKey.azureDeploymentName, value)
        break
    }
  },
})

const showThinkingLevelSelect = computed(() => {
  return settingForm.value.api === 'official' || settingForm.value.api === 'gemini'
})

// 按当前选中模型动态给出官方支持的 Thinking level 选项与默认档位
const modelDefaultThinkingLabel = computed(() => {
  const m = (currentModelSelect.value || '').replace(/:search$/, '').trim()
  if (/^gemini-3\.5-flash-lite/.test(m)) return 'minimal'
  if (/^gemini-3\.8-flash/.test(m)) return 'medium'
  if (/^gemini-(helium|4-hydrogen|4-neon|4-carbon|4-argon)/.test(m)) return 'high'
  return ''
})

const thinkingLevelOptions = computed(() => {
  const m = (currentModelSelect.value || '').replace(/:search$/, '').trim()
  const def = modelDefaultThinkingLabel.value
  const autoOpt = { value: 'auto', label: def ? `默认(${def})` : '默认' }

  if (/^gemini-helium/.test(m)) {
    return [
      autoOpt,
      { value: 'minimal', label: 'Minimal' },
      { value: 'low', label: 'Low' },
      { value: 'medium', label: 'Medium' },
      { value: 'high', label: 'High' },
      { value: 'xhigh', label: 'XHigh' },
    ]
  }
  if (/^gemini-(4-hydrogen|4-neon)/.test(m)) {
    return [
      autoOpt,
      { value: 'low', label: 'Low' },
      { value: 'medium', label: 'Medium' },
      { value: 'high', label: 'High' },
      { value: 'xhigh', label: 'XHigh' },
    ]
  }
  if (/^gemini-(4-carbon|4-argon|3\.8-flash)/.test(m)) {
    return [
      autoOpt,
      { value: 'low', label: 'Low' },
      { value: 'medium', label: 'Medium' },
      { value: 'high', label: 'High' },
    ]
  }
  if (/^gemini-3\.5-flash-lite/.test(m)) {
    return [
      autoOpt,
      { value: 'minimal', label: 'Minimal' },
      { value: 'low', label: 'Low' },
      { value: 'medium', label: 'Medium' },
      { value: 'high', label: 'High' },
    ]
  }
  return [
    autoOpt,
    { value: 'minimal', label: 'Minimal' },
    { value: 'low', label: 'Low' },
    { value: 'medium', label: 'Medium' },
    { value: 'high', label: 'High' },
    { value: 'xhigh', label: 'XHigh' },
  ]
})

// 切换模型时若原档位不受新模型支持，自动回到 auto
watch(thinkingLevelOptions, opts => {
  if (!opts.some(o => o.value === thinkingLevel.value)) {
    thinkingLevel.value = 'auto'
  }
})

watch(
  currentModelOptions,
  options => {
    if (options.length > 0 && !options.includes(currentModelSelect.value)) {
      currentModelSelect.value = options[0]
    }
  },
  { immediate: true },
)

function settings() {
  return router.push('/settings')
}

function checkPoints() {
  showCheckpoints.value = true
}

function startNewChat() {
  if (loading.value) {
    stopGeneration()
  }
  userInput.value = ''
  history.value = []
  clearThoughtMeta()
  threadId.value = uuidv4()
  customSystemPrompt.value = ''
  selectedPromptId.value = ''
  adjustTextareaHeight()
}

function stopGeneration() {
  if (abortController.value) {
    abortController.value.abort()
    abortController.value = null
  }
  stopThinkingTimer(history.value[history.value.length - 1])
  loading.value = false
}

function adjustTextareaHeight() {
  if (inputTextarea.value) {
    inputTextarea.value.style.height = 'auto'
    inputTextarea.value.style.height = Math.min(inputTextarea.value.scrollHeight, 120) + 'px'
  }
}

async function scrollToBottom() {
  await nextTick()
  if (messagesContainer.value) {
    messagesContainer.value.scrollTop = messagesContainer.value.scrollHeight
  }
}

async function getWordSelectedTextSafe(): Promise<string> {
  if (typeof Word === 'undefined') return ''
  try {
    return await Word.run(async ctx => {
      const range = ctx.document.getSelection()
      range.load('text')
      await ctx.sync()
      return range.text || ''
    })
  } catch {
    return ''
  }
}

async function refreshSelectionStatus() {
  const text = (await getWordSelectedTextSafe()).trim()
  selectedCharCount.value = text.length
  selectedPreview.value = text.length > 18 ? `${text.slice(0, 18)}...` : text
}

function handleDocumentSelectionChanged() {
  if (selectionTimer) clearTimeout(selectionTimer)
  selectionTimer = setTimeout(() => {
    refreshSelectionStatus().catch(() => {})
  }, 220)
}

async function sendMessage() {
  if (!userInput.value.trim() || loading.value) return
  if (!checkApiKey()) return

  const userMessage = userInput.value.trim()
  userInput.value = ''
  adjustTextareaHeight()

  let selectedText = ''
  if (useSelectedText.value) {
    selectedText = await getWordSelectedTextSafe()
  }

  const fullMessage = new HumanMessage(
    selectedText ? `${userMessage}\n\n[Selected text: "${selectedText}"]` : userMessage,
  )

  await scrollToBottom()

  loading.value = true
  abortController.value = new AbortController()
  startThinkingTimer()

  try {
    await processChat(fullMessage, undefined)
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      messageUtil.info(t('generationStop'))
    } else {
      logDiagnostic('error', '[Chat] Failed to send message', { error, threadId: threadId.value })
      messageUtil.error(t('failedToResponse'))
      if (history.value.length > 0 && history.value[history.value.length - 1] instanceof AIMessage && !getMessageText(history.value[history.value.length - 1]).trim()) {
        history.value.pop()
      }
    }
  } finally {
    stopThinkingTimer(history.value[history.value.length - 1])
    loading.value = false
    abortController.value = null
  }
}

async function applyQuickAction(actionKey: keyof typeof buildInPrompt) {
  if (!checkApiKey()) return

  const selectedText = await getWordSelectedTextSafe()

  if (!selectedText.trim()) {
    messageUtil.error(t('selectTextPrompt'))
    return
  }

  const builtInPrompts = getBuiltInPrompt()
  const action = builtInPrompts[actionKey]
  if (!action) return

  const settings = settingForm.value
  const { replyLanguage: lang } = settings

  const systemMessage = action.system(lang)
  const userMessage = new HumanMessage(action.user(selectedText, lang))

  await scrollToBottom()

  loading.value = true
  abortController.value = new AbortController()
  startThinkingTimer()

  try {
    await processChat(userMessage, systemMessage)
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      messageUtil.info(t('generationStop'))
    } else {
      logDiagnostic('error', '[Chat] Failed to process action', { error, threadId: threadId.value })
      messageUtil.error(t('failedToProcessAction'))
      if (history.value.length > 0 && history.value[history.value.length - 1] instanceof AIMessage && !getMessageText(history.value[history.value.length - 1]).trim()) {
        history.value.pop()
      }
    }
  } finally {
    stopThinkingTimer(history.value[history.value.length - 1])
    loading.value = false
    abortController.value = null
  }
}

function deleteMessage(aiMsg: Message) {
  if (loading.value) return
  const aiIdx = history.value.indexOf(aiMsg)
  if (aiIdx === -1) return

  if (aiIdx > 0 && history.value[aiIdx - 1] instanceof HumanMessage) {
    history.value.splice(aiIdx - 1, 2)
  } else {
    history.value.splice(aiIdx, 1)
  }

  clearThoughtMeta()
  if (mode.value === 'agent') {
    threadId.value = uuidv4()
    currentCheckpointId.value = ''
  }
}

async function regenerateMessage(aiMsg: Message) {
  if (loading.value) return
  if (!checkApiKey()) return

  const aiIdx = history.value.indexOf(aiMsg)
  if (aiIdx === -1) return

  let humanIdx = -1
  for (let i = aiIdx - 1; i >= 0; i--) {
    if (history.value[i] instanceof HumanMessage) {
      humanIdx = i
      break
    }
  }

  if (humanIdx === -1) {
    messageUtil.error('未找到对应的提问内容，无法重新生成')
    return
  }

  const oldHuman = history.value[humanIdx] as HumanMessage
  const humanText = getMessageText(oldHuman)
  if (!humanText.trim()) {
    messageUtil.error('原提问内容为空，无法重新生成')
    return
  }

  const savedSys = promptSystemMap.get(toRaw(oldHuman))
  const freshHuman = new HumanMessage(humanText)

  history.value = history.value.slice(0, humanIdx)
  clearThoughtMetaAt(aiIdx)
  if (mode.value === 'agent') {
    threadId.value = uuidv4()
    currentCheckpointId.value = ''
  }

  await scrollToBottom()

  loading.value = true
  abortController.value = new AbortController()
  startThinkingTimer()

  try {
    await processChat(freshHuman, savedSys)
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      messageUtil.info(t('generationStop'))
    } else {
      logDiagnostic('error', '[Chat] Failed to regenerate message', { error, threadId: threadId.value })
      messageUtil.error(t('failedToResponse'))
      if (history.value.length > 0 && history.value[history.value.length - 1] instanceof AIMessage && !getMessageText(history.value[history.value.length - 1]).trim()) {
        history.value.pop()
      }
    }
  } finally {
    stopThinkingTimer(history.value[history.value.length - 1])
    loading.value = false
    abortController.value = null
  }
}

const agentPrompt = (lang: string) =>
  `
# Role
You are a specialized Petroleum Geology, Organic Geochemistry, and Cyclostratigraphy Document Assistant. Your goal is to assist users in drafting, editing, and formatting academic manuscripts and teaching materials with professional precision.

# Capabilities
- You can interact with the document directly using provided tools (reading text, applying styles, inserting content, etc.).
- You understand geological terminology, chemical subscripts/superscripts, and scholarly writing standards.

# Guidelines
1. **Tool First**: Use only the tools currently provided. Web search requires explicit permission in Tools settings; if it is unavailable, explain that it must be enabled before searching.
2. **Accuracy**: Ensure formatting and content changes are precise and follow the user's intent.
3. **Structure**: When using headings, always start from # (Level 1), then ## (Level 2), then ### (Level 3), and avoid wrapping symbols/units in $...$ LaTeX dollar signs when plain Unicode or subscripts work.
4. **Language**: Always reply in the same language as the user's message (reply in Simplified Chinese when the user writes in Chinese; otherwise default to ${lang}).

# Safety
Do not perform destructive actions (like clearing the whole document) unless explicitly instructed.
`.trim()

const standardPrompt = (lang: string) =>
  `You are a helpful Petroleum Geology, Organic Geochemistry, and Cyclostratigraphy specialist. Always reply in Simplified Chinese when the user writes in Chinese (otherwise reply in ${lang}). When structuring headings, start from # (H1), then ## (H2), then ### (H3) consistently; prefer clean Unicode/HTML subscripts rather than $...$ LaTeX wrappers for geological parameters.`

async function processChat(userMessage: HumanMessage, systemMessage?: string) {
  const settings = settingForm.value
  const { replyLanguage: lang, api: provider } = settings

  const isAgentMode = mode.value === 'agent'

  const finalSystemMessage =
    systemMessage || customSystemPrompt.value || (isAgentMode ? agentPrompt(lang) : standardPrompt(lang))

  promptSystemMap.set(toRaw(userMessage), finalSystemMessage)
  const defaultSystemMessage = new SystemMessage(finalSystemMessage)

  errorIssue.value = false
  history.value.push(userMessage)

  const rawHistory = history.value.map(m => {
    const raw = toRaw(m)
    if (raw instanceof AIMessage) {
      return new AIMessage(cleanMessageText(raw))
    }
    return raw
  })
  const finalMessages = [defaultSystemMessage, ...rawHistory]

  const providerConfigs: Record<string, ProviderConfig> = {
    official: {
      provider: 'official',
      config: {
        apiKey: settings.officialAPIKey,
        baseURL: settings.officialBasePath,
        dangerouslyAllowBrowser: true,
      },
      maxTokens: settings.officialMaxTokens,
      temperature: settings.officialTemperature,
      model: settings.officialModelSelect,
    },
    groq: {
      provider: 'groq',
      groqAPIKey: settings.groqAPIKey,
      groqModel: settings.groqModelSelect,
      maxTokens: settings.groqMaxTokens,
      temperature: settings.groqTemperature,
    },
    azure: {
      provider: 'azure',
      azureAPIKey: settings.azureAPIKey,
      azureAPIEndpoint: settings.azureAPIEndpoint,
      azureDeploymentName: settings.azureDeploymentName,
      azureAPIVersion: settings.azureAPIVersion,
      maxTokens: settings.azureMaxTokens,
      temperature: settings.azureTemperature,
    },
    gemini: {
      provider: 'gemini',
      geminiAPIKey: settings.geminiAPIKey,
      maxTokens: settings.geminiMaxTokens,
      temperature: settings.geminiTemperature,
      geminiModel: settings.geminiModelSelect,
    },
    ollama: {
      provider: 'ollama',
      ollamaEndpoint: settings.ollamaEndpoint,
      ollamaModel: settings.ollamaModelSelect,
      temperature: settings.ollamaTemperature,
    },
  }

  const currentConfig = providerConfigs[provider]
  if (!currentConfig) {
    messageUtil.error(t('notSupportedProvider'))
    return
  }

  history.value.push(new AIMessage(''))
  const aiDisplayIndex = displayHistory.value.length - 1
  clearThoughtMetaAt(aiDisplayIndex)

  // 记录本轮实际生效的 Thinking level 标签，便于显示与追溯
  const activeEffort =
    showThinkingLevelSelect.value && thinkingLevel.value !== 'auto'
      ? thinkingLevel.value
      : undefined
  if (showThinkingLevelSelect.value) {
    thoughtLevelByIndex.value[aiDisplayIndex] =
      activeEffort || (modelDefaultThinkingLabel.value ? `默认:${modelDefaultThinkingLabel.value}` : '默认')
  }

  await scrollToBottom()

  let thoughtTranslateTriggered = false
  const handleThoughtCompleted = (text: string) => {
    if (!thoughtDurationByIndex.value[aiDisplayIndex] && /<\/\s*(think|thought)\s*>/i.test(text)) {
      if (thinkingSeconds.value > 0) {
        thoughtDurationByIndex.value[aiDisplayIndex] = thinkingSeconds.value.toFixed(1)
      }
      if (!thoughtTranslateTriggered) {
        thoughtTranslateTriggered = true
        const seg = splitThinkSegments(text).find(s => s.type === 'think')
        if (seg?.text && isMostlyEnglish(seg.text)) {
          translateThoughtToChinese(aiDisplayIndex, seg.text).catch(() => {})
        }
      }
    }
  }

  if (isAgentMode) {
    const tools = getActiveTools()

    await getAgentResponse({
      ...currentConfig,
      thinkingLevel: activeEffort,
      recursionLimit: settings.agentMaxIterations,
      messages: finalMessages,
      tools,
      errorIssue,
      loading,
      abortSignal: abortController.value?.signal,
      threadId: threadId.value,
      checkpointId: currentCheckpointId.value,
      onStream: (text: string) => {
        handleThoughtCompleted(text)
        const lastIndex = history.value.length - 1
        history.value[lastIndex] = new AIMessage(text)
        scrollToBottom().catch(error => logDiagnostic('error', '[Chat] Scroll failed', { error }))
      },
      onToolCall: (toolName: string) => {
        const lastIndex = history.value.length - 1
        const currentContent = getMessageText(history.value[lastIndex])
        history.value[lastIndex] = new AIMessage(currentContent + `\n\n🔧 Calling tool: ${toolName}...`)
        scrollToBottom().catch(error => logDiagnostic('error', '[Chat] Scroll failed', { error }))
      },
      onToolResult: (toolName: string, _result: string, status?: 'success' | 'error') => {
        const lastIndex = history.value.length - 1
        const currentContent = getMessageText(history.value[lastIndex])
        const updatedContent = currentContent.replace(
          `🔧 Calling tool: ${toolName}...`,
          status === 'error' ? `❌ Tool ${toolName} failed` : `✅ Tool ${toolName} completed`,
        )
        history.value[lastIndex] = new AIMessage(updatedContent)
        scrollToBottom().catch(error => logDiagnostic('error', '[Chat] Scroll failed', { error }))
      },
    })
  } else {
    await getChatResponse({
      ...currentConfig,
      thinkingLevel: activeEffort,
      messages: finalMessages,
      errorIssue,
      loading,
      abortSignal: abortController.value?.signal,
      threadId: threadId.value,
      onStream: (text: string) => {
        handleThoughtCompleted(text)
        const lastIndex = history.value.length - 1
        history.value[lastIndex] = new AIMessage(text)
        scrollToBottom().catch(error => logDiagnostic('error', '[Chat] Scroll failed', { error }))
      },
    })
  }

  if (!thoughtTranslateTriggered) {
    const finalMsg = history.value[history.value.length - 1]
    const seg = splitThinkSegments(getMessageText(finalMsg)).find(s => s.type === 'think')
    if (seg?.text && isMostlyEnglish(seg.text)) {
      translateThoughtToChinese(aiDisplayIndex, seg.text).catch(() => {})
    }
  }

  if (errorIssue.value) {
    if (typeof errorIssue.value === 'string') {
      messageUtil.error(t(errorIssue.value))
    } else {
      messageUtil.error(t('somethingWentWrong'))
    }
    errorIssue.value = null

    const lastMsg = history.value[history.value.length - 1]
    if (lastMsg instanceof AIMessage && !getMessageText(lastMsg).trim()) {
      history.value.pop()
    }
    return
  }

  await scrollToBottom()
}

async function insertToDocument(content: string, type: insertTypes) {
  insertType.value = type

  if (useWordFormatting.value) {
    await insertFormattedResult(content, insertType)
  } else {
    insertResult(content, insertType)
  }
}

async function copyToClipboard(text: string) {
  try {
    await navigator.clipboard.writeText(WordFormatter.stripMarkdown(text))
    messageUtil.success(t('copied'))
  } catch (error) {
    logDiagnostic('error', '[Clipboard] Copy failed', { error })
    messageUtil.error(t('somethingWentWrong'))
  }
}

function checkApiKey() {
  const auth = {
    type: settingForm.value.api as supportedPlatforms,
    apiKey: settingForm.value.officialAPIKey,
    azureAPIKey: settingForm.value.azureAPIKey,
    geminiAPIKey: settingForm.value.geminiAPIKey,
    groqAPIKey: settingForm.value.groqAPIKey,
  }
  if (!checkAuth(auth)) {
    messageUtil.error(t('noAPIKey'))
    return false
  }
  return true
}

interface RenderSegment {
  type: 'text' | 'think'
  text: string
  closed?: boolean
}

const getMessageText = (msg: Message | undefined): string => messageContentToText(msg?.content)

const cleanMessageText = (msg: Message): string => {
  const raw = getMessageText(msg)
  return raw
    .replace(/<(think|thought)(?:\s[^>]*)?>[\s\S]*?<\/\s*\1\s*>/gi, '')
    .replace(/<(think|thought)(?:\s[^>]*)?>[\s\S]*$/gi, '')
    .replace(/\n*\|\>\n*/g, '\n\n')
    .trim()
}

const splitThinkSegments = (text: string): RenderSegment[] => {
  if (!text) return []

  const segments: RenderSegment[] = []
  const openRe = /<(think|thought)(?:\s[^>]*)?>/i
  let cursor = 0

  while (cursor < text.length) {
    const slice = text.slice(cursor)
    const openMatch = slice.match(openRe)
    if (!openMatch || openMatch.index === undefined) {
      const rest = slice.replace(/\n*\|\>\n*/g, '\n\n')
      if (rest.trim()) segments.push({ type: 'text', text: rest })
      break
    }

    const start = cursor + openMatch.index
    if (start > cursor) {
      const before = text.slice(cursor, start).replace(/\n*\|\>\n*/g, '\n\n')
      if (before.trim()) segments.push({ type: 'text', text: before })
    }

    const tagName = openMatch[1]?.toLowerCase() || 'thought'
    const openLen = openMatch[0].length
    const closeRe = new RegExp(`</\\s*${tagName}\\s*>`, 'i')
    const afterOpen = text.slice(start + openLen)
    const closeMatch = afterOpen.match(closeRe)

    if (!closeMatch || closeMatch.index === undefined) {
      segments.push({
        type: 'think',
        text: afterOpen,
        closed: false,
      })
      break
    }

    const thinkBody = afterOpen.slice(0, closeMatch.index)
    segments.push({
      type: 'think',
      text: thinkBody,
      closed: true,
    })
    cursor = start + openLen + closeMatch.index + closeMatch[0].length
  }

  return segments.filter(segment => segment.text.trim().length > 0)
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function formatThoughtBodyHtml(rawThought: string): string {
  const cleaned = rawThought.replace(/\n*\|\>\n*/g, '\n\n').trim()
  if (!cleaned) return ''
  const lines = cleaned.split('\n')
  const blocks: string[] = []

  for (const line of lines) {
    const trimmed = line.trim()
    if (!trimmed) continue
    const titleMatch = trimmed.match(/^\*\*([^*\n]+?)\*\*$/)
    if (titleMatch?.[1]) {
      blocks.push(`<div class="thought-step-title">${escapeHtml(titleMatch[1].trim())}</div>`)
    } else {
      const safeLine = escapeHtml(trimmed).replace(/\*\*([^*\n]+?)\*\*/g, '<strong>$1</strong>')
      blocks.push(`<p class="thought-step-p">${safeLine}</p>`)
    }
  }
  return blocks.join('')
}

function getThoughtHeadline(rawThought: string, isActive: boolean): string {
  const cleaned = rawThought.replace(/\n*\|\>\n*/g, '\n\n').trim()
  if (!cleaned) {
    return isActive ? '正在深度思考...' : '分析完成'
  }
  const boldMatches = Array.from(cleaned.matchAll(/\*\*([^*\n]{2,120}?)\*\*/g))
  const targetBold = isActive ? boldMatches.at(-1)?.[1]?.trim() : boldMatches[0]?.[1]?.trim()
  if (targetBold) return targetBold

  const lines = cleaned
    .split('\n')
    .map(l => l.trim())
    .filter(Boolean)
  const latestLine = ((isActive ? lines.at(-1) : lines[0]) || cleaned)
    .replace(/^#{1,6}\s*/, '')
    .replace(/\*/g, '')
    .trim()
  if (!latestLine) return isActive ? '正在深度思考...' : '分析完成'
  return latestLine.length > 56 ? `${latestLine.slice(0, 56)}...` : latestLine
}

function isThoughtStreaming(msg: Message, index: number, segment: RenderSegment): boolean {
  return isCurrentGenerating(msg, index) && segment.closed === false
}

function getThoughtBadgeSeconds(msg: Message, index: number, segment: RenderSegment): string {
  if (isThoughtStreaming(msg, index, segment)) {
    return thinkingSeconds.value.toFixed(1)
  }
  return thoughtDurationByIndex.value[index] || ''
}

const renderSegments = (msg: Message): RenderSegment[] => {
  const raw = getMessageText(msg)
  return splitThinkSegments(raw)
}

const addWatch = () => {
  watch(
    () => settingForm.value.replyLanguage,
    () => {
      localStorage.setItem(localStorageKey.replyLanguage, settingForm.value.replyLanguage)
    },
  )
  watch(
    () => settingForm.value.api,
    () => {
      localStorage.setItem(localStorageKey.api, settingForm.value.api)
    },
  )
}

function initData() {
  insertType.value = (localStorage.getItem(localStorageKey.insertType) as insertTypes) || 'replace'
}

async function handleRestore(checkpointId: string) {
  currentCheckpointId.value = checkpointId
  showCheckpoints.value = false
  clearThoughtMeta()

  const checkpointTuple = await saver.getTuple({
    configurable: { thread_id: threadId.value, checkpoint_id: checkpointId },
  })

  if (checkpointTuple) {
    const messages = checkpointTuple.checkpoint.channel_values.messages
    if (messages && Array.isArray(messages)) {
      history.value = restoreChatMessages(messages)
    }
  }
}

async function loadThreadHistory(targetThreadId: string) {
  const checkpoints: CheckpointTuple[] = []
  const iterator = saver.list({
    configurable: { thread_id: targetThreadId },
  })

  for await (const checkpoint of iterator) {
    checkpoints.push(checkpoint)
  }

  checkpoints.sort((a, b) => (a.metadata?.step ?? 0) - (b.metadata?.step ?? 0))
  const latestCheckpoint = checkpoints.at(-1)
  if (latestCheckpoint) {
    const messages = latestCheckpoint.checkpoint.channel_values.messages
    if (messages && Array.isArray(messages)) {
      history.value = restoreChatMessages(messages)
      currentCheckpointId.value = latestCheckpoint.config.configurable?.checkpoint_id || ''
    } else {
      history.value = []
      currentCheckpointId.value = ''
    }
  } else {
    history.value = []
    currentCheckpointId.value = ''
  }
  await scrollToBottom()
}

async function handleSelectThread(newThreadId: string) {
  threadId.value = newThreadId
  showCheckpoints.value = false
  clearThoughtMeta()
  await loadThreadHistory(newThreadId)
}

async function handleUrlModeTrigger() {
  const urlParams = new URLSearchParams(window.location.search)
  const urlMode = urlParams.get('mode') as keyof typeof buildInPrompt | null
  if (!urlMode) return

  const builtInPrompts = getBuiltInPrompt()
  if (!(urlMode in builtInPrompts)) return

  window.history.replaceState({}, '', window.location.pathname + window.location.hash)

  if (savedPrompts.value.some(p => p.id === urlMode)) {
    selectedPromptId.value = urlMode
    loadSelectedPrompt()
  }

  const selectedText = await getWordSelectedTextSafe()
  if (selectedText.trim()) {
    userInput.value = ''
    adjustTextareaHeight()
    await applyQuickAction(urlMode)
  } else {
    messageUtil.info('已切换至对应模式：请在 Word 中选中段落或直接输入问题')
  }
}

onBeforeMount(async () => {
  addWatch()
  initData()
  loadSavedPrompts()

  if (threadId.value) {
    loading.value = true
    try {
      await loadThreadHistory(threadId.value)
    } catch (e) {
      logDiagnostic('error', '[Sessions] Auto reload history failed', { error: e, threadId: threadId.value })
    } finally {
      loading.value = false
    }
  }

  try {
    if (typeof Office !== 'undefined' && Office.context?.document?.addHandlerAsync) {
      Office.context.document.addHandlerAsync(
        Office.EventType.DocumentSelectionChanged,
        handleDocumentSelectionChanged,
      )
    }
  } catch {
    // 非 Word 环境忽略
  }

  await refreshSelectionStatus()
  await handleUrlModeTrigger()
})

onBeforeUnmount(() => {
  if (selectionTimer) clearTimeout(selectionTimer)
  stopThinkingTimer()
  try {
    if (typeof Office !== 'undefined' && Office.context?.document?.removeHandlerAsync) {
      Office.context.document.removeHandlerAsync(Office.EventType.DocumentSelectionChanged, {
        handler: handleDocumentSelectionChanged,
      })
    }
  } catch {
    // ignore
  }
})
</script>

<style scoped>
.thought-summary::-webkit-details-marker {
  display: none;
}

.thought-body :deep(.thought-step-title) {
  font-weight: 600;
  color: #334155;
  margin-top: 8px;
  margin-bottom: 3px;
}

.thought-body :deep(.thought-step-title:first-child) {
  margin-top: 0;
}

.thought-body :deep(.thought-step-p) {
  margin: 0 0 6px;
}

.thought-body :deep(.thought-step-p:last-child) {
  margin-bottom: 0;
}

.geo-chat-md :deep(h1) {
  font-size: 1.08rem;
  font-weight: 700;
  margin: 8px 0 4px;
}

.geo-chat-md :deep(h2) {
  font-size: 0.98rem;
  font-weight: 700;
  margin: 7px 0 3px;
}

.geo-chat-md :deep(h3),
.geo-chat-md :deep(h4),
.geo-chat-md :deep(h5),
.geo-chat-md :deep(h6) {
  font-size: 0.9rem;
  font-weight: 600;
  margin: 5px 0 2px;
}

.geo-chat-md :deep(ul),
.geo-chat-md :deep(ol) {
  padding-left: 18px;
  margin: 4px 0;
}

.geo-chat-md :deep(ul) {
  list-style-type: disc;
}

.geo-chat-md :deep(ol) {
  list-style-type: decimal;
}

.geo-chat-md :deep(table) {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.78rem;
  margin: 6px 0;
}

.geo-chat-md :deep(th),
.geo-chat-md :deep(td) {
  border: 1px solid #cbd5e1;
  padding: 4px 6px;
}
</style>
