import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const iconsDir = join(root, 'public', 'icons')

const iconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="108" fill="#0b0f17"/>
  <rect width="512" height="512" rx="108" fill="none" stroke="#3b82f6" stroke-width="24"/>
  <path fill="#ffffff" d="M148 168h216c13.3 0 24 10.7 24 24v168c0 13.3-10.7 24-24 24H148c-13.3 0-24-10.7-24-24V192c0-13.3 10.7-24 24-24z"/>
  <path fill="#2563eb" d="M176 216h160v24H176zm0 56h112v24H176z"/>
  <circle cx="368" cy="312" r="20" fill="#ffffff"/>
</svg>`

await mkdir(iconsDir, { recursive: true })

const source = Buffer.from(iconSvg)

for (const size of [192, 512]) {
  const png = await sharp(source).resize(size, size).png().toBuffer()
  await writeFile(join(iconsDir, `icon-${size}.png`), png)
}

await writeFile(
  join(iconsDir, 'apple-touch-icon.png'),
  await sharp(source).resize(180, 180).png().toBuffer(),
)

console.log('Generated PWA icons in public/icons/')
