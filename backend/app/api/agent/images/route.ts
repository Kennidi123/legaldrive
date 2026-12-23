import { NextRequest, NextResponse } from 'next/server'
import sharp from 'sharp'
import { checkAgentKey } from '@/lib/agentAuth'
import { getPool } from '@/lib/apiHelpers'

export const dynamic = 'force-dynamic'

const MAX_BYTES = 12 * 1024 * 1024

// Formatos usados pelo site. O corte e a compressão são feitos aqui porque o gerador
// de imagens pode devolver um tamanho diferente do pedido.
const FORMATS = {
  cover: { width: 1200, height: 675 },
  medium: { width: 800, height: 450 },
  square: { width: 400, height: 400 },
} as const

/**
 * Recebe UMA imagem ({ dataBase64, name? }) e grava as três versões em WebP.
 * Responde { cover, medium, square } com os ids a usar em POST /api/agent/posts.
 */
export async function POST(req: NextRequest) {
  const denied = checkAgentKey(req)
  if (denied) return NextResponse.json({ error: denied.error }, { status: denied.status })

  const body = await req.json().catch(() => null)
  const base64 = String(body?.dataBase64 || '').replace(/^data:[^,]*,/, '')
  if (!base64) return NextResponse.json({ error: 'Envie a imagem em dataBase64' }, { status: 400 })

  const input = Buffer.from(base64, 'base64')
  if (input.length > MAX_BYTES) return NextResponse.json({ error: 'Imagem muito grande (máx 12MB)' }, { status: 400 })

  let files: { key: keyof typeof FORMATS; data: Buffer }[]
  try {
    const meta = await sharp(input).metadata()
    if (!['png', 'jpeg', 'webp'].includes(meta.format || '')) {
      return NextResponse.json({ error: 'Use PNG, JPEG ou WebP' }, { status: 400 })
    }
    if ((meta.width || 0) < 1000 || (meta.height || 0) < 560) {
      return NextResponse.json({ error: 'Imagem pequena demais (mínimo 1000x560)' }, { status: 400 })
    }
    files = await Promise.all(
      (Object.keys(FORMATS) as (keyof typeof FORMATS)[]).map(async (key) => ({
        key,
        data: await sharp(input).rotate().resize({ ...FORMATS[key], fit: 'cover' }).webp({ quality: 80 }).toBuffer(),
      })),
    )
  } catch {
    return NextResponse.json({ error: 'Arquivo de imagem inválido' }, { status: 400 })
  }

  try {
    const pool = await getPool()
    if (!pool) return NextResponse.json({ error: 'Indisponível' }, { status: 503 })

    // Mesma tabela de /api/upload-image, que também a cria sob demanda.
    await pool.query(`CREATE TABLE IF NOT EXISTS uploaded_images (
      id SERIAL PRIMARY KEY,
      filename TEXT,
      mimetype TEXT NOT NULL,
      data BYTEA NOT NULL,
      created_at TIMESTAMPTZ DEFAULT NOW()
    )`)

    const name = String(body?.name || 'agente').replace(/[^a-z0-9-]+/gi, '-').slice(0, 80)
    const ids: Record<string, number> = {}
    for (const file of files) {
      const res = await pool.query(
        'INSERT INTO uploaded_images (filename, mimetype, data) VALUES ($1, $2, $3) RETURNING id',
        [`${name}-${file.key}.webp`, 'image/webp', file.data],
      )
      ids[file.key] = res.rows[0].id
    }
    return NextResponse.json(ids, { status: 201 })
  } catch (err) {
    console.error('[agent] falha ao gravar imagem', err)
    return NextResponse.json({ error: 'Erro ao gravar a imagem' }, { status: 500 })
  }
}
