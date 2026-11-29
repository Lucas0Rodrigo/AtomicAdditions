# Mekanism: Atomic Additions

An add-on for [Mekanism](https://www.curseforge.com/minecraft/mc-mods/mekanism) that expands late-game progression with new gases, advanced materials and additional processing systems, including ore multiplication of up to **16x**.

**[Download on CurseForge](https://www.curseforge.com/minecraft/mc-mods/mekanism-atomic-additions)** · **[Website and changelog](https://lucas0rodrigo.github.io/AtomicAdditions/)** · **[Report a bug or suggest an idea](https://lucas0rodrigo.github.io/AtomicAdditions/#/report)**

## What it adds

- **6 new gases** and specialized chemical reactions to produce advanced materials, including **Tantalum** and **Rhenium**.
- New processing recipes that expand Mekanism's ore processing, letting resources that normally yield 5 ores produce **up to 16 ores** through the complete processing chain.
- The **Atomic Material Reprocessor (AMR)**, a large multiblock machine for advanced gas processing, with Supercharged Coils, dedicated Ports and an enormous energy demand.
- **Activated Crystals** and additional processing stages for advanced material production.
- Integration with Mekanism's existing systems, including **JEI support**.

## Supported versions

| Minecraft | Loader | Latest release | Source branch |
|---|---|---|---|
| 1.21.1 | NeoForge | 1.1.1 | [`1.21.1-1.1.1`](https://github.com/Lucas0Rodrigo/AtomicAdditions/tree/1.21.1-1.1.1) |
| 1.20.1 | Forge | 1.1.0 | [`1.20.1-1.1.0`](https://github.com/Lucas0Rodrigo/AtomicAdditions/tree/1.20.1-1.1.0) |

Requires **Mekanism**. The mod is in beta: compatibility with untested mods is not guaranteed. If you find a bug, please report what happened, how to reproduce it and which mods were involved.

## Source code

This repository is organized by branches:

- **`main`** (this branch): the [official website](#website-portal-oficial) and this README.
- **Mod source, one branch per release**, named `<minecraft version>-<mod version>`, for example `1.21.1-1.1.1`. The release branches build the jar with the `Build` GitHub Actions workflow.
- `1.21.1` and `1.20.1` are the older 1.0.x line, and `1.21.1-1.1.0` is the previous 1.21.1 release. They are kept for history.

## License

All Rights Reserved, as declared in the mod metadata and on CurseForge. The source is published for transparency, and reusing it requires the author's permission.

<details>
<summary><strong>Português (BR)</strong></summary>

Um addon do [Mekanism](https://www.curseforge.com/minecraft/mc-mods/mekanism) que amplia a progressão de end-game com novos gases, materiais avançados e sistemas adicionais de processamento, incluindo multiplicação de minérios de até **16x**.

**[Baixar no CurseForge](https://www.curseforge.com/minecraft/mc-mods/mekanism-atomic-additions)** · **[Site e changelog](https://lucas0rodrigo.github.io/AtomicAdditions/)** · **[Reportar bug ou sugerir ideia](https://lucas0rodrigo.github.io/AtomicAdditions/#/report)**

**O que adiciona**

- **6 novos gases** e reações químicas especializadas para produzir materiais avançados, incluindo **Tântalo** e **Rênio**.
- Novas receitas que expandem o processamento de minérios do Mekanism: recursos que normalmente rendem 5 minérios produzem **até 16 minérios** com a cadeia completa.
- O **Reprocessador Material Atômico (RMA)**, uma grande máquina multibloco para processamento avançado de gases, com Supercharged Coils, Ports dedicados e uma enorme demanda de energia.
- **Cristais Ativados** e etapas adicionais de processamento.
- Integração com os sistemas do Mekanism, incluindo **suporte ao JEI**.

**Versões:** 1.21.1 (NeoForge, versão 1.1.1, branch `1.21.1-1.1.1`) e 1.20.1 (Forge, versão 1.1.0, branch `1.20.1-1.1.0`). Requer o **Mekanism**. O mod está em beta, e a compatibilidade com mods não testados não é garantida.

**Código-fonte:** a `main` guarda o site e este README. O código do mod fica em uma branch por versão, no formato `<versão do Minecraft>-<versão do mod>`. As branches `1.21.1`, `1.20.1` e `1.21.1-1.1.0` são versões antigas, mantidas para histórico.

**Licença:** All Rights Reserved. O código é publicado por transparência, e reutilizá-lo exige permissão do autor.

</details>

---

# Website (portal oficial)

Site público + painel administrativo do mod **Atomic Additions** (addon do Mekanism).

- **Público:** apresentação, changelog e formulários de bug report / sugestão (sem login para visitantes).
- **Admin (`#/admin`):** dashboard, bugs, sugestões, changelog com editor rich text, trailer.
- **Stack:** React + TypeScript + Vite + Tailwind · Supabase (PostgreSQL, Auth, Storage, Edge Functions) · GitHub Pages.

```
Visitante ──► GitHub Pages (React) ──► Edge Functions ──► PostgreSQL + Storage privado
                    │                    (CAPTCHA, validação,        ▲
                    │                     rate limit, ticket)        │ RLS: só admins leem
                    └── leitura direta (RLS) de posts publicados ────┘
Admin ──► #/admin ──► Supabase Auth ──► consultas com o JWT do admin (RLS decide tudo)
```

## Estrutura

```
src/
  config/site.ts          configuração central (nome, links, limites, versões…)
  components/site/        seções públicas (Hero, Changelog, formulários…)
  components/admin/       painel (listas, detalhe, editor de posts…)
  components/ui/          Button, Field, Toast, Dialog, Turnstile…
  services/               acesso ao Supabase (changelog, submissions, admin)
  hooks/ lib/ pages/      lógica de envio, router por hash, tipos, utilitários
  __tests__/              testes da interface (Vitest + jsdom)
supabase/
  migrations/0001..0004   schema, RLS, storage, changelog inicial
  functions/              submission-prepare, submission-submit, cleanup-orphans
  tests/                  testes de RLS (SQL) e das Edge Functions (Deno)
public/                   logo, imagens otimizadas, 404.html (redireciona /admin)
.github/workflows/        deploy no Pages + limpeza opcional de uploads órfãos
```

## 1. Rodando localmente

```bash
npm install
cp .env.example .env.local     # preencha (ver seção 3)
npm run dev                    # http://localhost:5173
npm test                       # testes de interface
npm run build                  # gera dist/
```

## 2. Criar o projeto Supabase

1. Crie o projeto em <https://supabase.com/dashboard>.
2. Em **Project Settings → API** copie a *Project URL* e a chave *anon/publishable* (são as únicas que vão para o frontend).
3. **Nunca** use a `service_role` no frontend nem em variáveis `VITE_*`. Ela só existe dentro das Edge Functions (injetada pelo Supabase).

## 3. Aplicar as migrations, buckets e RLS

Opção A — CLI (recomendada):

```bash
npm i -g supabase            # ou npx supabase ...
supabase login
supabase link --project-ref SEU_PROJECT_REF
supabase db push             # aplica 0001..0004
```

Opção B — SQL Editor: cole e execute, **nesta ordem**, os arquivos de `supabase/migrations/`.

| Migration | O que faz |
|---|---|
| `0001_schema.sql` | tabelas, índices, triggers, `is_admin()`, geração de IDs (`AA-2026-0001`), rate limit, funções de criação atômica |
| `0002_rls.sql` | ativa RLS em todas as tabelas e cria as policies |
| `0003_storage.sql` | cria os 3 buckets e as policies do `storage.objects` |
| `0004_seed_changelog.sql` | 4 entradas reais do changelog (ver seção 10). Pode ser ignorada |

**Buckets** (criados pela migration 0003, não precisa fazer nada no painel):

| Bucket | Acesso | Limite | Tipos |
|---|---|---|---|
| `bug-attachments` | privado | 10 MB/arquivo | log, txt, json, zip, png, jpg, webp |
| `suggestion-attachments` | privado | 10 MB/arquivo | idem |
| `changelog-media` | público (leitura) | 5 MB | png, jpg, webp, gif |

Frontend: crie `.env.local` com `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`.

## 4. Edge Functions e segredos

As funções `submission-prepare` e `submission-submit` são o **único caminho de escrita do público**. Elas validam CAPTCHA, aplicam rate limit, conferem tipos/tamanhos dos arquivos (inclusive os primeiros bytes de cada um) e gravam tudo numa transação.

```bash
cp supabase/functions/.env.example supabase/functions/.env   # preencha
supabase secrets set --env-file supabase/functions/.env
supabase functions deploy submission-prepare
supabase functions deploy submission-submit
supabase functions deploy cleanup-orphans     # opcional
```

| Segredo | Obrigatório | Para quê |
|---|---|---|
| `SUBMISSION_SIGNING_SECRET` | sim | assina os tickets de upload (`openssl rand -base64 48`) |
| `TURNSTILE_SECRET_KEY` | sim | verificação do CAPTCHA no servidor |
| `ALLOWED_ORIGINS` | recomendado | ex.: `https://SEU-USUARIO.github.io` |
| `SITE_URL` | opcional | links nos e-mails de aviso |
| `RESEND_API_KEY`, `NOTIFY_EMAIL_TO`, `NOTIFY_EMAIL_FROM` | opcional | e-mail ao receber relato (seção 7) |
| `CLEANUP_SECRET` | opcional | protege `cleanup-orphans` |

As funções têm `verify_jwt = false` (em `supabase/config.toml`) porque o visitante não tem conta; a proteção é CAPTCHA + ticket HMAC + rate limit.

## 5. Criar a conta de administrador

Não existe cadastro público. Faça uma vez:

1. **Authentication → Providers → Email**: desative *Allow new users to sign up*.
2. **Authentication → Users → Add user**: informe e-mail e senha (marque *Auto Confirm*).
3. Vincule a conta como admin no **SQL Editor**:

```sql
insert into public.admin_profiles (user_id, display_name)
select id, 'Seu nome' from auth.users where email = 'voce@exemplo.com';
```

Entre em `https://SEU-SITE/#/admin` (ou `/admin`, o `404.html` redireciona). Estar logado **não basta**: toda policy exige `is_admin()`, ou seja, uma linha em `admin_profiles`. Uma conta autenticada sem essa linha não lê nada.

## 6. CAPTCHA (Cloudflare Turnstile)

1. <https://dash.cloudflare.com/> → **Turnstile → Add site**, informe o domínio do site.
2. *Site key* (pública) → `VITE_TURNSTILE_SITE_KEY`. *Secret key* → `TURNSTILE_SECRET_KEY` (seção 4).
3. Sem a site key, os formulários mostram um aviso e o botão de envio fica desabilitado. Sem a secret, o servidor recusa o envio (falha fechada).
4. Para testes locais, a Cloudflare oferece chaves de teste (`1x00000000000000000000AA` / `1x0000000000000000000000000000000AA`).

## 7. E-mail opcional (Resend)

Defina `RESEND_API_KEY`, `NOTIFY_EMAIL_TO` (vários separados por vírgula) e `NOTIFY_EMAIL_FROM` (remetente de um domínio verificado no Resend). Se algum faltar, nada é enviado. Se o Resend falhar, o relato **continua sendo salvo**. O site não envia resposta automática ao usuário.

## 8. Deploy no GitHub Pages

1. Suba o projeto para o GitHub (branch `main`).
2. **Settings → Pages → Source: GitHub Actions**.
3. **Settings → Secrets and variables → Actions → Variables** (são valores públicos): `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_TURNSTILE_SITE_KEY` e, quando existirem, `VITE_CURSEFORGE_URL`, `VITE_GITHUB_URL`, `VITE_TRAILER_URL`, `VITE_CONTACT_EMAIL`.
4. Faça push. O workflow roda `npm test`, `npm run build` e publica.

Detalhes que já estão resolvidos:
- `base: './'` no Vite: o mesmo build funciona em `usuario.github.io/repo/` e em domínio próprio, sem informar o nome do repositório.
- Navegação por hash (`#/changelog/v1-1-0`, `#/admin`): atualizar a página nunca dá 404.
- `404.html` converte `/repo/admin`, `/repo/changelog/<slug>` e `/repo/report` em rotas por hash.
- O build de produção inclui uma Content-Security-Policy via `<meta>` (scripts só do próprio site e do Turnstile; conexões só para o seu projeto Supabase).

Limpeza opcional de uploads abandonados: crie os secrets `FUNCTIONS_URL` (`https://REF.supabase.co/functions/v1`) e `CLEANUP_SECRET`, a variável `ENABLE_CLEANUP=true`, e o workflow `cleanup-orphans.yml` roda 1×/dia.

## 9. Links e configuração central

Tudo que é específico do projeto está em `src/config/site.ts`, alimentado por `VITE_*` (ver `.env.example`).

**CurseForge e GitHub:** nenhuma URL existe nos JARs nem no material enviado, então **nada foi inventado**. Enquanto `VITE_CURSEFORGE_URL` / `VITE_GITHUB_URL` estiverem vazias, os itens do menu aparecem desabilitados. Preencha e faça novo deploy.

**Trailer:** em `#/admin/settings` cole a URL (YouTube, Vimeo ou `.mp4`/`.webm`). Vazio = painel 16:9 “Coming soon”.

## 10. Changelog inicial: o que veio dos JARs

Gerado a partir dos 5 JARs (metadados, datas de build e diferença arquivo a arquivo). **Revise antes de divulgar**, tudo é editável em `#/admin/changelog`.

| Versão | Build | Data (timestamp do JAR) | Base da informação |
|---|---|---|---|
| 1.0.0 | Forge 1.20.1 | 20 set 2026 | mod.toml, lang, receitas, classes: AMR, 6 gases, cristais ativados, JEI, en/pt-BR |
| 1.0.1 | Forge 1.20.1 | 30 set 2026 | removeu 2 receitas `.json`; `RecipeInjector` e plugin JEI mudaram |
| 1.0.0 | NeoForge 1.21.1 | 15 out 2026 | porte: chemicals do 1.21, tags `gaseous`, layout de dados 1.21 |
| 1.1.0 | Ambos | 23 nov 2026 | 14 advancements, manual Patchouli, ícones, logo na lista de mods |

Pontos que **só você** pode confirmar:
- As frases da 1.0.1 e a linha “Advancement progress is detected from the AMR itself” da 1.1.0 são **inferidas** da diferença entre classes/arquivos (não há código-fonte). Ajuste se o motivo real foi outro.
- O `mods.toml` do JAR `atomicadditions1_20_1-1_0_1.jar` ainda declara `version="1.0.0"`: no jogo essa build aparece como 1.0.0. Vale corrigir no próximo build.
- O Atomic Manual só funciona com Patchouli instalado (a receita é condicional a `patchouli`). Isso está como *Known issue* da 1.1.0.
- Datas são as de compilação dos JARs, não necessariamente as de publicação.

## 11. Banco de dados (resumo)

| Tabela | Conteúdo | Acesso |
|---|---|---|
| `changelog_posts` | posts, `structured_changes` (JSONB), status draft/published/archived | público: só publicados; admin: tudo |
| `bug_reports` | relatos, passos (JSONB), `admin_notes`, `ticket_id` (idempotência) | só admin |
| `suggestions` | sugestões | só admin |
| `attachments` | arquivos de **exatamente um** relato/sugestão (CHECK + FK `ON DELETE CASCADE`) | só admin |
| `admin_profiles` | quem é administrador | só admin |
| `site_settings` | `trailer_url` | leitura pública, escrita admin |
| `reference_counters`, `rate_limits` | IDs `AA-AAAA-NNNN` / `AS-AAAA-NNNN` e limites | só service role |

IDs (`AA-2026-0001`) são gerados no PostgreSQL com contador atômico por ano, nunca no navegador. Se o mesmo envio for repetido (duplo clique, retry), o `ticket_id` único devolve o mesmo relato em vez de duplicar.

## 12. Testes e o que foi verificado

```bash
npm test                                                     # 29+11 testes de interface/lib/validação
psql -v ON_ERROR_STOP=1 -d SEU_BANCO_DE_TESTE -f supabase/tests/rls_test.sql   # 48 checagens de RLS
deno test --allow-net --allow-env --allow-run --allow-read supabase/tests/edge_e2e_test.ts
deno test --allow-env supabase/functions/_shared/ticket_test.ts
```

O teste de RLS roda num banco descartável com as migrations 0001–0004 (as roles `anon`/`authenticated`/`service_role` e o `auth.uid()` precisam existir; no Supabase já existem) e termina em `ROLLBACK`.

Verificado durante o desenvolvimento: build de produção e `tsc` sem erros; migrations aplicadas em PostgreSQL 16; as 48 checagens de RLS (anon não lê relatos/sugestões/anexos/notas, não escreve nada, não chama funções privilegiadas; usuário comum sem linha em `admin_profiles` não vê nada; admin lê/edita/publica); Edge Functions executando de verdade contra um mock do Supabase (arquivo `.jar`/MIME trocado/`.exe` renomeado para `.png`/limite de 10 MB/ticket forjado/rate limit/CAPTCHA ausente/idempotência); site renderizado em Chromium (desktop, mobile, subpasta tipo GitHub Pages, sem violações de CSP).

**Não foi possível testar aqui** (exige suas contas): um projeto Supabase real, o Turnstile real (a verificação com a Cloudflare), o Resend e o deploy no seu repositório. Faça um envio de teste de cada formulário e confira o item no admin depois de configurar.

## 13. Tarefas manuais pendentes

- [ ] Criar o projeto Supabase, aplicar migrations, publicar as 2 funções e definir os segredos (seções 2 a 4).
- [ ] Criar o admin e vinculá-lo em `admin_profiles` (seção 5); desativar cadastro público.
- [ ] Criar o site no Cloudflare Turnstile (seção 6).
- [ ] Informar as URLs do CurseForge e do GitHub (seção 9).
- [ ] Definir as variáveis do repositório e ativar o Pages (seção 8).
- [ ] Revisar os changelogs inferidos (seção 10).
- [ ] Opcional: Resend (seção 7), trailer, limpeza de órfãos.
- [ ] Fazer um envio real de bug e de sugestão com anexo e conferir no admin.

## Decisões de design que valem saber

- Tipografia: Barlow Condensed (títulos, ecoa as letras condensadas do logo) + IBM Plex Sans (texto). Fontes empacotadas no build, sem Google Fonts.
- Cores: superfícies e ciano retirados do wireframe; o verde-menta do “A” do logo marca “Latest/Published”; o cobre da esfera do reator marca avisos e *Known issues*.
- Fora do wireframe de propósito: rótulos em caixa-alta espaçada (só ficou o `CHEMISTRY / TECHNOLOGY / MINECRAFT`, exigido), numeração “01 / 02” nos cards, selo “EXAMPLE CONTENT” (agora o conteúdo é real) e setas “↗” em botões que não abrem links externos.
