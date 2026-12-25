import { days, int } from '../core/format.js'
import { lostText, STAGE_TEXT, stageCounts, stageValue } from '../core/stages.js'
import type { CauseId, Diagnosis, Vacancy } from '../core/types.js'

/**
 * Всё, что модель знает о вакансии. Числа уже посчитаны и отформатированы,
 * модели остаётся объяснить их, а не считать.
 */
export function buildFacts(v: Vacancy, d: Diagnosis, similarCount: number) {
  // «Не указан» и «нет» не одно и то же: удалёнка может быть, просто о ней не написали.
  const noFormat = (id: CauseId) => id === 'remote' && !v.remoteInText
  const NO_FORMAT = 'формат работы в тексте не указан'
  const usualOf = (x: { id: CauseId; usual: string }) => (x.id === 'remote' ? `удалёнка или гибрид ${x.usual}` : x.usual)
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
    проверенные_факторы: d.factors.map((f) => ({
      фактор: f.label,
      у_вас: noFormat(f.id) ? NO_FORMAT : f.yours,
      обычно: usualOf(f),
      оценка: f.ok
        ? 'в норме'
        : d.causes.some((c) => c.id === f.id)
          ? 'заметно хуже обычного'
          : 'хуже обычного, но к слабому этапу не относится',
    })),
    почему_вы_отказывали_откликнувшимся: v.rejections.map((r) => ({ причина: r.reason, людей: int(r.count) })),
    ушли_сами_после_приглашения: int(v.withdrawn),
    вывод: {
      статус: {
        problem: 'есть проблема',
        ok: d.overdue ? 'слабого этапа нет, но висит дольше обычного' : 'в норме',
        early: 'рано судить',
      }[d.status],
      где_теряются: d.bottleneck ? STAGE_TEXT[d.bottleneck.stage].symptom : null,
      сколько: d.bottleneck ? lostText(d.bottleneck) : null,
      причины: d.causes.map((c) => ({
        коротко: noFormat(c.id) ? NO_FORMAT : c.short,
        факт: c.label,
        у_вас: noFormat(c.id) ? NO_FORMAT : c.yours,
        обычно: usualOf(c),
      })),
      уверенность: d.bottleneck ? { high: 'высокая', medium: 'средняя', low: 'низкая' }[d.confidence] : null,
    },
    отзывы: v.reviews,
  }
}

export type Facts = ReturnType<typeof buildFacts>
