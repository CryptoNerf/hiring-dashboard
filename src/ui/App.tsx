import { useEffect, useState } from 'react'
import { vacancies } from './company'
import { Overview } from './Overview'
import { useLiveModel } from './useLiveAi'
import { useVerdicts } from './useVerdicts'
import { VacancyPage } from './VacancyPage'

const currentId = () => decodeURIComponent(location.hash.slice(1))

export function App() {
  const [id, setId] = useState(currentId)
  const verdicts = useVerdicts()
  const liveModel = useLiveModel()

  useEffect(() => {
    const onChange = () => {
      setId(currentId())
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])

  const vacancy = vacancies.find((v) => v.id === id)

  return (
    <main className="mx-auto max-w-[1240px] px-4 pt-6 pb-10 sm:px-6 sm:pt-8 sm:pb-12">
      {vacancy ? (
        <VacancyPage key={vacancy.id} original={vacancy} liveModel={liveModel} {...verdicts} />
      ) : (
        <Overview verdicts={verdicts.verdicts} />
      )}
      <footer className="mt-10 border-t pt-4 text-sm text-muted-foreground">
        <p>Прототип. Компания, вакансии, отзывы и рынок придуманы и сгенерированы кодом.</p>
      </footer>
    </main>
  )
}
