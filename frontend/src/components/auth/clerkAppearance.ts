export const clerkAuthAppearance = {
  variables: {
    colorPrimary: '#181715',
    colorText: '#181715',
    colorTextSecondary: '#57534E',
    colorBackground: '#FFFFFF',
    colorInputBackground: '#FFFFFF',
    colorInputText: '#181715',
    borderRadius: '0.5rem',
    fontFamily: '"InterVariable", "Plus Jakarta Sans", Inter, system-ui, sans-serif',
  },
  elements: {
    rootBox: 'w-full',
    cardBox: 'w-full shadow-none border-0 bg-transparent',
    card: 'w-full shadow-none border-0 bg-transparent p-0 gap-4',
    header: 'hidden',
    headerTitle: 'hidden',
    headerSubtitle: 'hidden',
    socialButtonsBlockButton:
      'border border-[#D4D0C7] bg-white text-[#181715] hover:bg-[#FAF9F6] shadow-xs font-medium',
    formButtonPrimary:
      'bg-[#181715] hover:bg-[#292524] active:bg-[#11100E] text-white shadow-xs font-medium',
    formFieldInput:
      'border-[#D4D0C7] focus:border-[#181715] focus:ring-[#181715]',
    footerActionLink: 'text-[#181715] font-medium hover:text-[#292524]',
    footer: 'bg-transparent border-0 pt-2',
  },
}
