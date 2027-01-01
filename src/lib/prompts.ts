export const REFLECTION_PROMPTS = [
  'What felt most aligned with the person I want to become?',
  'What gave me energy today?',
  'What is one small thing I would like to carry forward?',
  'What did I notice about my needs today?',
  'What made today feel meaningful?',
  'What can I make a little easier tomorrow?',
  'What am I grateful I made room for?',
]

export const promptForDate = (dateKey: string) => {
  const epoch = new Date(2027, 0, 1)
  const [year, month, day] = dateKey.split('-').map(Number)
  const date = new Date(year, month - 1, day)
  const dayNumber = Math.floor(
    (Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) -
      Date.UTC(epoch.getFullYear(), epoch.getMonth(), epoch.getDate())) /
      86_400_000,
  )
  const index = ((dayNumber % REFLECTION_PROMPTS.length) + REFLECTION_PROMPTS.length) %
    REFLECTION_PROMPTS.length
  return { id: index, text: REFLECTION_PROMPTS[index] }
}
