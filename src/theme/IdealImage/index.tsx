import React, {type ImgHTMLAttributes} from 'react'

type IdealImageVariant = {
  path: string
  width: number
}

type ProcessedIdealImage = {
  preSrc?: string
  src: {
    src: string
    width?: number
    height?: number
    images?: IdealImageVariant[]
  }
}

type IdealImageInput = string | {default: string} | ProcessedIdealImage

type Props = Omit<ImgHTMLAttributes<HTMLImageElement>, 'src' | 'srcSet'> & {
  img: IdealImageInput
}

export default function IdealImage({img, style, alt = '', ...props}: Props): React.ReactNode {
  const mergedStyle = {height: 'auto', ...style}

  if (typeof img === 'string' || 'default' in img) {
    const src = typeof img === 'string' ? img : img.default
    return <img src={src} alt={alt} loading="lazy" decoding="async" style={mergedStyle} {...props} />
  }

  const images = img.src.images ?? []
  const srcSet = images.length > 0
    ? images.map((image) => `${image.path} ${image.width}w`).join(', ')
    : undefined

  return (
    <img
      src={img.src.src}
      srcSet={srcSet}
      width={img.src.width}
      height={img.src.height}
      alt={alt}
      loading="lazy"
      decoding="async"
      style={mergedStyle}
      {...props}
    />
  )
}
