# CLAUDE.md — Legal Drive

Guia do projeto para qualquer sessão da IA. Leia isto antes de mexer no código.

## O que é

**Legal Drive** (`legaldrivemultas.com.br`) é um portal de notícias jurídicas sobre
**Direito de Trânsito** no Brasil (multas, CNH, radar, bafômetro, legislação). Tem um
site público + um CMS para a equipe publicar notícias.

Idioma de todo o produto e dos commits/respostas: **português (Brasil)**.

## Arquitetura — DOIS apps no mesmo repositório

⚠️ Ponto mais importante de entender. Este repo contém **dois aplicativos Next.js
separados**, cada um com seu `package.json` e seu deploy no Coolify:

### 1. Frontend (raiz `/`) — o site público + CMS customizado
- Next.js 15.3.9 (App Router), React 19, Tailwind. **NÃO tem Payload nas deps.**
- Deploy no Coolify com **Base Directory = `/`**.
- Porta 3000. Domínio: `legaldrivemultas.com.br`.
- Lê dados do backend via **REST API** (`NEXT_PUBLIC_PAYLOAD_URL`).

### 2. Backend (`/backend`) — Payload CMS + banco
- Next.js 15.3.9 + **Payload CMS v3** (adapter postgres), porta 3001.
- Deploy no Coolify com **Base Directory = `/backend`**.
- Domínio: `api.legaldrivemultas.com.br`.
- Expõe `/api/*` (REST/GraphQL do Payload) e `/admin` (painel nativo do Payload, **pouco usado**).
- É a **única fonte de verdade dos dados** (PostgreSQL).

> ⚠️ Existem na RAIZ um `payload.config.ts`, uma pasta `collections/` e `prisma/`
> que são **LEGADO/não usados** (Payload nem está nas deps da raiz). A config real do
> Payload é `backend/payload.config.ts` + `backend/collections/`. Edite sempre as do
> `backend/`. As da raiz estão desatualizadas (ex.: nem têm `featureLevel`).

## O CMS é CUSTOMIZADO (não é o /admin do Payload)

A equipe publica pelo **painel customizado** em `app/(cms)/admin/`, que é um conjunto de
páginas React no FRONTEND que falam com a API REST do backend. Detalhes:

- Login: `app/(cms)/admin-login/` → `loginAction` em `actions.ts` faz POST em
  `/api/users/login` e grava o JWT no cookie httpOnly `cms_token`.
- `app/(cms)/admin/layout.tsx` valida a sessão (`/api/users/me`) a cada acesso.
- Dashboard: `app/(cms)/admin/page.tsx` — histórico de notícias em **cards**.
- Criar: `app/(cms)/admin/posts/new/page.tsx`.
- Editar/Excluir: `app/(cms)/admin/posts/[id]/page.tsx`.
- Upload de imagem: `ImageUpload.tsx` → POST `/api/upload-image` no backend → retorna **URL**
  (o CMS trabalha com **URLs de imagem**, não com relações de upload do Payload).
- Editor de texto: **`app/(cms)/admin/RichTextEditor.tsx`** — editor visual (WYSIWYG,
  contentEditable + `document.execCommand`) com barra de negrito/itálico/sublinhado/
  tachado/subtítulo/listas/citação/link, mais **tamanho da fonte**, **espaçamento entre
  linhas** e **cor do texto** (paleta + cor personalizada via `<input type="color">`)
  aplicados à seleção (viram `style` inline no nó de texto, preservados no lexical;
  `htmlToLexical` captura `font-size`/`line-height`/`color` e `lexicalToHTML` os emite num
  `<span style>`). Produz **HTML**, convertido para lexical ao salvar.
- Helpers compartilhados: `app/(cms)/admin/content-utils.ts`
  (`htmlToLexical` HTML→lexical, `htmlHasContent`, `cleanMedia`, `mediaFromPost`, tipo
  `MediaValue`; `textToLexical`/`lexicalToText` são legado). Ao **carregar** um post para
  editar, o lexical vira HTML com `lexicalToHTML` (`lib/lexical.ts`) para semear o editor.
- Seletor de mídia (Nenhuma/Imagem/Vídeo, com galeria de várias imagens): `app/(cms)/admin/MediaField.tsx`.

- Excluir notícia: pelos **cards do dashboard** (`DeletePostButton.tsx` → server action
  `deletePostAction` em `actions.ts`) ou pelo botão Excluir dentro da edição.

Ao mudar o formato de uma notícia, geralmente é preciso mexer em **3 lugares**:
1. `backend/collections/Posts.ts` (schema)
2. `app/(cms)/admin/posts/new` e `.../[id]` (formulário do CMS)
3. `components/ArticleBody.tsx` + `lib/lexical.ts` (renderização no site)

## Login do admin (trocar e-mail/senha)

O login fica no banco (coleção `Users`), não no código. **Nunca** hardcode senha no repo
(é público). Duas formas de trocar:
1. **Painel nativo do Payload**: `https://api.legaldrivemultas.com.br/admin` → entrar com o
   login atual → conta (canto inferior esquerdo) → editar e-mail + "Change Password".
2. **Via env (Coolify)**: definir `ADMIN_UPSERT=true`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` no
   backend → redeploy (o `onInit` atualiza/cria o usuário) → **remover as 3 variáveis** e
   redeployar de novo.

## Modelo de conteúdo — a Notícia (Posts)

O corpo agora é **dinâmico**: uma lista de **seções ilimitadas**, cada uma com **texto
opcional + mídia opcional**, que dá para **adicionar / excluir / reordenar (↑↓)** no CMS.

- Campo `sections` (**jsonb**) — fonte de verdade: `[{ content: lexical, media }, …]`.
- CMS: `app/(cms)/admin/SectionsField.tsx` (lista de seções; cada seção = `RichTextEditor`
  + `MediaField`). Helpers em `content-utils.ts`: `SectionValue` (estado, com `id` estável
  p/ reordenar), `newSection`, `sectionsFromPost` (carrega `sections` OU **migra** o legado),
  `serializeSections` (HTML→lexical + `cleanMedia`, descarta seções vazias).
- Render: `components/ArticleBody.tsx` usa `sections` quando presente; senão cai no legado.
- Ao salvar, o `content` legado é preenchido com a **1ª seção** (compatibilidade/SEO).

**Legado (posts antigos, ainda renderizado quando não há `sections`):** corpo em **até 3
partes** com mídia opcional entre elas:

```
content      (richText) — 1ª parte (Início)
mediaInicial (group)    — mídia após o início
contentMeio  (richText) — 2ª parte (Meio)
mediaMeio    (group)    — mídia após o meio
contentFinal (richText) — 3ª parte (Final)
mediaFinal   (group)    — mídia após o final
```

Cada `media*` é um group: `{ tipo: 'none'|'image'|'video', imageUrl, caption, video }`.
`tipo` é **text** (NÃO radio/select) de propósito — ver seção de schema abaixo.
Se `tipo='none'`, renderiza só o texto. Imagens entre textos saem em **16:9** e, no
desktop, **pequenas e centralizadas** (`md:max-w-sm mx-auto`); no mobile, largura total.

Outros campos: `title`, `slug`, `excerpt`, `coverImageUrl` (capa — **obrigatória no CMS**),
`coverImageMediumUrl` (imagem **média 16:9** opcional p/ cards das listas — `getPostMediumCover`
cai p/ a capa se vazia), `coverImageSquareUrl` (imagem **quadrada 1:1** opcional p/ miniaturas —
`getPostSquareCover` em `lib/lexical.ts` usa ela e cai p/ a capa se vazia),
`coverImage` (upload, legado), `youtubeId` (vídeo de capa legado), `externalLink`
(fonte única — **legado**), `sources` (jsonb — **várias fontes**, ver abaixo),
`category`, `author`, `tags`, `readingTime`, `status` (draft/published),
`featureLevel` (`normal`/`destaque`/`principal`), `publishedAt` (agendamento), `seo`,
`views` (contador de visualizações — ver seção abaixo).

**Leitura pública (`access.read` em `Posts.ts`):** sem login, a API só devolve notícias
`published` com `publishedAt` no passado. Rascunhos e agendados exigem o JWT do CMS.

**Data de publicação:** editar uma notícia que já foi ao ar **não** muda `publishedAt`. Para
trazê-la ao topo, marque "Mudar para agora" na tela de edição.

## API do agente de notícias (Hermes)

Rotas para o agente automático, protegidas por `Authorization: Bearer <AGENT_API_KEY>`
(`backend/lib/agentAuth.ts`). Sem a variável, ou com menos de 32 caracteres, respondem 503.
A chave **não** dá acesso ao CMS: só lê a lista, envia imagens e cria **rascunhos**.

- `GET /api/agent/posts` — categorias + notícias existentes (para não repetir pauta).
- `POST /api/agent/images` — `{ dataBase64, name? }` (mín. 1000×560) → corta e grava em WebP nos
  3 formatos e devolve os ids `{ cover, medium, square }`.
- `POST /api/agent/posts` — cria a notícia **sempre como rascunho** (ignora `status`,
  `publishedAt` e `featureLevel`). Texto em Markdown simples, convertido por
  `backend/lib/markdownToLexical.ts`. Recusa notícia sem fonte, texto curto, categoria
  inexistente ou slug repetido, e para com 20 rascunhos pendentes. Formato no topo da rota.

- `GET /api/agent/preview/<id>?t=<código>` — rascunho para a página **`/previa/<id>?t=…`** do site:
  a notícia como vai ficar, sem login, fora do Google e só leitura. O link (`previewUrl`) vai no
  WhatsApp da revisão. O código é um HMAC do id (`backend/lib/previewToken.ts`).

- `POST /api/agent/posts/<id>/publish` — publica **um** rascunho, na hora (máx. 10 por dia). Exige
  **outra chave**, `AGENT_PUBLISH_KEY`, que os agentes de IA não recebem: só o programa que lê a
  resposta **PUBLICAR** da equipe no WhatsApp usa (sem número, vale a última prévia enviada). A
  mensagem pode escolher categoria e destaque (`PUBLICAR radar destaque` → `{ category, featureLevel }`).
  Não edita texto, não agenda e não apaga.

**Nunca** dê ao agente um login do CMS: qualquer usuário do Payload pode publicar e apagar tudo.

## Fontes / links externos (múltiplos)

A notícia pode ter **várias fontes** (links externos). Guardadas no campo `sources`
(**jsonb**) como lista `[{ url, label? }]`. O campo antigo `externalLink` (string única)
continua existindo só por **compatibilidade** — ao salvar uma notícia no CMS ele é migrado
para `sources` e zerado. `lib/sources.ts` (`normalizeSources`) une os dois e remove
duplicatas; `app/(cms)/admin/SourceLinksField.tsx` é o editor (adicionar/remover linhas);
`components/ArticleLayout.tsx` renderiza a lista no rodapé do artigo. A coluna `sources jsonb`
é criada no boot pelo `ENSURE_POSTS_COLUMNS` (mesma armadilha de schema das outras colunas).

Coleções: `Posts`, `Categories`, `Authors`, `Tags`, `Media`, `Videos`, `Users`.

## Contador de visualizações (views)

Cada notícia tem um campo `views` (integer) que conta quantas pessoas abriram a notícia.
É **só para o painel admin** (não aparece no site público). Não usa Google Analytics.

Como funciona:
- `components/ViewTracker.tsx` (client) roda na página da notícia e faz `POST` em
  `${NEXT_PUBLIC_PAYLOAD_URL}/api/posts/<id>/view`. Usa `sessionStorage` (`viewed:<id>`)
  para contar **no máximo 1 por sessão/post** (F5 não infla). Renderiza `null`.
- `backend/app/api/posts/[id]/view/route.ts` (endpoint público) faz um `UPDATE posts SET
  views = COALESCE(views, 0) + 1 WHERE id = $1 RETURNING views` — **atômico** (sem corrida)
  e **não altera `updated_at`**. É público porque é uma operação NÃO destrutiva (não viola
  a regra de segurança de DDL/destrutivo). Tem CORS travado em `NEXT_PUBLIC_FRONTEND_URL`.
- No `Posts.ts` o campo `views` é `number`, readOnly, na sidebar do /admin nativo.
- O dashboard (`app/(cms)/admin/page.tsx`) mostra `👁 N` por card e o total na estatística
  "Visualizações".

## Comentários (sem login + curtidas + moderação)

As notícias têm comentários **públicos** (não exigem login) com **curtida (coração)**.
O admin pode **excluir** qualquer comentário.

- Tabela própria `comments` (NÃO é collection do Payload) — criada no boot via
  `ENSURE_COMMENTS_TABLE` no `onInit` (`CREATE TABLE IF NOT EXISTS`, idempotente; FK
  `post_id` com `ON DELETE CASCADE`). Colunas: `id`, `post_id`, `author_name`, `content`,
  `likes`, `created_at`. Manipulada por SQL direto no pool (igual ao contador de views).
- Rotas no backend (`backend/app/api/comments/`):
  - `GET /api/comments?postId=N` — lista os comentários de uma notícia (público).
  - `GET /api/comments?all=1` — lista recentes de todas (com título do post e **e-mail** do autor;
    usado no painel). **Só admin** (JWT do Payload) — sem login → 401.
  - `POST /api/comments` — cria comentário `{ postId, authorName, content }` (**público**,
    sem login). `content`/`authorName` são limitados em tamanho e tratados como texto puro.
  - `POST /api/comments/[id]/like` — incrementa `likes` (**público**, NÃO destrutivo, atômico).
  - `DELETE /api/comments/[id]` — **só admin**: valida o JWT via `payload.auth({ headers })`
    (o painel envia `Authorization: JWT <token>`); sem usuário → 401.
- Frontend: `components/Comments.tsx` (client) renderiza formulário + lista + botão de curtir.
  Curtidas usam `localStorage` (`ld:liked-comments`) para evitar repetição por navegador.
  É renderizado dentro de `ArticleLayout` (recebe `postId`) no fim do artigo.
- Painel: `app/(cms)/admin/comments/` (lista + `DeleteCommentButton` → `deleteCommentAction`).
  Link "💬 Comentários" no header do CMS e no dashboard. Mostra o e-mail do autor (join com `site_users`).

## Cadastro de usuários do SITE (leitores) — separado do admin

Leitores se cadastram (Nome, Email, WhatsApp, Senha) para **comentar**. É **independente**
da coleção `Users` do Payload (que são os admins do CMS).

- Tabela própria `site_users` (NÃO é collection do Payload) — criada no boot via
  `ENSURE_SITE_USERS_TABLE` (idempotente; índice único em `lower(email)`). Senha guardada
  como **hash scrypt** (`backend/lib/siteAuth.ts`); sessão via **token HMAC** assinado com
  `PAYLOAD_SECRET` (sem dependências externas, só `crypto`).
- Rotas (`backend/app/api/site-users/`): `register`, `login`, `me` (Bearer), `password`
  (redefinir, Bearer), `GET /` (lista — **só admin**, via `payload.auth`), `DELETE /[id]`
  (**só admin**). Helper comum em `backend/lib/apiHelpers.ts` (`corsHeaders`, `getPool`,
  `getPayloadInstance`).
- Comentar agora **exige login**: `POST /api/comments` valida o token (Bearer), usa o nome
  do cadastro como autor e grava `comments.user_id` (coluna adicionada no boot).
- Frontend: `lib/site-auth.ts` (cliente — token/usuário em `localStorage`: `ld:site-token`,
  `ld:site-user`), `components/SiteAuthProvider.tsx` (contexto `useSiteAuth`, monta os modais),
  `AuthModal.tsx` (entrar/cadastrar em pop-up), `ChangePasswordModal.tsx`. Botão **Cadastrar**
  / menu do usuário (só **Redefinir senha** + **Sair**) fica ao lado do "Painel CNH" no `Header`.
- Admin: `app/(cms)/admin/users/` lista nome/email/whatsapp (NUNCA a senha) + `DeleteUserButton`.

## SEO técnico — sitemaps, robots e 404 (NÃO quebrar)

- `/sitemap_index.xml` (`app/sitemap_index.xml/route.ts`) — **índice cadastrado no Search
  Console**; lista `/sitemap.xml` e `/news-sitemap.xml`.
- `/sitemap.xml` (`app/sitemap.ts`) — home, categorias, notícias, vídeos e páginas fixas.
- `/news-sitemap.xml` (`app/news-sitemap.xml/route.ts`) — Google Notícias: só notícias dos
  **últimos 2 dias** (regra do Google). Vazio quando não há notícia recente é normal.
- Helpers em `lib/sitemap-xml.ts` (`postAbsoluteUrl`, `xmlEscape`). `app/robots.ts` declara os 3.
- `/servicos/<slug>` — páginas de serviço. Textos, rodapé, cards e sitemap saem todos de
  `lib/services.ts` (informativo, **sem promessa de resultado**: Provimento 205/2021 da OAB).
- Dados estruturados em `lib/seo.ts`; sempre imprima com `serializeJsonLd`. `FAQPage` sai sozinho das
  perguntas em H3 sob "Perguntas frequentes" (`lib/faq.ts`).
- **Endereço inexistente tem que dar 404 de verdade** (não soft 404):
  - `/[categoria]` só renderiza categoria cadastrada no CMS; senão `notFound()`. **Nunca**
    volte a montar página com conteúdo de exemplo para slug desconhecido (era isso que fazia
    `/sitemap_index.xml` virar a matéria "Tudo sobre Sitemap_index.Xml...").
  - Lookups de categoria/notícia usam `{ strict: true }`: API fora → erro 5xx (o Google tenta
    de novo), nunca 404 falso. Notícia acessada na categoria errada → redirect 308 p/ a canônica.
  - **Não crie `loading.tsx` em `app/(frontend)/` nem em `[categoria]`**: o Suspense faz o
    streaming começar com status 200 antes do `notFound()`, e toda página inexistente volta a
    responder 200.

## Banco de dados e schema (ARMADILHA IMPORTANTE)

O backend usa postgres com `push: true`. **Mas `push` só roda em desenvolvimento.** Em
produção (`next start`, `NODE_ENV=production`) o Payload **NÃO** sincroniza o schema.
Então, ao adicionar campos novos numa collection, as colunas **não são criadas** e a
collection inteira passa a dar **erro 500** (`column ... does not exist`) — inclusive em
GETs de listagem.

Soluções usadas neste projeto:
- `backend/payload.config.ts` tem um **`onInit`** que roda um `ALTER TABLE ... ADD COLUMN
  IF NOT EXISTS` (idempotente) no boot para garantir as colunas novas. Ao adicionar
  campos, **adicione as colunas correspondentes nesse SQL** (`ENSURE_POSTS_COLUMNS`).
  Tipos: richText → `jsonb`; text → `varchar`.
- Não há pasta de migrations. (Solução durável futura: adotar `payload migrate` no deploy.)
- Evite campos `radio`/`select` em collections novas: viram **ENUM** no Postgres, que o
  push/ALTER tem dificuldade de criar. Prefira `type: 'text'`.

- **Versões do Payload são fixas e iguais** (`payload` e todos os `@payloadcms/*` em
  `backend/package.json`, sem `^`). Não atualize sem testar em modo produção contra um banco da
  versão anterior: versões novas podem exigir colunas que não são criadas em produção (a 3.91
  pede `users.reset_password_requested_at` e, sem ela, o **login do CMS para**). A partir da 3.92
  é preciso Node 22, e o Dockerfile usa Node 20.

Reset de notícias (sem terminal no Coolify): definir env `RESET_POSTS=true` no backend →
redeploy (o `onInit` faz `TRUNCATE posts`) → **remover a variável** e redeployar de novo.

## Estrutura de pastas (frontend / raiz)

```
app/
  (frontend)/          site público: page.tsx (home), [categoria]/[slug] (notícia),
                       busca, contato, sobre, videos, layout.tsx
  (cms)/               CMS customizado (admin, admin-login) — ver seção acima
  api/health/          healthcheck
  og/route.tsx         imagem Open Graph dinâmica (1200x630)
components/            Header, Footer, ArticleLayout, ArticleBody, ArticleSidebar,
                       ArticleCard(+Horizontal), FeaturedHero, CategoryTabs/Badge,
                       VideoEmbed, ShareButtons, WhatsAppBanner, ViewTracker (conta views),
                       Comments (comentários públicos + curtidas)
lib/
  payload-api.ts       funções de fetch da API (getPostBySlug, getLatestPosts, etc.)
  lexical.ts           lexicalToHTML + helpers de imagem (getPostCoverImage, normalizeMediaUrl)
  seo.ts               metadata, Open Graph, JSON-LD (NewsArticle/Organization/WebSite)
  youtube.ts           extractYouTubeId (vários formatos de URL)
backend/
  payload.config.ts    config do Payload (onInit, cors, db, admin.css)
  collections/         Posts, Categories, Authors, Tags, Media, Videos, Users
  app/(payload)/       rotas do Payload (/admin, /api)
  app/api/             upload-image, image/[id], posts/[id]/view (views),
                       comments (+ [id], [id]/like) — comentários públicos
  youtube.ts           cópia do extractYouTubeId p/ o backend
  styles/admin.css     marca no /admin nativo do Payload
```

## Comandos

Frontend (na raiz):
```
npm run dev      # site em http://localhost:3000
npm run build
npx tsc --noEmit # checagem de tipos (sempre rode antes de commitar)
```
Backend (em `/backend`):
```
npm run dev      # backend/Payload em http://localhost:3001  (/admin e /api)
```

## Deploy (Coolify)

- Dois apps no Coolify, ambos do tipo **Public Repository** (o repo é público).
  - Backend: Base Directory `/backend`, domínio `api.legaldrivemultas.com.br`.
  - Frontend: Base Directory `/`, domínio `legaldrivemultas.com.br`.
- `NEXT_PUBLIC_*` são **inlined no build** → exigem **Redeploy** (rebuild), não só Restart.
  Se variável `NEXT_PUBLIC_*` não pega, use "Disable Build Cache" + Redeploy.
- Mudou backend (schema) → Redeploy do backend. Mudou frontend → Redeploy do frontend.

## Git

- Branch de trabalho: **`main`**. O branch padrão do GitHub é **`master`**.
- ⚠️ Sempre faça push para os DOIS: `git push origin main:main && git push origin main:master`
  (o Coolify pode puxar de qualquer um; mantê-los iguais evita deploy de código velho).
- Mensagens de commit em português, terminando com:
  `Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>`

## Variáveis de ambiente

```
DATABASE_URL                  # postgres (backend)
PAYLOAD_SECRET                # segredo do Payload (backend)
NEXT_PUBLIC_PAYLOAD_URL       # URL do backend, ex: https://api.legaldrivemultas.com.br
NEXT_PUBLIC_FRONTEND_URL      # URL do site (usado no CORS do backend)
NEXT_PUBLIC_SITE_URL          # URL canônica p/ SEO
NEXT_PUBLIC_WHATSAPP_CHANNEL  # link do WhatsApp (usado em botões/CTA)
NEXT_PUBLIC_YOUTUBE_CHANNEL   # link do canal do YouTube
AGENT_API_KEY                 # chave do agente de notícias (backend, mín. 32 caracteres)
AGENT_PUBLISH_KEY             # chave que publica rascunho via WhatsApp (backend, mín. 32; diferente da anterior)
RESET_POSTS                   # (temporária) 'true' apaga todos os posts no boot do backend
ADMIN_UPSERT                  # (temporária) 'true' aplica a troca de login do admin no boot
ADMIN_EMAIL                   # (temporária) novo e-mail do admin (usado com ADMIN_UPSERT)
ADMIN_PASSWORD                # (temporária) nova senha do admin (usado com ADMIN_UPSERT)
```

As três últimas (`ADMIN_*`) e `RESET_POSTS` são **temporárias**: defina no Coolify, faça
redeploy e **REMOVA depois**. Nunca deixe senha fixa em variável nem no código.

## Segurança — NÃO reintroduzir

Existiam endpoints públicos perigosos (ex.: `/api/payload-push` com `SETUP_SECRET`
exposto que permitia DROP TABLE). Foram **removidos**. **Nunca** recrie endpoints que
executem DDL/operações destrutivas sem autenticação forte. O `SETUP_SECRET` no
`.env.example` é resíduo — ignore.

## Design / Marca

- Sistema visual "Kinetic Juris". Tema do **site é claro** (fundo branco), com **cabeçalho
  e rodapé navy** (`#0a192f`, classe `.dark-section` em `globals.css`). Secundária laranja
  (`#e07b00`). Tokens em `app/globals.css` (`--primary`, `--secondary`, `--on-surface`...).
- Logo do cabeçalho/rodapé: `/logo-completa.png`. Fonte de título: Chivo (`font-display`).
- Termo do produto: usar **"Bafômetro"** (não "Lei Seca").

## Dados de contato da empresa

CNPJ 58.389.187/0001-47 · Avenida Ordem e Progresso, 157, sala 1104 — Barra Funda,
São Paulo/SP · CEP 01141-030 · Celular/WhatsApp (11) 99398-2259 · Fixo (11) 5286-5004 ·
contato@legaldrivemultas.com.br. (No site em `components/Footer.tsx` e `app/(frontend)/contato`.)
