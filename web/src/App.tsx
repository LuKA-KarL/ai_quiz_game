import { useCallback, useEffect, useReducer, useRef } from 'react'
import { CATEGORIES } from './types'
import { createQuestionProvider } from './providers/QuestionProvider'
import { currentQuestion, gameReducer, initialState, isAnswered } from './state/gameReducer'
import { MainScreen } from './components/MainScreen'
import { QuizScreen } from './components/QuizScreen'
import { CategoryBreakScreen } from './components/CategoryBreakScreen'
import { ResultScreen } from './components/ResultScreen'

const questionProvider = createQuestionProvider()

export default function App() {
  const [state, dispatch] = useReducer(gameReducer, initialState)

  // 진행 중인 카테고리 생성 요청 추적 (중복 호출 방지)
  const fetchingRef = useRef<Set<number>>(new Set())
  // 세션 내 기출 문제 텍스트 — 이후 생성 요청의 exclude로 전달해 중복 방지
  const askedRef = useRef<string[]>([])

  const fetchCategory = useCallback(async (index: number, isFirst: boolean) => {
    if (fetchingRef.current.has(index)) return
    fetchingRef.current.add(index)
    try {
      const questions = await questionProvider.getQuestions(
        CATEGORIES[index],
        askedRef.current,
      )
      askedRef.current.push(...questions.map((q) => q.question))
      if (isFirst) {
        dispatch({ type: 'FIRST_CATEGORY_READY', questions })
      } else {
        dispatch({ type: 'CATEGORY_READY', index, questions })
      }
      // 다음 카테고리 백그라운드 프리페치
      if (index + 1 < CATEGORIES.length) {
        void fetchCategory(index + 1, false)
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : '문제를 불러오지 못했습니다.'
      if (isFirst) {
        dispatch({ type: 'LOAD_ERROR', message })
      } else {
        dispatch({ type: 'CATEGORY_ERROR', index })
      }
    } finally {
      fetchingRef.current.delete(index)
    }
  }, [])

  const startGame = () => {
    fetchingRef.current.clear()
    askedRef.current = []
    dispatch({ type: 'LOAD_START' })
    void fetchCategory(0, true)
  }

  // 플레이어가 아직 생성되지 않은 카테고리에 도달하면(프리페치 실패/지연) 재요청
  useEffect(() => {
    if (
      state.phase === 'category-loading' &&
      !state.categoryError &&
      !state.questionsByCategory[state.categoryIndex] &&
      !fetchingRef.current.has(state.categoryIndex)
    ) {
      void fetchCategory(state.categoryIndex, false)
    }
  }, [state.phase, state.categoryError, state.categoryIndex, state.questionsByCategory, fetchCategory])

  const question = currentQuestion(state)
  const lastAnswer = isAnswered(state) ? state.answers[state.answers.length - 1] : undefined

  return (
    <div className="app">
      {(state.phase === 'main' || state.phase === 'loading') && (
        <MainScreen
          loading={state.phase === 'loading'}
          error={state.error}
          onStart={startGame}
        />
      )}

      {state.phase === 'playing' && question && (
        <QuizScreen
          question={question}
          categoryIndex={state.categoryIndex}
          questionIndex={state.questionIndex}
          answeredCount={state.answers.length}
          selectedIndex={state.selectedIndex}
          timedOut={state.timedOut}
          score={state.score}
          combo={state.combo}
          lastPoints={lastAnswer?.points ?? null}
          onAnswer={(index, timeLeft) => dispatch({ type: 'ANSWER', index, timeLeft })}
          onTimeout={() => dispatch({ type: 'TIMEOUT' })}
          onNext={() => dispatch({ type: 'NEXT' })}
        />
      )}

      {state.phase === 'category-break' && (
        <CategoryBreakScreen
          categoryIndex={state.categoryIndex}
          answers={state.answers}
          score={state.score}
          onContinue={() => dispatch({ type: 'CONTINUE' })}
        />
      )}

      {state.phase === 'category-loading' && (
        <div className="screen loading-screen">
          <h2 className="title-small">{CATEGORIES[state.categoryIndex]} 문제 준비 중...</h2>
          {state.categoryError ? (
            <>
              <p className="error">문제 생성에 실패했습니다.</p>
              <button
                className="primary-button"
                onClick={() => {
                  dispatch({ type: 'CATEGORY_RETRY' })
                  void fetchCategory(state.categoryIndex, false)
                }}
              >
                다시 시도
              </button>
            </>
          ) : (
            <div className="spinner" aria-label="로딩 중" />
          )}
        </div>
      )}

      {state.phase === 'result' && (
        <ResultScreen
          answers={state.answers}
          score={state.score}
          onRestart={() => dispatch({ type: 'RESTART' })}
        />
      )}
    </div>
  )
}
