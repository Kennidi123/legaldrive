/**
 * Serviços do Legal Drive — fonte única das páginas /servicos/<slug>, do rodapé, dos cards
 * de /sobre e /contato e do sitemap.
 *
 * Texto informativo e sem promessa de resultado (publicidade da advocacia: Provimento 205/2021
 * da OAB). Mudou um serviço? Edite só aqui.
 */
export type Service = {
  slug: string
  /** Nome curto (rodapé e cards). */
  name: string
  title: string
  description: string
  intro: string
  whenTitle: string
  when: string[]
  how: string[]
  /** Categoria de notícias relacionada. */
  category: string
}

export const SERVICES: Service[] = [
  {
    slug: 'recurso-de-multas',
    name: 'Recurso de Multas',
    title: 'Recurso de multas de trânsito',
    description: 'Análise da notificação, da sinalização e do equipamento para avaliar se cabe defesa ou recurso contra a multa de trânsito.',
    intro: 'Toda multa pode ser contestada dentro do prazo da notificação. Analisamos o auto de infração, a sinalização e o equipamento usado para dizer se há fundamento para a defesa.',
    whenTitle: 'Quando procurar',
    when: [
      'Você recebeu a notificação e não reconhece a infração.',
      'O local não tinha sinalização visível ou o radar levanta dúvida.',
      'A notificação traz dados errados do veículo, do local ou do horário.',
      'O veículo estava com outra pessoa e é preciso indicar o condutor.',
    ],
    how: [
      'Você envia a notificação e os documentos do veículo.',
      'Conferimos prazos, dados do auto de infração e regras aplicáveis.',
      'Explicamos se há fundamento e quais são as etapas: defesa da autuação, recurso à Jari e recurso em segunda instância.',
      'Com a sua aprovação, preparamos a defesa e acompanhamos o andamento.',
    ],
    category: 'multas',
  },
  {
    slug: 'defesa-de-cnh',
    name: 'Defesa de CNH',
    title: 'Defesa em suspensão e cassação da CNH',
    description: 'Orientação e defesa em processos de suspensão e cassação do direito de dirigir, da notificação ao recurso.',
    intro: 'A suspensão e a cassação da CNH dependem de processo administrativo, com direito de defesa. Analisamos o processo e indicamos os caminhos possíveis em cada fase.',
    whenTitle: 'Quando procurar',
    when: [
      'Chegou a notificação de abertura do processo de suspensão ou cassação.',
      'A pontuação está perto do limite ou já passou dele.',
      'Você trabalha dirigindo e precisa entender o impacto do processo.',
      'A penalidade foi aplicada e o prazo de recurso ainda está aberto.',
    ],
    how: [
      'Você envia a notificação e o extrato de pontos da CNH.',
      'Conferimos prazos, notificações e as multas que deram origem ao processo.',
      'Explicamos as opções de defesa e o que esperar de cada fase.',
      'Com a sua aprovação, apresentamos a defesa e acompanhamos as decisões.',
    ],
    category: 'cnh',
  },
  {
    slug: 'bafometro',
    name: 'Bafômetro',
    title: 'Defesa em autuações de bafômetro',
    description: 'Assessoria jurídica para autuações dos artigos 165 e 165-A do CTB: teste positivo ou recusa ao bafômetro.',
    intro: 'O Código de Trânsito trata em artigos separados quem dirige sob influência de álcool (art. 165) e quem recusa o teste (art. 165-A). Analisamos o que consta na autuação e nos registros da abordagem.',
    whenTitle: 'Quando procurar',
    when: [
      'Você foi autuado depois de fazer o teste do bafômetro.',
      'Você recusou o teste e recebeu a autuação do art. 165-A.',
      'Chegou a notificação de suspensão da CNH ligada à abordagem.',
      'Há divergência entre o que aconteceu e o que foi registrado.',
    ],
    how: [
      'Você envia o auto de infração, o comprovante do teste e as notificações.',
      'Conferimos os registros da abordagem e a verificação do equipamento.',
      'Explicamos os prazos da multa e do processo de suspensão, que são diferentes.',
      'Com a sua aprovação, preparamos as defesas cabíveis.',
    ],
    category: 'multas',
  },
  {
    slug: 'gestao-de-frotas',
    name: 'Gestão de Frotas',
    title: 'Gestão de multas para frotas',
    description: 'Apoio jurídico a empresas com veículos: controle de notificações, indicação de condutor, prazos e recursos de multas.',
    intro: 'Empresas com veículos lidam com notificações de vários órgãos e prazos curtos. Organizamos esse fluxo e avaliamos quais autuações merecem defesa.',
    whenTitle: 'Quando procurar',
    when: [
      'As notificações chegam e os prazos se perdem.',
      'A empresa recebe multas por não indicar o condutor.',
      'É preciso controlar as infrações por veículo e por motorista.',
      'Os custos com multas cresceram e ninguém sabe a origem.',
    ],
    how: [
      'Levantamos os veículos e as notificações em aberto.',
      'Organizamos os prazos de indicação de condutor, defesa e recurso.',
      'Avaliamos quais autuações têm fundamento para contestação.',
      'Informamos a empresa sobre o andamento e os pontos de atenção.',
    ],
    category: 'multas',
  },
  {
    slug: 'consultoria-legal',
    name: 'Consultoria Legal',
    title: 'Consultoria em Direito de Trânsito',
    description: 'Orientação jurídica sobre legislação de trânsito, documentos, prazos e direitos do motorista, para pessoas e empresas.',
    intro: 'Nem toda dúvida é um recurso. A consultoria ajuda a entender uma regra, um prazo ou um documento antes que ele vire um problema.',
    whenTitle: 'Quando procurar',
    when: [
      'Você tem dúvida sobre uma regra nova de trânsito.',
      'Precisa entender uma cobrança de pedágio eletrônico.',
      'Quer saber como uma infração afeta a sua CNH.',
      'Sua empresa precisa de orientação sobre uso de veículos.',
    ],
    how: [
      'Você descreve a situação e envia os documentos que tiver.',
      'Verificamos a legislação e as normas em vigor.',
      'Explicamos em linguagem simples o que a regra diz e quais são os prazos.',
      'Se houver necessidade de defesa, indicamos os próximos passos.',
    ],
    category: 'leis-de-transito',
  },
]

export const servicePath = (slug: string) => `/servicos/${slug}`

export function getService(slug: string): Service | undefined {
  return SERVICES.find((s) => s.slug === slug)
}
