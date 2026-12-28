export const clerkAuthAppearance = {
  variables: {
    colorPrimary: '#08482D',
    colorText: '#131612',
    colorTextSecondary: '#555A53',
    colorBackground: '#FFFFFF',
    colorInputBackground: '#FFFFFF',
    colorInputText: '#131612',
    borderRadius: '0.625rem',
    fontFamily: '"InterVariable", Inter, system-ui, sans-serif',
  },
  elements: {
    rootBox: 'w-full',
    cardBox: 'w-full shadow-none border-0 bg-transparent',
    card: 'w-full shadow-none border-0 bg-transparent p-0 gap-3.5',
    header: 'hidden',
    headerTitle: 'hidden',
    headerSubtitle: 'hidden',
    socialButtonsBlockButton:
      'min-h-[44px] rounded-[10px] border border-[#DEE5D3] bg-white text-[#131612] hover:bg-[#F5F8EF] shadow-none font-medium text-[14px]',
    dividerLine: 'bg-[#DEE5D3]',
    dividerText: 'text-[#555A53] text-[13px]',
    formFieldLabel: 'text-[#131612] text-[13px] font-medium',
    formFieldInput:
      'min-h-[42px] rounded-[10px] border-[#DEE5D3] bg-white text-[#131612] text-[14px] focus:border-[#08482D] focus:ring-[#08482D]',
    formFieldAction: 'text-[#08482D] hover:text-[#04301D] text-[13px] font-medium',
    formButtonPrimary:
      'min-h-[44px] rounded-full bg-[#08482D] hover:bg-[#04301D] active:bg-[#04301D] text-white shadow-none font-semibold text-[15px]',
    footerActionText: 'text-[#555A53] text-[13px]',
    footerActionLink: 'text-[#08482D] font-semibold hover:text-[#04301D] text-[13px]',
    footer: 'bg-transparent border-0 pt-1',
  },
}
