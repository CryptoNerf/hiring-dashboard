import { days, int } from '../core/format.js'
import { lostText, STAGE_TEXT, stageCounts, stageValue } from '../core/stages.js'
import type { Diagnosis, Vacancy } from '../core/types.js'

/**
 * Всё, что модель знает о вакансии. Числа уже посчитаны и отформатированы,
 * модели остаётся объяснить их, а не считать.
 */
export function buildFacts(v: Vacancy, d: Diagnosis, similarCount: number) {
  return {
    вакансия: {
      название: v.title,
      город: v.city,
      вилка: `${int(v.salaryFrom)}–${int(v.salaryTo)} тыс. ₽`,
      открыта: days(v.daysOpen),
      закрыта: v.closed,
      похожие_закрывают_за: days(d.usualDaysToClose),
      сравнили_с_похожими: int(similarCount),
      текст: v.text,
    },
    воронка: d.stages.map((s) => ({
      этап: STAGE_TEXT[s.stage].name,
      люди: stageCounts(s.stage, v),
      у_вас: s.stage === 'accept' && v.offers === 0 ? 'нет данных' : stageValue(s.stage, s.rate),
      обычно: stageValue(s.stage, s.usual),
      оценка: { ok: 'в норме', broken: 'заметно хуже обычного', few: 'мало данных' }[s.status],
    })),
    ушли_сами_после_приглашения: int(v.withdrawn),
    вывод: {
      статус: {
        problem: 'есть проблема',
        ok: d.overdue ? 'слабого этапа нет, но висит дольше обычного' : 'в норме',
        early: 'рано судить',
      }[d.status],
      где_теряются: d.bottleneck ? STAGE_TEXT[d.bottleneck.stage].symptom : null,
      сколько: d.bottleneck ? lostText(d.bottleneck) : null,
      причины: d.causes.map((c) => ({ коротко: c.short, факт: c.label, у_вас: c.yours, обычно: c.usual })),
      уверенность: d.bottleneck ? { high: 'высокая', medium: 'средняя', low: 'низкая' }[d.confidence] : null,
    },
    отзывы: v.reviews,
  }
}

export type Facts = ReturnType<typeof buildFacts>
