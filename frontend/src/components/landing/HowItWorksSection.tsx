const STEPS = [
  {
    number: 1,
    title: 'Choose a role',
    description: 'Set your target and the skills you have now.',
  },
  {
    number: 2,
    title: 'Upload your PDF',
    description: 'We read what your resume actually shows.',
  },
  {
    number: 3,
    title: 'See your gaps',
    description: 'Compare your skills with the role.',
  },
  {
    number: 4,
    title: 'Prove each skill',
    description: 'Pass a 3-question check to verify it.',
  },
  {
    number: 5,
    title: 'Practise the interview',
    description: 'Get feedback on each answer.',
  },
] as const

export function HowItWorksSection() {
  return (
    <section
      id="how"
      aria-labelledby="how-heading"
      className="scroll-mt-4 bg-white py-[88px] px-6"
    >
      <div className="mx-auto max-w-[1120px]">
        <h2
          id="how-heading"
          className="m-0 mb-10 text-center text-[32px] sm:text-[40px] font-bold leading-[1.15] tracking-[-0.025em] text-[#131612]"
        >
          From one PDF to a plan you can act on
        </h2>

        <ol className="m-0 list-none p-0 flex flex-wrap gap-4">
          {STEPS.map((step) => (
            <li
              key={step.number}
              className="flex-1 basis-[190px] rounded-[16px] bg-[#F5F8EF] p-6"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#08482D] text-[15px] font-bold text-white">
                {step.number}
              </div>
              <h3 className="mt-5 mb-2 text-[18px] font-bold text-[#131612]">{step.title}</h3>
              <p className="m-0 text-[14px] leading-[1.55] text-[#555A53]">{step.description}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
