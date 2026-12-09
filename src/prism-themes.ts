import { themes as prismThemes, type PrismTheme } from 'prism-react-renderer'

function withTokenColors(theme: PrismTheme, colors: Record<string, string>): PrismTheme {
  return {
    ...theme,
    styles: theme.styles.map((entry) => {
      const color = entry.style.color && colors[entry.style.color]
      return color ? { ...entry, style: { ...entry.style, color } } : entry
    }),
  }
}

// Adjust the failing colours for both site palettes, including highlighted lines.
export const githubTheme = withTokenColors(prismThemes.github, {
  '#999988': '#686859',
  '#e3116c': '#ca0f60',
  '#36acaa': '#247271',
  '#00a4db': '#006f95',
  '#d73a49': '#c52837',
})

// Prism can combine namespace opacity with another token's foreground colour.
githubTheme.styles.push({ types: ['namespace'], style: { opacity: 1 } })

export const nightOwlTheme = withTokenColors(prismThemes.nightOwl, {
  'rgba(239, 83, 80, 0.56)': '#f16e6b',
  'rgb(99, 119, 119)': '#869b9b',
  'rgb(255, 88, 116)': '#ff5f7a',
})
