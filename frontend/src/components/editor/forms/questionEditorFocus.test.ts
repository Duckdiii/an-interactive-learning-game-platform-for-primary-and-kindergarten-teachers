import { afterEach, describe, expect, it } from 'vitest'
import { focusQuestionField, questionTabForField } from './questionEditorFocus'

afterEach(() => { document.body.innerHTML = '' })

describe('questionEditorFocus', () => {
  it('chọn tab theo trường lỗi', () => {
    expect(questionTabForField('points')).toBe('settings')
    expect(questionTabForField('audioUrl')).toBe('settings')
    expect(questionTabForField('questionText')).toBe('content')
    expect(questionTabForField(undefined)).toBe('content')
  })

  it('mở details cha rồi đưa focus vào ô của tab thiết lập', () => {
    document.body.innerHTML = '<div id="question-tabpanel-settings"><details><input id="question-settings-points" /></details></div>'

    expect(focusQuestionField('points')).toBe(true)
    expect(document.activeElement?.id).toBe('question-settings-points')
    expect(document.querySelector('details')?.open).toBe(true)
  })

  it('focus đáp án Quiz theo chỉ số và trả false khi không có ô', () => {
    document.body.innerHTML = '<div id="question-tabpanel-content"><input id="quiz-option-2" /></div>'

    expect(focusQuestionField('options[2].text')).toBe(true)
    expect(document.activeElement?.id).toBe('quiz-option-2')
    expect(focusQuestionField('options[9].text')).toBe(false)
    expect(focusQuestionField(undefined)).toBe(false)
  })

  it('focus đúng vị trí của ảnh khi các lỗi có cùng lời nhắn', () => {
    document.body.innerHTML = `
      <div id="question-tabpanel-content">
        <input id="cloze-image-option-url-1" />
        <input id="cloze-image-option-url-2" />
      </div>`

    expect(focusQuestionField('options[2].imageUrl', 'Câu 1: Cần nhập URL ảnh lựa chọn.')).toBe(true)
    expect(document.activeElement?.id).toBe('cloze-image-option-url-2')
  })

  it('focus được nhóm đáp án khi lỗi áp dụng cho cả nhóm', () => {
    document.body.innerHTML = `
      <div id="question-tabpanel-content">
        <fieldset id="options" aria-describedby="options-error"></fieldset>
        <p id="options-error">Các đáp án bị trùng.</p>
      </div>`

    expect(focusQuestionField('options', 'Câu 1: Các đáp án bị trùng.')).toBe(true)
    expect(document.activeElement?.id).toBe('options')
  })
})
