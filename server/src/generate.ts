import Anthropic from '@anthropic-ai/sdk'

export const CATEGORIES = ['한국사', '과학', '지리', '일반상식'] as const
export type Category = (typeof CATEGORIES)[number]

export interface GeneratedQuestion {
  id: number
  category: Category
  question: string
  choices: string[]
  answer_index: number
  explanation: string
  difficulty: '쉬움' | '보통' | '어려움'
}

const MODEL = 'claude-opus-4-8'
const QUESTIONS_PER_CALL = 10
const MAX_ATTEMPTS = 2

const client = new Anthropic()

// 캐싱을 위해 시스템 프롬프트는 고정 (동적 내용은 user 메시지로)
const SYSTEM_PROMPT = `당신은 한국어 상식 퀴즈 출제 전문가다. 요청된 카테고리의 4지선다 객관식 문제 10개를 생성한다.

출제 규칙:
- 모든 문제·보기·해설은 한국어로 작성한다.
- 정답이 명확히 하나이고 논쟁의 여지가 없는, 검증된 사실 기반 문제만 출제한다.
- 오답 보기 3개는 그럴듯하지만 명백히 틀린 것으로 구성한다.
- 바뀔 수 있는 정보(최근 시사, 순위·기록, 현직 인물, 최신 통계)는 출제하지 않는다.
- explanation(해설)은 1~2문장으로 쓰고 정답의 근거를 반드시 포함한다.
- 난이도 구성: 쉬움 4개, 보통 4개, 어려움 2개.
- choices는 정확히 4개, answer_index는 0~3 중 정답 위치. 정답 위치는 고르게 분산한다.
- 10문제는 서로 다른 소주제를 다뤄야 하며, 사용자가 제공하는 '기출 문제 목록'과 같거나 유사한 문제는 출제하지 않는다.`

const QUIZ_SCHEMA = {
  type: 'object',
  properties: {
    questions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          question: { type: 'string' },
          choices: { type: 'array', items: { type: 'string' } },
          answer_index: { type: 'integer', enum: [0, 1, 2, 3] },
          explanation: { type: 'string' },
          category: { type: 'string', enum: [...CATEGORIES] },
          difficulty: { type: 'string', enum: ['쉬움', '보통', '어려움'] },
        },
        required: ['question', 'choices', 'answer_index', 'explanation', 'category', 'difficulty'],
        additionalProperties: false,
      },
    },
  },
  required: ['questions'],
  additionalProperties: false,
} as const

function buildUserPrompt(category: Category, exclude: string[]): string {
  const excludeList = exclude.length > 0 ? exclude.map((q) => `- ${q}`).join('\n') : '(없음)'
  return `카테고리: ${category}

기출 문제 목록 (같거나 유사한 문제 재출제 금지):
${excludeList}

위 카테고리로 ${QUESTIONS_PER_CALL}문제를 생성하라.`
}

let nextId = 1

function validateQuestions(raw: unknown, category: Category): GeneratedQuestion[] {
  if (!Array.isArray(raw)) throw new Error('questions가 배열이 아님')
  if (raw.length !== QUESTIONS_PER_CALL)
    throw new Error(`문제 수가 ${QUESTIONS_PER_CALL}개가 아님 (${raw.length}개)`)

  return raw.map((item, i) => {
    const q = item as Record<string, unknown>
    if (
      typeof q.question !== 'string' ||
      !Array.isArray(q.choices) ||
      q.choices.length !== 4 ||
      q.choices.some((c) => typeof c !== 'string') ||
      typeof q.answer_index !== 'number' ||
      q.answer_index < 0 ||
      q.answer_index > 3 ||
      typeof q.explanation !== 'string'
    ) {
      throw new Error(`${i + 1}번째 문제가 스키마에 맞지 않음`)
    }
    return {
      id: nextId++,
      category,
      question: q.question,
      choices: q.choices as string[],
      answer_index: q.answer_index,
      explanation: q.explanation,
      difficulty: (q.difficulty as GeneratedQuestion['difficulty']) ?? '보통',
    }
  })
}

export async function generateQuestions(
  category: Category,
  exclude: string[],
): Promise<GeneratedQuestion[]> {
  let lastError: unknown

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      const stream = client.messages.stream({
        model: MODEL,
        max_tokens: 16000,
        thinking: { type: 'adaptive' },
        system: [
          { type: 'text', text: SYSTEM_PROMPT, cache_control: { type: 'ephemeral' } },
        ],
        output_config: {
          format: { type: 'json_schema', schema: QUIZ_SCHEMA },
        },
        messages: [{ role: 'user', content: buildUserPrompt(category, exclude) }],
      })
      const message = await stream.finalMessage()

      const u = message.usage
      console.log(
        JSON.stringify({
          event: 'usage',
          category,
          attempt,
          input_tokens: u.input_tokens,
          output_tokens: u.output_tokens,
          cache_creation_input_tokens: u.cache_creation_input_tokens,
          cache_read_input_tokens: u.cache_read_input_tokens,
        }),
      )

      const textBlock = message.content.find((b) => b.type === 'text')
      if (!textBlock || textBlock.type !== 'text') throw new Error('응답에 텍스트 블록이 없음')

      const parsed = JSON.parse(textBlock.text) as { questions?: unknown }
      return validateQuestions(parsed.questions, category)
    } catch (error) {
      lastError = error
      console.warn(`[generate] ${category} 생성 시도 ${attempt}/${MAX_ATTEMPTS} 실패:`, error)
    }
  }

  throw lastError
}
